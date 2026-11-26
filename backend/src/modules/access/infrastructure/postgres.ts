import { conflict, type Transaction } from '../../../shared';
import type { AdmissionPort } from '../application/facade';

export class PgAdmissions implements AdmissionPort {
  constructor(private tx:Transaction) {}
  admit(ticketId:string,attemptId:string) {
    return this.tx(async db=>{
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`scan:${attemptId}`]);
      const {rows:[old]}=await db.query('SELECT * FROM access_attempts WHERE attempt_id=$1',[attemptId]);
      if (old) {
        if (old.ticket_id!==ticketId) throw conflict('IDEMPOTENCY_CONFLICT','El intento pertenece a otro boleto.');
        return {ticketId,admitted:Boolean(old.admitted)};
      }
      const {rowCount}=await db.query('INSERT INTO access_admissions(ticket_id) VALUES ($1) ON CONFLICT DO NOTHING',[ticketId]);
      const admitted=rowCount===1;
      await db.query('INSERT INTO access_attempts VALUES ($1,$2,$3)',[attemptId,ticketId,admitted]);
      return {ticketId,admitted};
    });
  }
}
