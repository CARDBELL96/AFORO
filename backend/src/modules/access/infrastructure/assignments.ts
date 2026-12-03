import { randomUUID } from 'node:crypto';
import { BusinessError, type Sql } from '../../../shared';
import type { GateScope } from '../application/facade';

export class PgGateAssignments {
  constructor(private readonly db: Sql) {}
  async create(org: string, user: string, event: string, gate: string, sector: string) {
    const { rows: [row] } = await this.db.query(`INSERT INTO access_gate_assignments(id,organization_id,user_id,studio_event_id,gate,sector_id) VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT(organization_id,user_id,studio_event_id,gate,sector_id) DO UPDATE SET gate=EXCLUDED.gate
      WHERE access_gate_assignments.revoked_at IS NULL
      RETURNING id`, [randomUUID(),org,user,event,gate,sector]);
    if(!row)throw new BusinessError(409,'ASSIGNMENT_REVOKED','Esta asignación fue revocada.');
    return { id:String(row.id) };
  }
  async list(user: string) {
    const { rows } = await this.db.query(`SELECT id,organization_id AS "organizationId",studio_event_id AS "eventId",
      gate,sector_id AS "sectorId" FROM access_gate_assignments WHERE user_id=$1 AND revoked_at IS NULL ORDER BY gate,id`,[user]);
    return rows;
  }
  async scope(user: string, id: string): Promise<GateScope & { organizationId:string }> {
    const { rows: [row] } = await this.db.query(`SELECT id,organization_id,studio_event_id,sector_id
      FROM access_gate_assignments WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL`, [id,user]);
    if (!row) throw new BusinessError(403,'GATE_FORBIDDEN','No tienes esta puerta asignada.');
    return { id, organizationId:String(row.organization_id),eventId:'studio-'+String(row.studio_event_id),sectorId:String(row.sector_id) };
  }
  async organizationAssignments(org:string) {
    const {rows}=await this.db.query(`SELECT id,user_id AS "memberId",studio_event_id AS "eventId",
      gate,sector_id AS "sectorId",revoked_at AS "revokedAt"
      FROM access_gate_assignments WHERE organization_id=$1 ORDER BY gate,id`,[org]);
    return rows;
  }
  async revoke(org:string,id:string,actor:string) {
    const result=await this.db.query(`UPDATE access_gate_assignments
      SET revoked_at=statement_timestamp(),revoked_by=$3 WHERE id=$1 AND organization_id=$2 AND revoked_at IS NULL`,[id,org,actor]);
    if(result.rowCount!==1)throw new BusinessError(404,'ASSIGNMENT_NOT_FOUND','Asignación activa no disponible.');
    return {accepted:true};
  }
  async history(assignment: string) {
    const { rows } = await this.db.query(`SELECT l.attempt_id AS "attemptId", a.ticket_id AS "ticketId", a.admitted,
      l.scanned_at AS "scannedAt" FROM access_gate_log l JOIN access_attempts a ON a.attempt_id=l.attempt_id
      WHERE l.assignment_id=$1 ORDER BY l.scanned_at DESC LIMIT 50`, [assignment]);
    const { rows: [totals] } = await this.db.query(`SELECT count(*) FILTER (WHERE a.admitted)::int AS admitted
      FROM access_gate_log l JOIN access_attempts a ON a.attempt_id=l.attempt_id WHERE l.assignment_id=$1`,[assignment]);
    return { rows, admitted:Number(totals.admitted) };
  }
  async attendance(event:string) {
    const {rows:[row]}=await this.db.query(`SELECT count(*) FILTER (WHERE a.admitted)::int AS admitted,
      count(*) FILTER (WHERE NOT a.admitted)::int AS rejected
      FROM access_gate_log l JOIN access_attempts a ON a.attempt_id=l.attempt_id
      JOIN access_gate_assignments g ON g.id=l.assignment_id WHERE g.studio_event_id=$1`,[event]);
    return {admitted:Number(row.admitted),rejected:Number(row.rejected)};
  }
  async usedTickets(ids:unknown[]) {
    const {rows}=await this.db.query('SELECT ticket_id FROM access_admissions WHERE ticket_id=ANY($1::uuid[])',[ids]);
    return new Set(rows.map(row=>row.ticket_id));
  }
  async eventActivity(org:string,event:string) {
    const [gates,history,sectors]=await Promise.all([
      this.db.query(`SELECT id,gate,sector_id AS "sectorId" FROM access_gate_assignments
        WHERE organization_id=$1 AND studio_event_id=$2 ORDER BY gate,id`,[org,event]),
      this.db.query(`SELECT g.gate,g.sector_id AS "sectorId",l.scanned_at AS "scannedAt",a.admitted
        FROM access_gate_log l JOIN access_attempts a ON a.attempt_id=l.attempt_id
        JOIN access_gate_assignments g ON g.id=l.assignment_id
        WHERE g.organization_id=$1 AND g.studio_event_id=$2
        ORDER BY l.scanned_at DESC,l.attempt_id LIMIT 100`,[org,event]),
      this.db.query(`SELECT g.sector_id AS "sectorId", count(*) FILTER (WHERE a.admitted)::int AS admitted,
        count(*) FILTER (WHERE NOT a.admitted)::int AS rejected
        FROM access_gate_log l JOIN access_attempts a ON a.attempt_id=l.attempt_id
        JOIN access_gate_assignments g ON g.id=l.assignment_id
        WHERE g.organization_id=$1 AND g.studio_event_id=$2 GROUP BY g.sector_id`,[org,event]),
    ]);
    return {gates:gates.rows,history:history.rows,sectors:sectors.rows};
  }
}
