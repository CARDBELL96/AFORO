import { conflict, type Transaction } from '../../../shared';
import type { AdmissionPort, GateScope } from '../application/facade';

export class PgAdmissions implements AdmissionPort {
  constructor(private tx:Transaction) {}
  admit(ticketId:string,attemptId:string,scope?:GateScope) {
    return this.tx(async db=>{
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`scan:${attemptId}`]);
      const {rows:[old]}=await db.query('SELECT * FROM access_attempts WHERE attempt_id=$1',[attemptId]);
      if (old) {
        if (old.ticket_id!==ticketId) throw conflict('IDEMPOTENCY_CONFLICT','El intento pertenece a otro boleto.');
        if (scope) {
          const { rows: [log] }=await db.query('SELECT assignment_id FROM access_gate_log WHERE attempt_id=$1',[attemptId]);
          if (log?.assignment_id!==scope.id) throw conflict('IDEMPOTENCY_CONFLICT','El intento pertenece a otra asignación.');
        }
        return {ticketId,admitted:Boolean(old.admitted)};
      }
      const {rowCount}=await db.query('INSERT INTO access_admissions(ticket_id) VALUES ($1) ON CONFLICT DO NOTHING',[ticketId]);
      const admitted=rowCount===1;
      await db.query('INSERT INTO access_attempts VALUES ($1,$2,$3)',[attemptId,ticketId,admitted]);
      if (scope) await db.query('INSERT INTO access_gate_log(attempt_id,assignment_id) VALUES ($1,$2)',[attemptId,scope.id]);
      return {ticketId,admitted};
    });
  }
}
