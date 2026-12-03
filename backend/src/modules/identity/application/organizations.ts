import { randomUUID } from 'node:crypto';
import { BusinessError } from '../../../shared';

export type OrganizationRole = 'ORGANIZER' | 'GATE_OPERATOR';
export interface OrganizationSettings { name:string; contactEmail:string|null; logoId:string|null }
export interface Membership {
  id: string;
  name: string;
  role: OrganizationRole;
}
export interface OrganizationStore {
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
  constructor(private readonly store: OrganizationStore) {}
  list(user: string) { return this.store.list(user); }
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
