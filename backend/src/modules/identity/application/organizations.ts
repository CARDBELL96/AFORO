import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { BusinessError } from '../../../shared';

export type OrganizationRole = 'ORGANIZER' | 'GATE_OPERATOR';
export type AdministrationAction='createOrganization'|'suspendOrganization'|'resumeOrganization'|'renameOrganization'|
  'suspendAccount'|'resumeAccount'|'addOwner'|'removeOwner'|'grantAdmin'|'revokeAdmin'|'revokeSessions';
export type DocumentType = 'DNI' | 'CE' | 'PASAPORTE' | 'OTRO';

export interface ManagedProfileFields {
  firstName?: string | null;
  lastName?: string | null;
  documentType?: DocumentType | null;
  documentNumber?: string | null;
  phone?: string | null;
  jobTitle?: string | null;
  avatar?: string | null;
}

export function maskDocumentNumber(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 4) return '****';
  return `${'*'.repeat(Math.min(8, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

export interface ManagedAccountInput extends ManagedProfileFields {
  id:string;organizationId:string;actor:string;name:string;email:string;role:OrganizationRole;
  passwordHash:string;activateAdministratively:boolean;expiresAt:Date;
}
export interface ManagedAccountReceipt {
  id:string;name:string;email:string;role:OrganizationRole;organizationId:string;
  temporaryPassword:string;temporaryPasswordExpiresAt:string;
  administrativelyActivated:boolean;verified:false;mustChangePassword:true;
}
export interface OrganizationSettings { name:string; contactEmail:string|null; logoId:string|null }
export interface Membership {
  id: string;
  name: string;
  role: OrganizationRole;
}
export interface OrganizationStore {
  administer(actor:string,input:{action:AdministrationAction;target:string;organization?:string;name?:string}):Promise<void>;
  createManagedAccount?(input:ManagedAccountInput):Promise<void>;
  resetTemporaryPassword?(actor:string,target:string,passwordHash:string,expiresAt:Date):Promise<{email:string;name:string}>;
  updateManagedAccount?(actor:string,target:string,input:{name:string;email?:string} & ManagedProfileFields):Promise<void>;
  deleteManagedAccount?(actor:string,target:string):Promise<{mode:'logical_delete'}>;
  organizationImpact?(actor:string,organization:string):Promise<{events:number;members:number;invitations:number;assignments:number;tickets:number;canDelete:boolean}>;
  deleteOrganization?(actor:string,organization:string):Promise<void>;
  globalOverview(actor:string):Promise<Record<string,unknown>|undefined>;
  isGlobalAdministrator(actor:string):Promise<boolean>;
  invite(input:{id:string;organization:string;actor:string;email:string;name:string;role:OrganizationRole;digest:string;global:boolean}):Promise<void>;
  invitations(organization:string):Promise<unknown[]>;
  cancelInvitation(organization:string,id:string,actor:string):Promise<boolean>;
  renewInvitation(organization:string,id:string,actor:string,replacement:string,digest:string):Promise<string|undefined>;
  acceptInvitation(digest:string,account:string,email:string):Promise<boolean>;
  settings(organization:string):Promise<OrganizationSettings>;
  saveSettings(organization:string,actor:string,input:OrganizationSettings):Promise<void>;
  members(organization: string, actor: string): Promise<Member[]>;
  setSuspended(organization: string, actor: string, member: string, suspended: boolean, revoke?: boolean): Promise<boolean>;
  create(id: string, name: string, owner: string): Promise<void>;
  list(user: string): Promise<Membership[]>;
  role(organization: string, user: string): Promise<OrganizationRole | undefined>;
  addOperator(organization: string, email: string): Promise<string | undefined>;
}
export interface Member {
  id: string;
  name: string;
  email: string;
  role: OrganizationRole;
  suspended: boolean;
  revoked: boolean;
}
export class Organizations {
  constructor(private readonly store: OrganizationStore,private readonly deliverInvitation?:(email:string,token:string)=>Promise<void>) {}
  list(user: string) { return this.store.list(user); }
  async administer(actor:string,input:Parameters<OrganizationStore['administer']>[1]){
    await this.store.administer(actor,input);
    return {accepted:true};
  }
  async createManagedAccount(
    actor:string,
    input:{organizationId:string;name:string;email:string;role:OrganizationRole;activateAdministratively:boolean} & ManagedProfileFields,
    hashPassword:(password:string)=>Promise<string>,
  ):Promise<ManagedAccountReceipt>{
    if(!this.store.createManagedAccount)throw new BusinessError(503,'FEATURE_UNAVAILABLE','Gestión directa no disponible.');
    if(!await this.store.isGlobalAdministrator(actor))
      throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
    const temporaryPassword=generateTemporaryPassword();
    const passwordHash=await hashPassword(temporaryPassword);
    const id=randomUUID();
    const expiresAt=new Date(Date.now()+24*60*60*1000);
    await this.store.createManagedAccount({
      id,organizationId:input.organizationId,actor,name:input.name,email:input.email,role:input.role,
      passwordHash,activateAdministratively:input.activateAdministratively,expiresAt,
      firstName:input.firstName,lastName:input.lastName,documentType:input.documentType,
      documentNumber:input.documentNumber,phone:input.phone,jobTitle:input.jobTitle,avatar:input.avatar,
    });
    return {
      id,name:input.name,email:input.email,role:input.role,organizationId:input.organizationId,
      temporaryPassword,temporaryPasswordExpiresAt:expiresAt.toISOString(),
      administrativelyActivated:input.activateAdministratively,verified:false,mustChangePassword:true,
    };
  }
  async resetTemporaryPassword(actor:string,target:string,hashPassword:(password:string)=>Promise<string>){
    if(!this.store.resetTemporaryPassword)throw new BusinessError(503,'FEATURE_UNAVAILABLE','Restablecimiento temporal no disponible.');
    if(!await this.store.isGlobalAdministrator(actor))
      throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
    const temporaryPassword=generateTemporaryPassword();
    const passwordHash=await hashPassword(temporaryPassword);
    const expiresAt=new Date(Date.now()+24*60*60*1000);
    const info=await this.store.resetTemporaryPassword(actor,target,passwordHash,expiresAt);
    return {
      id:target,email:info.email,name:info.name,
      temporaryPassword,temporaryPasswordExpiresAt:expiresAt.toISOString(),mustChangePassword:true as const,
    };
  }
  async updateManagedAccount(actor:string,target:string,input:{name:string;email?:string} & ManagedProfileFields){
    if(!this.store.updateManagedAccount)throw new BusinessError(503,'FEATURE_UNAVAILABLE','Edición administrativa no disponible.');
    if(!await this.store.isGlobalAdministrator(actor))
      throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
    await this.store.updateManagedAccount(actor,target,input);
    return {accepted:true};
  }
  async deleteManagedAccount(actor:string,target:string){
    if(!this.store.deleteManagedAccount)throw new BusinessError(503,'FEATURE_UNAVAILABLE','Eliminación administrativa no disponible.');
    if(!await this.store.isGlobalAdministrator(actor))
      throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
    return this.store.deleteManagedAccount(actor,target);
  }
  async organizationImpact(actor:string,organization:string){
    if(!this.store.organizationImpact)throw new BusinessError(503,'FEATURE_UNAVAILABLE','Consulta de impacto no disponible.');
    if(!await this.store.isGlobalAdministrator(actor))
      throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
    return this.store.organizationImpact(actor,organization);
  }
  async deleteOrganization(actor:string,organization:string){
    if(!this.store.deleteOrganization)throw new BusinessError(503,'FEATURE_UNAVAILABLE','Eliminación de organización no disponible.');
    if(!await this.store.isGlobalAdministrator(actor))
      throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
    await this.store.deleteOrganization(actor,organization);
    return {accepted:true};
  }
  async globalOverview(actor:string) {
    const overview=await this.store.globalOverview(actor);
    if(!overview)throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere autorización de Administrador Plus.');
    return overview;
  }
  async invite(organization:string, actor:string, email:string, name:string, role:OrganizationRole, global=false) {
    if(global){
      if(!await this.store.isGlobalAdministrator(actor))
        throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
    }else await this.require(organization,actor,'ORGANIZER');
    const token=randomBytes(32).toString('base64url');
    const id=randomUUID();
    await this.store.invite({id,organization,actor,email,name,role,digest:invitationDigest(token),global});
    return this.invitationReceipt(id,email,token);
  }
  async invitations(organization:string,actor:string) {
    await this.require(organization,actor,'ORGANIZER');
    return this.store.invitations(organization);
  }
  async cancelInvitation(organization:string,id:string,actor:string) {
    await this.require(organization,actor,'ORGANIZER');
    if(!await this.store.cancelInvitation(organization,id,actor))
      throw new BusinessError(404,'INVITATION_UNAVAILABLE','Invitación pendiente no disponible.');
    return {accepted:true};
  }
  async renewInvitation(organization:string,id:string,actor:string) {
    await this.require(organization,actor,'ORGANIZER');
    const token=randomBytes(32).toString('base64url');
    const replacement=randomUUID();
    const email=await this.store.renewInvitation(organization,id,actor,replacement,invitationDigest(token));
    if(!email)
      throw new BusinessError(404,'INVITATION_UNAVAILABLE','No se puede renovar esta invitación.');
    return this.invitationReceipt(replacement,email,token);
  }
  private async invitationReceipt(id:string,email:string,token:string){
    if(this.deliverInvitation){
      try{
        await this.deliverInvitation(email,token);
        return {id,token,expiresIn:86400,delivery:'accepted_by_provider'};
      }catch{ /* Se conserva un enlace válido para entrega privada. */ }
    }
    return {id,token,expiresIn:86400,delivery:'manual'};
  }
  async acceptInvitation(token:string,account:string,email:string) {
    if(!await this.store.acceptInvitation(invitationDigest(token),account,email))
      throw new BusinessError(409,'INVITATION_UNAVAILABLE','La invitación no está disponible para esta cuenta.');
    return {accepted:true};
  }
  async settings(organization:string,actor:string,input?:OrganizationSettings) {
    await this.require(organization,actor,'ORGANIZER');
    if(input) await this.store.saveSettings(organization,actor,input);
    return this.store.settings(organization);
  }
  async members(organization: string, actor: string) {
    await this.require(organization, actor, 'ORGANIZER');
    return this.store.members(organization, actor);
  }
  async setSuspended(organization: string, actor: string, member: string, suspended: boolean, revoke = false) {
    await this.require(organization, actor, 'ORGANIZER');
    if (!await this.store.setSuspended(organization, actor, member, suspended, revoke))
      throw new BusinessError(404, 'OPERATOR_NOT_FOUND', 'Operador no disponible en esta organización.');
    return { accepted: true };
  }
  async create(user: string, name: string) {
    const id = randomUUID();
    await this.store.create(id, name, user);
    return { id, name, role: 'ORGANIZER' as const };
  }
  async require(organization: string, user: string, role: OrganizationRole) {
    if (await this.store.role(organization, user) !== role)
      throw new BusinessError(403, 'ORGANIZATION_FORBIDDEN', 'No tienes permiso para esta organización.');
  }
  async addOperator(organization: string, user: string, email: string) {
    await this.require(organization, user, 'ORGANIZER');
    const operatorId = await this.store.addOperator(organization, email);
    if (!operatorId) throw new BusinessError(422, 'OPERATOR_UNAVAILABLE', 'La cuenta no está disponible para esta asignación.');
    return operatorId;
  }
}
const invitationDigest=(token:string)=>createHash('sha256').update(token).digest('hex');
function generateTemporaryPassword():string {
  // Contraseña temporal criptográficamente segura (18 caracteres) con alta entropía
  const body = randomBytes(12).toString('base64url').slice(0, 14);
  return `Af!${body}9`;
}
