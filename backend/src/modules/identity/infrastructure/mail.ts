import { appendFile } from 'node:fs/promises';
import type { IdentityMail, Purpose } from '../application/accounts';

export function renderMail(purpose: Purpose, secret: string, origin: string) {
  const verifying=purpose==='verify';
  const subject=verifying?'Verifica tu correo · AFORO':'Restablece tu contraseña · AFORO';
  const link=origin+'/cuenta/restablecer#token='+encodeURIComponent(secret);
  const message=verifying?'Tu código de verificación dura 10 minutos.':'Este enlace se puede usar una vez y vence en 15 minutos.';
  return {
    subject,
    text: 'AFORO\n\n'+message+'\n'+(verifying?secret:link)+'\n\nSi no lo solicitaste, puedes ignorar este correo.',
    html: `<main style="background:#101114;color:#F4F0E8;padding:28px;font:16px system-ui"><h1 style="color:#D8F36A">AFORO</h1>
      <p>${message}</p>${verifying?`<strong style="font-size:28px">${secret}</strong>`:`<a style="color:#FF5538" href="${link}">Cambiar contraseña</a>`}
      <p>Si no lo solicitaste, puedes ignorar este correo.</p></main>`,
  };
}

export class ResendMail implements IdentityMail {
  constructor(private key: string, private from: string, private origin: string, private studioOrigin?:string) {}
  async send(email: string, purpose: Purpose, secret: string) {
    await this.dispatch(email,renderMail(purpose,secret,this.origin));
  }
  async sendInvitation(email:string,token:string){
    if(!this.studioOrigin)throw new Error('Origen de Studio sin configurar.');
    const link=this.studioOrigin+'/#invitation='+encodeURIComponent(token);
    await this.dispatch(email,{subject:'Invitación a AFORO Studio',text:
      'Te invitaron a colaborar en AFORO. Inicia sesión con este correo verificado para aceptar. El enlace vence en 24 horas.\n\n'+link});
  }
  private async dispatch(email:string,content:{subject:string;text:string;html?:string}) {
    const response=await fetch('https://api.resend.com/emails',{
      method:'POST',headers:{Authorization:'Bearer '+this.key,'Content-Type':'application/json'},
      body:JSON.stringify({from:this.from,to:[email],...content}),
      signal:AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Correo no aceptado por el proveedor.');
  }
}

export class LocalMail implements IdentityMail {
  constructor(private path: string, private origin: string) {}
  async send(email: string, purpose: Purpose, secret: string) {
    await appendFile(this.path,JSON.stringify({email,purpose,...renderMail(purpose,secret,this.origin)})+'\n',{mode:0o600});
  }
}
