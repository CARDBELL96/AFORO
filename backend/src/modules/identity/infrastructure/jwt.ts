import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { BusinessError } from '../../../shared';
import type { IIdentityModuleFacade,Role } from '../application/facade';

const encode=(value:unknown)=>Buffer.from(JSON.stringify(value)).toString('base64url');
const same=(a:string,b:string)=>a.length===b.length && Buffer.byteLength(a)===Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a),Buffer.from(b));
export class DemoIdentity implements IIdentityModuleFacade {
  constructor(private secret:string,private operatorKey?:string) {
    if (Buffer.byteLength(secret)<32) throw new Error('AFORO_JWT_SECRET requiere al menos 32 bytes.');
  }
  private signature(input:string) {return createHmac('sha256',this.secret).update(input).digest('base64url');}
  session(role:Role,operatorKey?:string) {
    if (role==='GATE_OPERATOR' && (!this.operatorKey || !operatorKey || !same(operatorKey,this.operatorKey)))
      throw new BusinessError(403,'FORBIDDEN','Clave de operador incorrecta.');
    const body=`${encode({alg:'HS256',typ:'JWT'})}.${encode({sub:randomUUID(),role,exp:Math.floor(Date.now()/1000)+3600})}`;
    return {token:`${body}.${this.signature(body)}`};
  }
  authorize(header:string|undefined,role:Role) {
    try {
      const match=/^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(header??'');
      if (match && same(match[3],this.signature(`${match[1]}.${match[2]}`))) {
        const p=JSON.parse(Buffer.from(match[2],'base64url').toString('utf8'));
        if (p.exp>Date.now()/1000 && typeof p.sub==='string') {
          if (p.role!==role) throw new BusinessError(403,'FORBIDDEN','Permiso insuficiente.');
          return p.sub as string;
        }
      }
    } catch (error) {if (error instanceof BusinessError) throw error;}
    throw new BusinessError(401,'UNAUTHORIZED','Inicia una sesión de demostración.');
  }
}
