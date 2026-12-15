import { appendFile } from 'node:fs/promises';
import type { IdentityMail, Purpose } from '../application/accounts';

function brandHeaderHtml(product: 'web' | 'studio') {
  const accent = '#FF5538';
  const suffix =
    product === 'studio'
      ? '<span style="display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:#23252C;color:#D8F36A;font-size:11px;font-weight:700;letter-spacing:0.12em;vertical-align:middle">STUDIO</span>'
      : '';
  // Isotipo geométrico de 5 ondas en tabla HTML compatible con Gmail/Outlook/Apple Mail
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:24px">
    <tr>
      <td style="vertical-align:middle;padding-right:10px">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="vertical-align:middle;padding-right:3px"><div style="width:4px;height:14px;border-radius:2px;background:${accent}"></div></td>
            <td style="vertical-align:middle;padding-right:3px"><div style="width:4px;height:24px;border-radius:2px;background:${accent}"></div></td>
            <td style="vertical-align:middle;padding-right:3px"><div style="width:4px;height:30px;border-radius:2px;background:${accent}"></div></td>
            <td style="vertical-align:middle;padding-right:3px"><div style="width:4px;height:20px;border-radius:2px;background:${accent}"></div></td>
            <td style="vertical-align:middle"><div style="width:4px;height:12px;border-radius:2px;background:${accent}"></div></td>
          </tr>
        </table>
      </td>
      <td style="vertical-align:middle;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#F4F0E8">aforo${suffix}</td>
    </tr>
  </table>`;
}

function wrapEmailLayout(product: 'web' | 'studio', title: string, bodyHtml: string, footerNote: string) {
  return `<!doctype html><html lang="es"><body style="margin:0;padding:24px 12px;background:#0C0D10;color:#F4F0E8;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;margin:0 auto;background:#14161B;border:1px solid #262932;border-radius:16px;overflow:hidden">
    <tr><td style="height:4px;background:#FF5538;font-size:0;line-height:0">&nbsp;</td></tr>
    <tr><td style="padding:28px 28px 24px">
      ${brandHeaderHtml(product)}
      <h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;color:#F4F0E8;font-weight:700">${title}</h1>
      ${bodyHtml}
      <hr style="border:0;border-top:1px solid #262932;margin:24px 0 16px">
      <p style="margin:0;font-size:12px;line-height:1.5;color:#9E9AA4">${footerNote}</p>
    </td></tr>
  </table>
</body></html>`;
}

export function renderMail(purpose: Purpose, secret: string, origin: string) {
  const verifying = purpose === 'verify';
  const subject = verifying ? 'Verifica tu correo · aforo' : 'Restablece tu contraseña · aforo';
  const link = origin + '/cuenta/restablecer#token=' + encodeURIComponent(secret);
  const message = verifying
    ? 'Usa este código de un solo uso para verificar tu cuenta. Expira en 10 minutos.'
    : 'Recibimos una solicitud para cambiar tu contraseña. Este enlace se usa una sola vez y vence en 15 minutos.';
  const bodyHtml = verifying
    ? `<p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#D6D2CA">${message}</p>
       <div style="margin:0 0 20px;padding:16px 20px;background:#101114;border:1px solid #2D313B;border-radius:12px;text-align:center">
         <strong style="font-size:32px;letter-spacing:0.22em;color:#D8F36A;font-family:ui-monospace,SFMono-Regular,Consolas,monospace">${secret}</strong>
       </div>`
    : `<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#D6D2CA">${message}</p>
       <p style="margin:0 0 18px"><a href="${link}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#FF5538;color:#101114;text-decoration:none;font-weight:700;font-size:15px">Cambiar contraseña</a></p>
       <p style="margin:0;font-size:12px;color:#9E9AA4;word-break:break-all">Enlace directo: ${link}</p>`;
  return {
    subject,
    text: 'aforo\n\n' + message + '\n' + (verifying ? secret : link) + '\n\nSi no lo solicitaste, puedes ignorar este correo.',
    html: wrapEmailLayout(
      'web',
      verifying ? 'Verifica tu correo electrónico' : 'Restablece tu contraseña',
      bodyHtml,
      'Si no realizaste esta solicitud, puedes ignorar este mensaje con tranquilidad. Equipo aforo · Perú.',
    ),
  };
}

export function renderInvitationMail(studioOrigin: string, token: string) {
  const link = studioOrigin + '/#invitation=' + encodeURIComponent(token);
  const message =
    'Te invitaron a colaborar en una organización de aforo STUDIO. Inicia sesión con este correo verificado para aceptar la invitación. El enlace vence en 24 horas.';
  const bodyHtml = `<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#D6D2CA">${message}</p>
    <p style="margin:0 0 18px"><a href="${link}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#D8F36A;color:#101114;text-decoration:none;font-weight:700;font-size:15px">Aceptar invitación en aforo STUDIO</a></p>
    <p style="margin:0;font-size:12px;color:#9E9AA4;word-break:break-all">Enlace directo: ${link}</p>`;
  return {
    subject: 'Invitación a aforo STUDIO',
    text: 'aforo STUDIO\n\n' + message + '\n\n' + link,
    html: wrapEmailLayout(
      'studio',
      'Tienes una invitación a aforo STUDIO',
      bodyHtml,
      'Este enlace es personal y expira en 24 horas. Si no esperabas esta invitación, puedes ignorar este correo.',
    ),
  };
}

export class ResendMail implements IdentityMail {
  constructor(private key: string, private from: string, private origin: string, private studioOrigin?: string) {}
  async send(email: string, purpose: Purpose, secret: string) {
    await this.dispatch(email, renderMail(purpose, secret, this.origin));
  }
  async sendInvitation(email: string, token: string) {
    if (!this.studioOrigin) throw new Error('Origen de Studio sin configurar.');
    await this.dispatch(email, renderInvitationMail(this.studioOrigin, token));
  }
  private async dispatch(email: string, content: { subject: string; text: string; html?: string }) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + this.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: this.from, to: [email], ...content }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Correo no aceptado por el proveedor.');
  }
}

export class LocalMail implements IdentityMail {
  constructor(private path: string, private origin: string) {}
  async send(email: string, purpose: Purpose, secret: string) {
    await appendFile(this.path, JSON.stringify({ email, purpose, ...renderMail(purpose, secret, this.origin) }) + '\n', { mode: 0o600 });
  }
}
