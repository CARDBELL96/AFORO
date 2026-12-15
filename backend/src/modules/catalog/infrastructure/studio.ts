import { BusinessError, type Sql } from '../../../shared';
import type { StudioCatalogStore, StudioRecord, StudioSector } from '../application/studio';

function map(row: Record<string, unknown>): StudioRecord {
  return { id: String(row.id), details: row.details as Record<string, unknown>,
    publishedEventId: typeof row.published_event_id === 'string' ? row.published_event_id : undefined,
    lifecycleStatus: typeof row.lifecycle_status === 'string' ? row.lifecycle_status as StudioRecord['lifecycleStatus'] : 'active' };
}
export class PgStudioCatalog implements StudioCatalogStore {
  constructor(private readonly db: Sql) {}
  async adminEvents(){
    const [count,list]=await Promise.all([
      this.db.query("SELECT count(*)::int AS published FROM catalog_studio_events WHERE published_event_id IS NOT NULL AND lifecycle_status='active'"),
      this.db.query(`SELECT id,organization_id AS "organizationId",details->>'name' AS title,
        published_event_id IS NOT NULL AS published, published_event_id AS "publishedEventId",
        lifecycle_status AS "lifecycleStatus", details->'sectors' AS sectors
        FROM catalog_studio_events ORDER BY id LIMIT 100`),
    ]);
    return {published:Number(count.rows[0].published),recent:list.rows.map(row=>({
      id:String(row.id),
      organizationId:String(row.organizationId),title:String(row.title),published:Boolean(row.published),
      publishedEventId:typeof row.publishedEventId==='string'?row.publishedEventId:undefined,
      lifecycleStatus:typeof row.lifecycleStatus==='string'?row.lifecycleStatus:'active',
      sectors:Array.isArray(row.sectors)?(row.sectors as Record<string,unknown>[]).map(s=>({id:String(s.id??''),name:String(s.name??s.id??'')})).filter(s=>s.id):[],
    }))};
  }
  async eventName(organization:string,id:string) {
    const {rows:[row]}=await this.db.query(`SELECT details->>'name' AS name FROM catalog_studio_events
      WHERE organization_id=$1 AND id=$2`,[organization,id]);
    return typeof row?.name==='string'?row.name:undefined;
  }
  async saveMedia(id:string,organization:string,type:string,content:Buffer) {
    await this.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['studio-media:'+organization]);
    const result=await this.db.query(`INSERT INTO catalog_media(id,organization_id,media_type,content)
      SELECT $1,$2,$3,$4 WHERE (
        SELECT count(*)<256 AND COALESCE(sum(octet_length(content)),0)+$5<=134217728
        FROM catalog_media WHERE organization_id=$2
      )`,[id,organization,type,content,content.length]);
    return result.rowCount===1;
  }
  async ownsMedia(organization:string,ids:string[]) {
    if (!ids.length) return true;
    const {rowCount}=await this.db.query('SELECT id FROM catalog_media WHERE organization_id=$1 AND id=ANY($2::uuid[])',[organization,ids]);
    return rowCount===ids.length;
  }
  async media(id:string,organization?:string) {
    const {rows:[row]}=await this.db.query(organization
      ? 'SELECT media_type,content FROM catalog_media WHERE id=$1 AND organization_id=$2'
      : `SELECT media_type,content FROM catalog_media m WHERE m.id=$1 AND EXISTS(
          SELECT 1 FROM catalog_studio_events e WHERE e.organization_id=m.organization_id
          AND e.published_event_id IS NOT NULL AND m.id::text IN (e.details->'images'->>'cover',e.details->'images'->>'banner'))`,
      organization?[id,organization]:[id]);
    return row && {type:String(row.media_type),content:row.content as Buffer};
  }
  async published() {
    const {rows}=await this.db.query(`SELECT e.published_event_id AS id,c.slug,e.details,e.venue_snapshot AS venue
      FROM catalog_studio_events e JOIN catalog_events c ON c.id=e.published_event_id
      WHERE e.published_event_id IS NOT NULL AND e.lifecycle_status='active' ORDER BY e.published_event_id`);
    return rows;
  }
  async list(organization: string) {
    const venues = await this.db.query('SELECT id,details FROM catalog_venues WHERE organization_id=$1 ORDER BY id',[organization]);
    const events = await this.db.query('SELECT id,details,published_event_id,lifecycle_status FROM catalog_studio_events WHERE organization_id=$1 ORDER BY id',[organization]);
    return { venues: venues.rows.map(map), events: events.rows.map(map) };
  }
  async lifecycle(organization:string,id:string,action:'archive'|'restore'|'cancel'|'delete') {
    const {rows:[event]}=await this.db.query(
      'SELECT id,published_event_id,lifecycle_status FROM catalog_studio_events WHERE id=$1 AND organization_id=$2 FOR UPDATE',
      [id,organization],
    );
    if(!event)throw new BusinessError(404,'NOT_FOUND','Evento no encontrado en esta organización.');
    const publicId=typeof event.published_event_id==='string'?event.published_event_id:null;
    if(action==='delete'){
      const {rows:[deps]}=await this.db.query(`SELECT
        (SELECT count(*)::int FROM access_gate_assignments WHERE studio_event_id=$1) AS assignments,
        CASE WHEN $2::text IS NULL THEN 0 ELSE (SELECT count(*)::int FROM reservations WHERE event_id=$2) END AS reservations,
        CASE WHEN $2::text IS NULL THEN 0 ELSE (SELECT count(*)::int FROM tickets WHERE event_id=$2) END AS tickets`,
        [id,publicId]);
      if(Number(deps.assignments)>0 || Number(deps.reservations)>0 || Number(deps.tickets)>0)
        throw new BusinessError(409,'EVENT_HAS_HISTORY','El evento tiene ventas, reservas o asignaciones registradas. Usa archivar o cancelar para conservar el historial.');
      await this.db.query('DELETE FROM catalog_studio_events WHERE id=$1 AND organization_id=$2',[id,organization]);
      if(publicId){
        await this.db.query('DELETE FROM sector_inventory WHERE event_id=$1',[publicId]);
        await this.db.query('DELETE FROM catalog_sectors WHERE event_id=$1',[publicId]);
        await this.db.query('DELETE FROM catalog_events WHERE id=$1',[publicId]);
      }
      return {status:'deleted',deleted:true};
    }
    if(action==='archive'){
      await this.db.query("UPDATE catalog_studio_events SET lifecycle_status='archived',archived_at=statement_timestamp() WHERE id=$1 AND organization_id=$2",[id,organization]);
      return {status:'archived'};
    }
    if(action==='cancel'){
      await this.db.query("UPDATE catalog_studio_events SET lifecycle_status='cancelled',cancelled_at=statement_timestamp() WHERE id=$1 AND organization_id=$2",[id,organization]);
      return {status:'cancelled'};
    }
    await this.db.query("UPDATE catalog_studio_events SET lifecycle_status='active',archived_at=NULL WHERE id=$1 AND organization_id=$2 AND lifecycle_status='archived'",[id,organization]);
    return {status:'active'};
  }
  async saveVenue(organization: string, id: string, details: Record<string, unknown>) {
    const result = await this.db.query(`INSERT INTO catalog_venues VALUES ($1,$2,$3)
      ON CONFLICT (id) DO UPDATE SET details=EXCLUDED.details WHERE catalog_venues.organization_id=$2`,[id,organization,details]);
    return result.rowCount === 1;
  }
  async saveEvent(organization: string, id: string, venueId: string | null, details: Record<string, unknown>) {
    const result = await this.db.query(`INSERT INTO catalog_studio_events(id,organization_id,venue_id,details)
      SELECT $1,$2,$3,$4 WHERE $3::uuid IS NULL OR EXISTS (
        SELECT 1 FROM catalog_venues WHERE id=$3 AND organization_id=$2
      ) ON CONFLICT (id) DO UPDATE SET details=EXCLUDED.details,venue_id=EXCLUDED.venue_id
        WHERE catalog_studio_events.organization_id=$2 AND catalog_studio_events.published_event_id IS NULL`,
      [id,organization,venueId,details]);
    return result.rowCount === 1;
  }
  async lockEvent(organization: string, id: string) {
    const { rows: [row] } = await this.db.query('SELECT id,details,published_event_id FROM catalog_studio_events WHERE id=$1 AND organization_id=$2 FOR UPDATE',[id,organization]);
    return row && map(row);
  }
  async publish(organization: string, id: string, event: string, slug: string, title: string, sectors: StudioSector[]) {
    await this.db.query('INSERT INTO catalog_events(id,slug,title) VALUES ($1,$2,$3)',[event,slug,title]);
    for (const sector of sectors)
      await this.db.query('INSERT INTO catalog_sectors VALUES ($1,$2,$3,$4)',[event,sector.id,sector.name,sector.priceCents]);
    await this.db.query(`UPDATE catalog_studio_events e SET published_event_id=$3,venue_snapshot=v.details
      FROM catalog_venues v WHERE e.organization_id=$1 AND e.id=$2 AND v.organization_id=$1 AND v.id=e.venue_id`,
      [organization,id,event]);
  }
}
