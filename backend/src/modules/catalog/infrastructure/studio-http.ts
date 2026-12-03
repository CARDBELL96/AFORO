import { BusinessError, missing } from '../../../shared';
import type { Accounts } from '../../identity/application/accounts';
import type { Organizations } from '../../identity/application/organizations';
import type { StudioCatalog } from '../application/studio';
import { uuidPattern } from '../../../http-contract';
import { ticketTokenPattern, identifierPattern } from '../../../http-contract';
import type { Core } from '../../../core';
import { AIError, geminiProvider, generate } from './intelligence';
import { contracts, type Route } from '../application/intelligence-contracts';

const quotas=new Map<string,{count:number;until:number;active:number}>();
async function intelligence(resource:string,org:string,input:unknown,signal:AbortSignal) {
  const model=process.env.AI_MODEL;
  const key=process.env.GEMINI_API_KEY;
  const provider=model && key ? geminiProvider(model,key) : undefined;
  if(resource==='ai/status') return {version:1,mode:provider?.mode??'not_configured'};
  const route=('/api/'+resource) as Route;
  if (!Object.hasOwn(contracts,route)) throw missing();
  const now=Date.now();
  for(const [id,q] of quotas) if(q.until<=now && q.active===0) quotas.delete(id);
  const quota=quotas.get(org)??{count:0,until:now+60_000,active:0};
  if(quota.active>=2 || quota.count>=12) throw new BusinessError(429,'local_limit','Límite temporal de AFORO Intelligence.');
  quotas.set(org,quota);
  quota.count++;
  quota.active++;
  try {return await generate(route,input,provider,signal,25_000);}
  catch(error) {
    if(error instanceof AIError) throw new BusinessError(error.status,error.code,'AFORO Intelligence no pudo completar la solicitud.');
    throw error;
  } finally { quota.active--; }
}

