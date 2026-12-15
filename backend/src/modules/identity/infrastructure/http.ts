import type { IncomingMessage, ServerResponse } from 'node:http';
import { BusinessError } from '../../../shared';
import { accountRoutes, routeKey, type AccountOperation } from '../../../http-contract';
import { SESSION_SECONDS, type Accounts } from '../application/accounts';

const cookie='aforo_session';
const tokenPattern=/^[a-zA-Z0-9_-]{43}$/;
const invalid=()=>new BusinessError(400,'INVALID_INPUT','Revisa los campos de la solicitud.');
const operations=new Map(Object.keys(accountRoutes).map(id=>[routeKey(id as AccountOperation),id as AccountOperation]));

export function sessionToken(req: IncomingMessage) {
  const value=req.headers.cookie?.split(';').map(part=>part.trim()).find(part=>part.startsWith(cookie+'='))
    ?.slice(cookie.length+1);
  return value && tokenPattern.test(value) ? value : '';
}

function setCookie(res: ServerResponse, token: string, secure: boolean) {
  res.setHeader('Set-Cookie',cookie+'='+token+'; Path=/api/v1; HttpOnly; SameSite=Lax; Max-Age='+
    (token?SESSION_SECONDS:0)+(secure?'; Secure':''));
}

function email(input: unknown) {
  const value=typeof input==='string'?input.trim().toLowerCase():'';
  if (value.length>254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)) throw invalid();
  return value;
}

function password(input: unknown, creating: boolean) {
  if (typeof input!=='string' || input.length<(creating?12:1) || Buffer.byteLength(input)>512) throw invalid();
  return input;
}

export async function accountRoute(key: string, req: IncomingMessage, res: ServerResponse, accounts: Accounts | undefined,
  secure: boolean, body: () => Promise<Record<string,unknown>>) {
  const operation=operations.get(key);
  if (!operation) return;
  if (!accounts) throw new BusinessError(503,'IDENTITY_UNAVAILABLE','El servicio de cuenta no está habilitado en esta API.');
  const token=sessionToken(req);
  if (operation==='getProfile') return { status:200,data:await accounts.current(token) };
  const input=await body();
  const address=req.socket.remoteAddress??'unknown';
  if (operation==='updateProfile') {
    const name=typeof input.name==='string'?input.name.trim():input.name;
    const phone=input.phone;
    const avatar=input.avatar;
    if (name!==undefined && (typeof name!=='string' || !name || name.length>100 || /[\x00-\x1f\x7f]/.test(name))) throw invalid();
    if (phone!==undefined && phone!==null && (typeof phone!=='string' || !/^\+[1-9][0-9]{7,14}$/.test(phone))) throw invalid();
    if (avatar!==undefined && avatar!==null && (typeof avatar!=='string' || avatar.length>65536 ||
      !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(avatar))) throw invalid();
    const city=typeof input.city==='string'?input.city.trim():input.city;
    const genres=input.genres;
    if (city!==undefined && city!==null && (typeof city!=='string' || !city || city.length>100 || /[\x00-\x1f\x7f]/.test(city))) throw invalid();
    if (genres!==undefined && (!Array.isArray(genres) || genres.length>10 || genres.some(genre=>
      typeof genre!=='string' || !/^[a-z-]{3,24}$/.test(genre)))) throw invalid();
    if ([name,phone,avatar,city,genres].every(field=>field===undefined)) throw invalid();
    await accounts.limit(operation,address,token);
    return {status:200,data:await accounts.updateProfile(token,name,phone,avatar,
      {city,genres:genres && [...new Set(genres)]})};
  }
  if (operation==='revokeOtherSessions' || operation==='requestEmailChange' || operation==='confirmEmailChange') {
    const profile=await accounts.current(token);
    await accounts.limit(operation,address,profile.id);
    if (operation==='revokeOtherSessions') return {status:200,data:await accounts.revokeOthers(token)};
    if (operation==='requestEmailChange') return {status:202,data:await accounts.requestEmailChange(
      token,email(input.email),password(input.currentPassword,false))};
    if (typeof input.code!=='string' || !/^\d{6}$/.test(input.code)) throw invalid();
    return {status:200,data:await accounts.confirmEmailChange(token,input.code)};
  }
  if (operation==='changePassword') {
    const profile=await accounts.current(token);
    await accounts.limit(operation,address,profile.id);
    const data=await accounts.changePassword(token,password(input.currentPassword,false),password(input.password,true));
    setCookie(res,'',secure);
    return {status:200,data};
  }
  if (operation==='logoutAccount') {
    await accounts.logout(token);
    setCookie(res,'',secure);
    return { status:200,data:{accepted:true} };
  }
  if (operation==='renewAccount') {
    await accounts.limit(operation,address,token);
    const session=await accounts.renew(token);
    setCookie(res,session.token,secure);
    return { status:200,data:session.profile };
  }
  if (operation==='resetPassword') {
    await accounts.limit(operation,address);
    if (typeof input.token!=='string' || !tokenPattern.test(input.token)) throw invalid();
    const data=await accounts.reset(input.token,password(input.password,true));
    setCookie(res,'',secure);
    return { status:200,data };
  }
  const accountEmail=email(input.email);
  await accounts.limit(operation,address,accountEmail);
  switch (operation) {
    case 'registerAccount': {
      const name=typeof input.name==='string'?input.name.trim():'';
      if (!name || name.length>100 || /[\x00-\x1f\x7f]/.test(name)) throw invalid();
      return { status:202,data:await accounts.register(accountEmail,name,password(input.password,true)) };
    }
    case 'loginAccount': {
      const session=await accounts.login(accountEmail,password(input.password,false));
      setCookie(res,session.token,secure);
      return { status:200,data:session.profile };
    }
    case 'verifyEmail': {
      const profile=await accounts.current(token);
      if (profile.email!==accountEmail) throw new BusinessError(403,'FORBIDDEN','Verifica el correo de tu cuenta.');
      if (typeof input.code!=='string' || !/^\d{6}$/.test(input.code)) throw invalid();
      return { status:200,data:await accounts.verifyEmail(accountEmail,input.code) };
    }
    case 'resendVerification': return { status:202,data:await accounts.resend(accountEmail) };
    case 'forgotPassword': return { status:202,data:await accounts.forgot(accountEmail) };
  }
}
