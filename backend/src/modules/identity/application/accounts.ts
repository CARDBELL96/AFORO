import { BusinessError } from '../../../shared';
import type { Role } from './facade';

export interface Profile { id: string; email: string; name: string; role: Role; verified: boolean; administrativelyActivated?: boolean; mustChangePassword?: boolean; phone?: string; avatar?: string; city?: string; genres?: string[] }
export interface Account extends Profile { passwordHash: string; temporaryPasswordExpiresAt?: Date }
export type Purpose = 'verify' | 'reset';
export interface Challenge { digest: string; issuedAt: Date; expiresAt: Date; attempts: number }
export interface ProfilePreferences { city?: string | null; genres?: string[] }
export interface EmailChange extends Challenge { email: string }
export interface IdentityStore {
  revokeOtherSessions(id: string, digest: string): Promise<void>;
  emailChange(id: string): Promise<EmailChange | undefined>;
  putEmailChange(id: string, change: EmailChange): Promise<void>;
  applyEmailChange(id: string, email: string): Promise<boolean>;
  byEmail(email: string): Promise<Account | undefined>;
  lockUser(id: string): Promise<Account | undefined>;
  insert(user: Account): Promise<boolean>;
  challenge(id: string, purpose: Purpose): Promise<Challenge | undefined>;
  findReset(digest: string): Promise<string | undefined>;
  putChallenge(id: string, purpose: Purpose, challenge: Challenge): Promise<void>;
  removeChallenge(id: string, purpose: Purpose): Promise<void>;
  createSession(id: string, digest: string, expiresAt: Date): Promise<void>;
  session(digest: string): Promise<Account | undefined>;
  revoke(digest: string): Promise<boolean>;
  verify(id: string): Promise<void>;
  resetPassword(id: string, hash: string): Promise<void>;
  updateProfile(id: string, name: string, phone: string | null, avatar: string | null | undefined, preferences?: ProfilePreferences): Promise<void>;
  audit(id: string, action: string): Promise<void>;
}
export interface IdentityRepository {
  transaction<T>(work: (store: IdentityStore) => Promise<T>): Promise<T>;
  consume(bucket: string, maximum: number, seconds: number): Promise<boolean>;
}
export interface IdentityCrypto {
  id(): string;
  otp(): string;
  token(): string;
  digest(value: string): string;
  matches(a: string, b: string): boolean;
  hash(password: string): Promise<string>;
  check(password: string, hash?: string): Promise<boolean>;
}
export interface IdentityMail {
  send(email: string, purpose: Purpose, secret: string): Promise<void>;
  sendInvitation?(email:string,token:string):Promise<void>;
}

const receipt = { accepted: true } as const;
export const SESSION_SECONDS = 7 * 24 * 60 * 60;
const nowPlus = (seconds: number) => new Date(Date.now() + seconds * 1000);
const profile = ({ id, email, name, verified, role, administrativelyActivated, mustChangePassword, phone, avatar, city, genres }: Account): Profile => ({
  id, email, name, verified, role,
  ...(administrativelyActivated ? { administrativelyActivated: true } : {}),
  ...(mustChangePassword ? { mustChangePassword: true } : {}),
  phone, avatar, city, genres,
});
const unauthorized = () => new BusinessError(401, 'UNAUTHORIZED', 'Inicia sesión para continuar.');
const invalidCode = () => new BusinessError(400, 'INVALID_CHALLENGE', 'El código o enlace es inválido o venció.');

export class Accounts {
  constructor(private repo: IdentityRepository, private crypto: IdentityCrypto, private mail: IdentityMail) {}

  async limit(operation: string, address: string, discriminator = '') {
    const key = this.crypto.digest('limit:' + JSON.stringify([operation, address]));
    const subject = discriminator && this.crypto.digest('subject:' + JSON.stringify([operation, discriminator]));
    if (!await this.repo.consume(key, 30, 900) || (subject && !await this.repo.consume(subject, 10, 900)))
      throw new BusinessError(429, 'RATE_LIMITED', 'Espera unos minutos antes de reintentar.');
  }

  async register(email: string, name: string, password: string) {
    const user = { id: this.crypto.id(), email, name, passwordHash: await this.crypto.hash(password),
      role: 'FAN' as const, verified: false };
    const otp = this.crypto.otp();
    const created = await this.repo.transaction(async store => {
      if (!await store.insert(user)) return false;
      await this.putChallenge(store, user.id, 'verify', otp, 600);
      await store.audit(user.id, 'registered');
      return true;
    });
    if (created) void this.deliver(email, 'verify', otp);
    return receipt;
  }

