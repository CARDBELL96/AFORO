import type { Account, Challenge, IdentityRepository, IdentityStore, Purpose, EmailChange, ProfilePreferences } from '../application/accounts';
import { BusinessError, type Sql, type Transaction } from '../../../shared';

type Row = Record<string, unknown>;
function account(row: Row | undefined): Account | undefined {
  if (!row) return;
  return { id: String(row.id), email: String(row.email), name: String(row.display_name),
    role: row.role as Account['role'], verified: Boolean(row.verified_at), passwordHash: String(row.password_hash),
    administrativelyActivated: Boolean(row.administratively_activated_at),
    mustChangePassword: Boolean(row.must_change_password),
    temporaryPasswordExpiresAt: row.temporary_password_expires_at instanceof Date ? row.temporary_password_expires_at : (typeof row.temporary_password_expires_at === 'string' ? new Date(row.temporary_password_expires_at) : undefined),
    phone: typeof row.phone === 'string' ? row.phone : undefined,
    city: typeof row.residence_city === 'string' ? row.residence_city : undefined,
    genres: Array.isArray(row.music_preferences) ? row.music_preferences as string[] : undefined,
    avatar: typeof row.avatar === 'string' ? row.avatar : undefined };
}

class PgIdentityStore implements IdentityStore {
  constructor(private sql: Sql) {}

  async byEmail(email: string) {
    return account((await this.sql.query('SELECT * FROM identity_users WHERE email=$1 AND administrative_suspended_at IS NULL AND deleted_at IS NULL',[email])).rows[0]);
  }
  async lockUser(id: string) {
    return account((await this.sql.query('SELECT * FROM identity_users WHERE id=$1 AND administrative_suspended_at IS NULL AND deleted_at IS NULL FOR UPDATE',[id])).rows[0]);
  }
  async insert(user: Account) {
    return (await this.sql.query(`INSERT INTO identity_users(id,email,display_name,password_hash)
      VALUES ($1,$2,$3,$4) ON CONFLICT (email) DO NOTHING`,[user.id,user.email,user.name,user.passwordHash])).rowCount===1;
  }
  async challenge(id: string, purpose: Purpose) {
    const [row]=(await this.sql.query('SELECT * FROM identity_challenges WHERE user_id=$1 AND purpose=$2',[id,purpose])).rows;
    if (row) return { digest:String(row.digest), issuedAt:row.issued_at as Date, expiresAt:row.expires_at as Date,
      attempts:Number(row.attempts) };
  }
  async findReset(digest: string) {
    const [row]=(await this.sql.query("SELECT user_id FROM identity_challenges WHERE purpose='reset' AND digest=$1",[digest])).rows;
    return row ? String(row.user_id) : undefined;
  }
  async putChallenge(id: string, purpose: Purpose, data: Challenge) {
    await this.sql.query(`INSERT INTO identity_challenges(user_id,purpose,digest,issued_at,expires_at,attempts)
      VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (user_id,purpose) DO UPDATE SET digest=EXCLUDED.digest,
      issued_at=EXCLUDED.issued_at,expires_at=EXCLUDED.expires_at,attempts=EXCLUDED.attempts`,
      [id,purpose,data.digest,data.issuedAt,data.expiresAt,data.attempts]);
  }
  async removeChallenge(id: string, purpose: Purpose) {
    await this.sql.query('DELETE FROM identity_challenges WHERE user_id=$1 AND purpose=$2',[id,purpose]);
  }
  async createSession(id: string, digest: string, expiresAt: Date) {
    await this.sql.query('INSERT INTO identity_sessions(digest,user_id,expires_at) VALUES ($1,$2,$3)',[digest,id,expiresAt]);
  }
  async session(digest: string) {
    return account((await this.sql.query(`SELECT u.* FROM identity_sessions s JOIN identity_users u ON u.id=s.user_id
      WHERE s.digest=$1 AND s.expires_at>statement_timestamp() AND u.administrative_suspended_at IS NULL AND u.deleted_at IS NULL`,[digest])).rows[0]);
  }
  async revoke(digest: string) {
    return (await this.sql.query('DELETE FROM identity_sessions WHERE digest=$1 AND expires_at>statement_timestamp()',[digest])).rowCount===1;
  }
  async verify(id: string) {
    await this.sql.query('UPDATE identity_users SET verified_at=statement_timestamp() WHERE id=$1',[id]);
  }
  async resetPassword(id: string, hash: string) {
    await this.sql.query('UPDATE identity_users SET password_hash=$2, must_change_password=false, temporary_password_expires_at=NULL WHERE id=$1',[id,hash]);
    await this.sql.query('DELETE FROM identity_sessions WHERE user_id=$1',[id]);
    await this.sql.query('DELETE FROM identity_email_changes WHERE user_id=$1',[id]);
  }
  async audit(id: string, action: string) {
    await this.sql.query('INSERT INTO identity_audit(user_id,action) VALUES ($1,$2)',[id,action]);
  }
  async updateProfile(id: string, name: string, phone: string | null, avatar: string | null | undefined,
    preferences: ProfilePreferences = {}) {
    await this.sql.query(`UPDATE identity_users SET display_name=$2,phone=$3,
      avatar=CASE WHEN $4 THEN $5 ELSE avatar END,
      residence_city=CASE WHEN $6 THEN $7 ELSE residence_city END,
      music_preferences=COALESCE($8,music_preferences) WHERE id=$1`,
      [id,name,phone,avatar!==undefined,avatar??null,preferences.city!==undefined,preferences.city??null,preferences.genres??null]);
  }
  async revokeOtherSessions(id: string, digest: string) {
    await this.sql.query('DELETE FROM identity_sessions WHERE user_id=$1 AND digest<>$2',[id,digest]);
  }
  async emailChange(id: string) {
    const [row]=(await this.sql.query(`SELECT email,digest,issued_at AS "issuedAt",expires_at AS "expiresAt",attempts
      FROM identity_email_changes WHERE user_id=$1`,[id])).rows;
    if (row) return { email:String(row.email), digest:String(row.digest), issuedAt:row.issuedAt as Date,
      expiresAt:row.expiresAt as Date, attempts:Number(row.attempts) };
  }
  async putEmailChange(id: string, change: EmailChange) {
    await this.sql.query(`INSERT INTO identity_email_changes(user_id,email,digest,issued_at,expires_at,attempts)
      VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (user_id) DO UPDATE SET email=EXCLUDED.email,
      digest=EXCLUDED.digest,issued_at=EXCLUDED.issued_at,expires_at=EXCLUDED.expires_at,attempts=EXCLUDED.attempts`,
      [id,change.email,change.digest,change.issuedAt,change.expiresAt,change.attempts]);
  }
  async applyEmailChange(id: string, email: string) {
    try {
      await this.sql.query('UPDATE identity_users SET email=$2,verified_at=statement_timestamp() WHERE id=$1',[id,email]);
    } catch (error) {
      if ((error as {code?:string}).code !== '23505') throw error;
      throw new BusinessError(409, 'EMAIL_UNAVAILABLE', 'El correo indicado no está disponible.');
    }
    await this.sql.query('DELETE FROM identity_email_changes WHERE user_id=$1',[id]);
    return true;
  }
}