const prefix = '/api/v1/studio/';
const bad = () => new BusinessError(400,'INVALID_INPUT','Revisa los campos de la solicitud.');
function uuid(input: unknown, optional: true): string | undefined;
function uuid(input: unknown, optional?: false): string;
function uuid(input: unknown, optional = false) {
  if (input === undefined && optional) return undefined;
  if (typeof input !== 'string' || !uuidPattern.test(input)) throw bad();
  return input.toLowerCase();
}
function record(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw bad();
  return input as Record<string, unknown>;
}
function label(input: unknown) {
  if (typeof input !== 'string' || !input.trim() || input.trim().length > 120) throw bad();
  return input.trim();
}
export async function studioRoute(
  method: string | undefined, path: string | undefined, token: string,
  core: { accounts?: Accounts; organizations?: Organizations; studio?: StudioCatalog; gates?: Core['gates']; access: Core['access']; studioMetrics?: Core['studioMetrics']; studioOperations?:Core['studioOperations'] },
  body: () => Promise<Record<string, unknown>>, signal:AbortSignal,
) {
  const inAccess = path?.startsWith('/api/v1/gate/');
  if (!inAccess && !path?.startsWith(prefix)) return;
  const {accounts, organizations, studio, gates} = core;
  if (!accounts || !organizations || !studio)
    throw new BusinessError(503,'STUDIO_UNAVAILABLE','Studio no está habilitado.');
  const account = await accounts.current(token);
  if (!account.verified && !account.administrativelyActivated) throw new BusinessError(403,'EMAIL_NOT_VERIFIED','Verifica tu correo para continuar.');
  if (account.mustChangePassword) throw new BusinessError(403,'PASSWORD_CHANGE_REQUIRED','Debes cambiar tu contraseña temporal antes de continuar.');
  if (inAccess && gates) {
    const route = path!.slice('/api/v1/gate/'.length);
    if (method === 'GET' && route === 'assignments') {
      const memberships = await organizations.list(account.id);
      const allowed = new Set(memberships.filter(m=>m.role==='GATE_OPERATOR').map(m=>m.id));
      const assignments=(await gates.list(account.id)).filter(row=>allowed.has(String(row.organizationId)));
      const data=await Promise.all(assignments.map(async row=>({...row,
        eventName:await studio.eventName(String(row.organizationId),String(row.eventId)),
      })));
      return {status:200,data};
    }
    if (method !== 'POST' || !['history','scan'].includes(route)) throw missing();
    const data = await body();
    const scope = await gates.scope(account.id,uuid(data.assignmentId));
    await organizations.require(scope.organizationId,account.id,'GATE_OPERATOR');
    if (route === 'history') return {status:200,data:await gates.history(scope.id)};
    if (typeof data.token !== 'string' || !ticketTokenPattern.test(data.token))
      throw new BusinessError(422,'INVALID_TICKET','Este código no corresponde a una entrada válida de AFORO.');
    return {status:200,data:await core.access.scan(data.token,uuid(data.attemptId),scope)};
  }
  const resource = path!.slice(prefix.length);
  if(method==='GET' && resource==='admin/overview'){
    const identity=await organizations.globalOverview(account.id);
    return {status:200,data:{...identity,events:await studio.adminEvents()}};
  }
  if (method === 'GET' && resource === 'organizations')
    return { status:200, data:await organizations.list(account.id) };
  if (method !== 'POST') throw missing();
  const input = await body();
  if(resource==='admin/action'){
    const action=input.action;
    if(action!=='createOrganization' && action!=='suspendOrganization' && action!=='resumeOrganization' && action!=='renameOrganization' &&
      action!=='suspendAccount' && action!=='resumeAccount' && action!=='addOwner' && action!=='removeOwner' &&
      action!=='grantAdmin' && action!=='revokeAdmin' && action!=='revokeSessions')throw bad();
    const target=uuid(input.target);
    const organization=action==='addOwner'||action==='removeOwner'?uuid(input.organizationId):undefined;
    const name=action==='renameOrganization'||action==='createOrganization'?label(input.name):undefined;
    return {status:200,data:await organizations.administer(account.id,{action,target,organization,name})};
  }
  if(resource==='admin/accounts/create'){
    const email=label(input.email).toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (input.role!=='ORGANIZER'&&input.role!=='GATE_OPERATOR'))throw bad();
    await accounts.limit('createManagedAccount',account.id);
    const activateAdministratively=input.activateAdministratively!==false && input.activateAdministratively!=='false';
    return {status:201,data:await organizations.createManagedAccount(
      account.id,
      {organizationId:uuid(input.organizationId),name:label(input.name),email,role:input.role,activateAdministratively},
      raw=>accounts.hashPassword(raw),
    )};
  }
  if(resource==='admin/accounts/reset-password'){
    await accounts.limit('resetTemporaryPassword',account.id);
    return {status:200,data:await organizations.resetTemporaryPassword(
      account.id,
      uuid(input.target),
      raw=>accounts.hashPassword(raw),
    )};
  }
  if(resource==='admin/accounts/update'){
    const rawEmail=typeof input.email==='string'?label(input.email).toLowerCase():undefined;
    if(rawEmail!==undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail))throw bad();
    await accounts.limit('updateManagedAccount',account.id);
    return {status:200,data:await organizations.updateManagedAccount(account.id,uuid(input.target),{name:label(input.name),email:rawEmail})};
  }
  if(resource==='admin/accounts/delete'){
    await accounts.limit('deleteManagedAccount',account.id);
    return {status:200,data:await organizations.deleteManagedAccount(account.id,uuid(input.target))};
  }
  if(resource==='admin/organizations/impact'){
    return {status:200,data:await organizations.organizationImpact(account.id,uuid(input.organizationId))};
  }
  if(resource==='admin/organizations/delete'){
    await accounts.limit('deleteOrganization',account.id);
    return {status:200,data:await organizations.deleteOrganization(account.id,uuid(input.organizationId))};
  }
  if(resource==='admin/assignments/create' && gates){
    if(!await organizations.globalOverview(account.id))throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
    const orgId=uuid(input.organizationId);
    const memberId=uuid(input.memberId);
    const eventId=uuid(input.eventId);
    const sectorId=label(input.sectorId);
    const gateName=label(input.gate);
    if(!identifierPattern.test(sectorId))throw bad();
    const role=await organizations.list(memberId);
    if(!role.some(m=>m.id===orgId && m.role==='GATE_OPERATOR'))
      throw new BusinessError(422,'OPERATOR_UNAVAILABLE','La cuenta no es un operador activo en esa organización.');
    const created=await gates.create(orgId,memberId,eventId,gateName,sectorId);
    return {status:201,data:created};
  }
  if(resource==='admin/assignments/revoke' && gates){
    if(!await organizations.globalOverview(account.id))throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
    return {status:200,data:await gates.revoke(uuid(input.organizationId),uuid(input.assignmentId),account.id)};
  }
  if(resource==='admin/invitations'){
    const email=label(input.email).toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (input.role!=='ORGANIZER'&&input.role!=='GATE_OPERATOR'))throw bad();
    await accounts.limit('globalInvitation',account.id);
    return {status:201,data:await organizations.invite(uuid(input.organizationId),account.id,email,label(input.name),input.role,true)};
  }
  if(resource==='team/invitations/accept') {
    if(typeof input.token!=='string' || !/^[A-Za-z0-9_-]{43}$/.test(input.token))throw bad();
    await accounts.limit('acceptInvitation',account.id);
    return {status:200,data:await organizations.acceptInvitation(input.token,account.id,account.email)};
  }
  if (resource === 'organizations')
    return { status:201, data:await organizations.create(account.id,label(input.name)) };
  const org = uuid(input.organizationId);
  await organizations.require(org,account.id,'ORGANIZER');
  if(resource==='team/invitations') return {status:200,data:await organizations.invitations(org,account.id)};
  if(resource==='team/invitations/create') {
    const email=label(input.email).toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (input.role!=='ORGANIZER'&&input.role!=='GATE_OPERATOR'))throw bad();
    await accounts.limit('createInvitation',account.id);
    return {status:201,data:await organizations.invite(org,account.id,email,label(input.name),input.role)};
  }
  if(resource==='team/invitations/cancel')
    return {status:200,data:await organizations.cancelInvitation(org,uuid(input.invitationId),account.id)};
  if(resource==='team/invitations/renew'){
    await accounts.limit('renewInvitation',account.id);
    return {status:201,data:await organizations.renewInvitation(org,uuid(input.invitationId),account.id)};
  }
  if(resource==='assignments/list' && gates) return {status:200,data:await gates.organizationAssignments(org)};
  if(resource==='assignments/revoke' && gates) return {status:200,data:await gates.revoke(org,uuid(input.assignmentId),account.id)};
  if(resource==='settings') {
    if(input.settings===undefined) return {status:200,data:await organizations.settings(org,account.id)};
    const settings=record(input.settings);
    const contact=settings.contactEmail;
    if(contact!==null && (typeof contact!=='string' || contact.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact))) throw bad();
    const logoId=settings.logoId===null?null:uuid(settings.logoId);
    if(logoId) await studio.media(logoId,org);
    return {status:200,data:await organizations.settings(org,account.id,{name:label(settings.name),contactEmail:contact,logoId})};
  }
  if (resource==='operations' && core.studioOperations) {
    const eventId=uuid(input.eventId);
    const page=input.page??0;
    const query=input.query??'';
    const sector=input.sector??'';
    if (typeof page!=='number' || !Number.isSafeInteger(page) || page<0 || page>2000 ||
        typeof query!=='string' || !/^[\da-f-]{0,36}$/i.test(query) ||
        typeof sector!=='string' || (sector!=='' && !identifierPattern.test(sector))) throw bad();
    const event=(await studio.list(org)).events.find(candidate=>candidate.id===eventId);
    if (!event?.publishedEventId) throw missing();
    return {status:200,data:await core.studioOperations(org,eventId,event.publishedEventId,sector,query.toLowerCase(),page)};
  }
  if (resource==='team') return {status:200,data:await organizations.members(org,account.id)};
  if (resource==='team/status') {
    if (typeof input.suspended!=='boolean') throw bad();
    if (input.revoke!==undefined && (typeof input.revoke!=='boolean' || (input.revoke && !input.suspended))) throw bad();
    return {status:200,data:await organizations.setSuspended(org,account.id,uuid(input.memberId),input.suspended,input.revoke)};
  }
  if (resource.startsWith('ai/')) return {status:200,data:await intelligence(resource,org,input.request,signal)};
  if (resource==='media') return {status:201,data:await studio.uploadMedia(org,input.type,input.content)};
  if (resource==='media/read') {
    const media=await studio.media(uuid(input.id),org);
    return {status:200,data:{type:media.type,content:media.content.toString('base64')}};
  }
  if (resource === 'workspace') {
    const {venues,events}=await studio.list(org);
    const projected=await Promise.all(events.map(async event=>({...event,
      ...(event.publishedEventId && core.studioMetrics ? await core.studioMetrics(event.id,event.publishedEventId) : {})})));
    return { status:200,data:{venues,events:projected} };
  }
  if (resource === 'venues') {
    const details = record(input.details);
    label(record(details.location).name);
    return { status:200,data:await studio.saveVenue(org,uuid(input.id,true),details) };
  }
  if (resource === 'events/lifecycle') {
    const action=input.action;
    if (action!=='archive' && action!=='restore' && action!=='cancel' && action!=='delete') throw bad();
    return { status:200, data:await studio.setLifecycle(org,uuid(input.eventId),action) };
  }
  if (resource === 'events') {
    const details = record(input.details);
    label(details.name);
    return { status:200,data:await studio.saveEvent(org,uuid(input.id,true),uuid(details.venueId,true) ?? null,details) };
  }
  if (resource === 'publish') return { status:200,data:await studio.publish(org,uuid(input.id)) };
  if (resource === 'assignments' && gates) {
    const eventId = uuid(input.eventId);
    const email = label(input.email).toLowerCase();
    const gate = label(input.gate);
    const sector = input.sectorId;
    if (typeof sector !== 'string' || !identifierPattern.test(sector)) throw bad();
    const event = (await studio.list(org)).events.find(item=>item.id===eventId);
    const sectors = event?.details.sectors;
    if (!event?.publishedEventId || !Array.isArray(sectors) || !sectors.some(s=>s?.id===sector)) throw missing();
    const operator = await organizations.addOperator(org,account.id,email);
    return {status:201,data:await gates.create(org,operator,eventId,gate,sector)};
  }
  throw missing();
}