  async login(email: string, password: string) {
    const user = await this.repo.transaction(store => store.byEmail(email));
    const valid = await this.crypto.check(password, user?.passwordHash);
    if (!user || !valid) throw new BusinessError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
    if (user.mustChangePassword && user.temporaryPasswordExpiresAt && user.temporaryPasswordExpiresAt.getTime() <= Date.now())
      throw new BusinessError(401, 'TEMPORARY_PASSWORD_EXPIRED', 'La contraseña temporal venció. Solicita una nueva al administrador.');
    return this.repo.transaction(async store => {
      const current = await store.lockUser(user.id);
      if (!current || current.passwordHash !== user.passwordHash || current.email !== email) throw unauthorized();
      await store.audit(current.id, 'login');
      return this.issue(store, current);
    });
  }

  hashPassword(password: string) {
    return this.crypto.hash(password);
  }

  async current(token: string) {
    const user = await this.repo.transaction(store => store.session(this.sessionDigest(token)));
    if (!user) throw unauthorized();
    return profile(user);
  }

  async renew(token: string) {
    const digest = this.sessionDigest(token);
    return this.repo.transaction(async store => {
      const user = await store.session(digest);
      const current = user && await store.lockUser(user.id);
      if (!current || !await store.revoke(digest)) throw unauthorized();
      await store.audit(current.id, 'session_renewed');
      return this.issue(store, current);
    });
  }

  async updateProfile(token: string, name: string | undefined, phone: string | null | undefined, avatar?: string | null, preferences: ProfilePreferences = {}) {
    const digest = this.sessionDigest(token);
    return this.repo.transaction(async store => {
      const session = await store.session(digest);
      const user = session && await store.lockUser(session.id);
      if (!user || !await store.session(digest)) throw unauthorized();
      const nextName=name??user.name;
      const nextPhone=phone===undefined ? user.phone??null : phone;
      await store.updateProfile(user.id, nextName, nextPhone, avatar, preferences);
      await store.audit(user.id, 'profile_updated');
      return profile({ ...user, name:nextName, city:preferences.city===undefined?user.city:preferences.city??undefined,
        genres:preferences.genres??user.genres, phone:nextPhone??undefined, avatar:avatar===undefined?user.avatar:avatar??undefined });
    });
  }

  private async withCurrentSession<T>(token: string, work: (store: IdentityStore, user: Account, digest: string) => Promise<T>) {
    const digest = this.sessionDigest(token);
    return this.repo.transaction(async store => {
      const session = await store.session(digest);
      const user = session && await store.lockUser(session.id);
      if (!user || user.mustChangePassword || !await store.session(digest)) throw unauthorized();
      return work(store, user, digest);
    });
  }

  async revokeOthers(token: string) {
    return this.withCurrentSession(token, async (store, user, digest) => {
      await store.revokeOtherSessions(user.id, digest);
      await store.audit(user.id, 'other_sessions_revoked');
      return receipt;
    });
  }

  async requestEmailChange(token: string, email: string, password: string) {
    const otp = this.crypto.otp();
    await this.withCurrentSession(token, async (store, user) => {
      if (!await this.crypto.check(password, user.passwordHash))
        throw new BusinessError(403, 'INVALID_CURRENT_PASSWORD', 'La contraseña actual es incorrecta.');
      if (user.email === email || await store.byEmail(email))
        throw new BusinessError(409, 'EMAIL_UNAVAILABLE', 'El correo indicado no está disponible.');
      await store.putEmailChange(user.id, { email, digest:this.crypto.digest(user.id+':'+email+':'+otp),
        issuedAt:new Date(), expiresAt:nowPlus(600), attempts:0 });
    });
    await this.deliver(email, 'verify', otp);
    return receipt;
  }

  async confirmEmailChange(token: string, otp: string) {
    const updated = await this.withCurrentSession(token, async (store, user, digest) => {
      const pending = await store.emailChange(user.id);
      if (!pending || pending.attempts >= 5 || pending.expiresAt <= new Date()) return;
      if (!this.crypto.matches(pending.digest, this.crypto.digest(user.id+':'+pending.email+':'+otp))) {
        await store.putEmailChange(user.id, { ...pending, attempts:pending.attempts+1 });
        return;
      }
      if (!await store.applyEmailChange(user.id, pending.email)) return;
      await store.removeChallenge(user.id, 'reset');
      await store.removeChallenge(user.id, 'verify');
      await store.revokeOtherSessions(user.id, digest);
      await store.audit(user.id, 'email_changed');
      return profile({ ...user, email:pending.email, verified:true });
    });
    if (!updated) throw invalidCode();
    return updated;
  }

