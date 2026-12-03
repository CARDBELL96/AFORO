import { BusinessError, conflict, type Transaction } from '../../../shared';
import type { AdmissionPort, GateScope } from '../application/facade';

export class PgAdmissions implements AdmissionPort {
  constructor(private tx:Transaction) {}
  admit(ticketId:string,attemptId:string,scope?:GateScope) {
    return this.tx(async db=>{
      if(scope) {
        const active=await db.query('SELECT id FROM access_gate_assignments WHERE id=$1 AND revoked_at IS NULL FOR SHARE',[scope.id]);
        if(!active.rowCount)throw new BusinessError(403,'GATE_FORBIDDEN','La asignación ya no está activa.');
      }
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`scan:${attemptId}`]);
      const loadAdmissionMeta = async (admitted: boolean) => {
        if (!scope) {
          const { rows: [adm] } = await db.query('SELECT admitted_at FROM access_admissions WHERE ticket_id=$1', [ticketId]);
          const at = adm?.admitted_at instanceof Date ? adm.admitted_at.toISOString() : undefined;
          return admitted ? { ticketId, admitted: true, ...(at ? { admittedAt: at } : {}) } : { ticketId, admitted: false, ...(at ? { firstAdmittedAt: at } : {}) };
        }
        const { rows: [first] } = await db.query(`SELECT adm.admitted_at, g.gate
          FROM access_admissions adm
          LEFT JOIN access_attempts att ON att.ticket_id=adm.ticket_id AND att.admitted=true
          LEFT JOIN access_gate_log gl ON gl.attempt_id=att.attempt_id
          LEFT JOIN access_gate_assignments g ON g.id=gl.assignment_id
          WHERE adm.ticket_id=$1 LIMIT 1`, [ticketId]);
        const at = first?.admitted_at instanceof Date ? first.admitted_at.toISOString() : undefined;
        const firstGate = typeof first?.gate === 'string' ? first.gate : undefined;
        return admitted
          ? { ticketId, admitted: true, ...(at ? { admittedAt: at } : {}) }
          : { ticketId, admitted: false, ...(at ? { firstAdmittedAt: at } : {}), ...(firstGate ? { firstGate } : {}) };
      };
      const {rows:[old]}=await db.query('SELECT * FROM access_attempts WHERE attempt_id=$1',[attemptId]);
      if (old) {
        if (old.ticket_id!==ticketId) throw conflict('IDEMPOTENCY_CONFLICT','El intento pertenece a otro boleto.');
        if (scope) {
          const { rows: [log] }=await db.query('SELECT assignment_id FROM access_gate_log WHERE attempt_id=$1',[attemptId]);
          if (log?.assignment_id!==scope.id) throw conflict('IDEMPOTENCY_CONFLICT','El intento pertenece a otra asignación.');
        }
        return loadAdmissionMeta(Boolean(old.admitted));
      }
      const inserted=await db.query('INSERT INTO access_admissions(ticket_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING admitted_at',[ticketId]);
      const admitted=inserted.rowCount===1;
      await db.query('INSERT INTO access_attempts VALUES ($1,$2,$3)',[attemptId,ticketId,admitted]);
      if (scope) await db.query('INSERT INTO access_gate_log(attempt_id,assignment_id) VALUES ($1,$2)',[attemptId,scope.id]);
      return loadAdmissionMeta(admitted);
    });
  }
}
