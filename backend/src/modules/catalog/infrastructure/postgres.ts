import type { ICatalogModuleFacade, PublicEvent, Sector } from '../application/facade';
import { missing, type Sql } from '../../../shared';

export class PgCatalog implements ICatalogModuleFacade {
  constructor(private db: Sql) {}
  async events(): Promise<PublicEvent[]> {
    return (await this.db.query(`SELECT e.id,e.slug,e.title,
      COALESCE(json_agg(json_build_object('id',s.id,'name',s.name,'priceCents',s.price_cents) ORDER BY s.id)
        FILTER (WHERE s.id IS NOT NULL), '[]') AS sectors
      FROM catalog_events e LEFT JOIN catalog_sectors s ON e.id=s.event_id WHERE e.id NOT LIKE 'load-%' GROUP BY e.id ORDER BY e.slug`)).rows
      .map(row => ({ id: String(row.id), slug: String(row.slug), title: String(row.title), sectors: row.sectors as PublicEvent['sectors'] }));
  }
  async sector(eventId: string, sectorId: string): Promise<Sector> {
    const { rows: [row] } = await this.db.query('SELECT name,price_cents FROM catalog_sectors WHERE event_id=$1 AND id=$2', [eventId,sectorId]);
    if (!row) throw missing();
    return { eventId, id: sectorId, name: String(row.name), priceCents: Number(row.price_cents) };
  }
}
