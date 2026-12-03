import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { Algorithm, hash, verify } from '@node-rs/argon2';
import type { IdentityCrypto } from '../application/accounts';

export class AccountCrypto implements IdentityCrypto {
  private readonly dummy: Promise<string>;
  constructor(private secret: string) { this.dummy=this.hash(this.token()); }
  id() { return randomUUID(); }
  otp() { return String(randomInt(1_000_000)).padStart(6,'0'); }
  token() { return randomBytes(32).toString('base64url'); }
  digest(value: string) { return createHmac('sha256',this.secret).update(value).digest('hex'); }
  matches(a: string,b: string) { return timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex')); }
  hash(password: string) {
    return hash(password,{algorithm:Algorithm.Argon2id,memoryCost:19_456,timeCost:2,parallelism:1});
  }
  async check(password: string, stored?: string) { return verify(stored ?? await this.dummy,password); }
}