  async changePassword(token: string, currentPassword: string, password: string) {
    const digest = this.sessionDigest(token);
    const session = await this.repo.transaction(store => store.session(digest));
    if (!session) throw unauthorized();
    if (!await this.crypto.check(currentPassword, session.passwordHash))
      throw new BusinessError(403, 'INVALID_CURRENT_PASSWORD', 'La contraseña actual es incorrecta.');
    const hash = await this.crypto.hash(password);
    return this.repo.transaction(async store => {
      const user = await store.lockUser(session.id);
      if (!user || user.passwordHash !== session.passwordHash || !await store.session(digest)) throw unauthorized();
      await store.resetPassword(user.id, hash);
      await store.removeChallenge(user.id, 'reset');
      await store.audit(user.id, 'password_changed');
      return receipt;
    });
  }

  async logout(token: string) {
    const digest = this.sessionDigest(token);
    await this.repo.transaction(async store => {
      const user = await store.session(digest);
      if (user && await store.lockUser(user.id) && await store.revoke(digest)) await store.audit(user.id, 'logout');
    });
  }

  async resend(email: string) {
    return this.sendChallenge(email, 'verify', 600);
  }

  async forgot(email: string) {
    return this.sendChallenge(email, 'reset', 900);
  }

  async verifyEmail(email: string, otp: string) {
    const verified = await this.repo.transaction(async store => {
      const user = await store.byEmail(email);
      if (!user || !await store.lockUser(user.id)) return false;
      const challenge = await store.challenge(user.id, 'verify');
      if (!challenge || challenge.attempts >= 5 || challenge.expiresAt <= new Date()) return false;
      if (!this.crypto.matches(challenge.digest, this.challengeDigest('verify', user.id, otp))) {
        await store.putChallenge(user.id, 'verify', { ...challenge, attempts: challenge.attempts + 1 });
        return false;
      }
      await store.removeChallenge(user.id, 'verify');
      await store.verify(user.id);
      await store.audit(user.id, 'email_verified');
      return true;
    });
    if (!verified) throw invalidCode();
    return receipt;
  }

  async reset(secret: string, password: string) {
    const digest = this.challengeDigest('reset', '', secret);
    const hash = await this.crypto.hash(password);
    const changed = await this.repo.transaction(async store => {
      const id = await store.findReset(digest);
      if (!id || !await store.lockUser(id)) return false;
      const challenge = await store.challenge(id, 'reset');
      if (!challenge || challenge.expiresAt <= new Date() || !this.crypto.matches(challenge.digest, digest)) return false;
      await store.removeChallenge(id, 'reset');
      await store.resetPassword(id, hash);
      await store.audit(id, 'password_reset');
      return true;
    });
    if (!changed) throw invalidCode();
    return receipt;
  }

  private async sendChallenge(email: string, purpose: Purpose, seconds: number) {
    let secret = purpose === 'verify' ? this.crypto.otp() : this.crypto.token();
    const created = await this.repo.transaction(async store => {
      const user = await store.byEmail(email);
      const account = user && await store.lockUser(user.id);
      if (!account || (purpose === 'verify' && account.verified)
        || (purpose === 'reset' && !account.verified)) return false;
      const previous = await store.challenge(account.id, purpose);
      if (previous && Date.now() - previous.issuedAt.getTime() < 60_000) return false;
      if (purpose === 'verify' && previous && this.crypto.matches(previous.digest,this.challengeDigest(purpose,account.id,secret)))
        secret=String((Number(secret)+1)%1_000_000).padStart(6,'0');
      await this.putChallenge(store, account.id, purpose, secret, seconds);
      await store.audit(account.id, purpose === 'verify' ? 'verification_requested' : 'reset_requested');
      return true;
    });
    if (created) void this.deliver(email, purpose, secret);
    return receipt;
  }

  private async deliver(email: string, purpose: Purpose, secret: string) {
    if (/(?:\.example|@aforo\.example)$/i.test(email.trim())) return;
    try { await this.mail.send(email, purpose, secret); }
    catch { console.warn('Correo de identidad no entregado por el adaptador.'); }
  }

  private putChallenge(store: IdentityStore, id: string, purpose: Purpose, secret: string, seconds: number) {
    return store.putChallenge(id, purpose, { digest: this.challengeDigest(purpose, id, secret),
      issuedAt: new Date(), expiresAt: nowPlus(seconds), attempts: 0 });
  }

  private challengeDigest(purpose: Purpose, id: string, secret: string) {
    return this.crypto.digest(purpose + ':' + (purpose === 'verify' ? id : '') + ':' + secret);
  }

  private sessionDigest(token: string) { return this.crypto.digest('session:' + token); }

  private async issue(store: IdentityStore, user: Account) {
    const token = this.crypto.token();
    await store.createSession(user.id, this.sessionDigest(token), nowPlus(SESSION_SECONDS));
    return { token, profile: profile(user) };
  }
}