export class PgIdentityRepository implements IdentityRepository {
  constructor(private sql: Sql, private tx: Transaction) {}
  transaction<T>(work: (store: IdentityStore) => Promise<T>) {
    return this.tx(sql=>work(new PgIdentityStore(sql)));
  }
  async consume(bucket: string, maximum: number, seconds: number) {
    const result=await this.sql.query(`INSERT INTO identity_limits(bucket,count,expires_at)
      VALUES ($1,1,statement_timestamp()+make_interval(secs=>$3))
      ON CONFLICT (bucket) DO UPDATE SET
        count=CASE WHEN identity_limits.expires_at<=statement_timestamp() THEN 1 ELSE identity_limits.count+1 END,
        expires_at=CASE WHEN identity_limits.expires_at<=statement_timestamp() THEN EXCLUDED.expires_at ELSE identity_limits.expires_at END
      WHERE identity_limits.expires_at<=statement_timestamp() OR identity_limits.count<$2 RETURNING count`,[bucket,maximum,seconds]);
    return result.rowCount===1;
  }
  async prune() {
    await this.sql.query('DELETE FROM identity_limits WHERE expires_at<statement_timestamp()');
    await this.sql.query('DELETE FROM identity_sessions WHERE expires_at<statement_timestamp()');
    await this.sql.query('DELETE FROM identity_challenges WHERE expires_at<statement_timestamp()');
    await this.sql.query('DELETE FROM identity_email_changes WHERE expires_at<statement_timestamp()');
  }
}
