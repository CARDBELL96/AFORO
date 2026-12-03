import type { Sql, Transaction } from '../../../shared';
import type { Membership, OrganizationRole, OrganizationStore, OrganizationSettings } from '../application/organizations';

export class PgOrganizations implements OrganizationStore {
  constructor(private readonly sql: Sql, private readonly tx: Transaction) {}
  async settings(organization:string) {
    const {rows:[row]}=await this.sql.query('SELECT name,contact_email,logo_id FROM identity_organizations WHERE id=$1',[organization]);
    return {name:String(row.name),contactEmail:row.contact_email as string|null,logoId:row.logo_id as string|null};
  }
  async saveSettings(organization:string,actor:string,input:OrganizationSettings) {
    await this.tx(async db=>{
      await db.query('UPDATE identity_organizations SET name=$2,contact_email=$3,logo_id=$4 WHERE id=$1',
        [organization,input.name,input.contactEmail,input.logoId]);
      await db.query('INSERT INTO identity_audit(user_id,action) VALUES ($1,$2)',
        [actor,'organization_settings_updated:'+organization]);
    });
  }
  async create(id: string, name: string, owner: string) {
    await this.tx(async db => {
      await db.query('INSERT INTO identity_organizations(id,name) VALUES ($1,$2)', [id,name]);
      await db.query("INSERT INTO identity_memberships(organization_id,user_id,role) VALUES ($1,$2,'ORGANIZER')", [id,owner]);
    });
  }
  async list(user: string): Promise<Membership[]> {
    const { rows } = await this.sql.query(`SELECT o.id,o.name,m.role FROM identity_memberships m
      JOIN identity_organizations o ON o.id=m.organization_id WHERE m.user_id=$1 AND m.suspended_at IS NULL AND m.revoked_at IS NULL ORDER BY o.name,o.id`, [user]);
    return rows.map(row => ({ id: String(row.id), name: String(row.name), role: row.role as OrganizationRole }));
  }
  async role(organization: string, user: string) {
    const { rows: [row] } = await this.sql.query('SELECT role FROM identity_memberships WHERE organization_id=$1 AND user_id=$2 AND suspended_at IS NULL AND revoked_at IS NULL', [organization,user]);
    return row?.role as OrganizationRole | undefined;
  }
  async addOperator(organization: string, email: string) {
    const { rows: [row] } = await this.sql.query(`INSERT INTO identity_memberships(organization_id,user_id,role)
      SELECT $1,id,'GATE_OPERATOR' FROM identity_users WHERE email=$2 AND verified_at IS NOT NULL
      ON CONFLICT(organization_id,user_id) DO UPDATE SET role='GATE_OPERATOR'
      WHERE identity_memberships.role='GATE_OPERATOR' AND identity_memberships.suspended_at IS NULL
        AND identity_memberships.revoked_at IS NULL RETURNING user_id`, [organization,email]);
    return row ? String(row.user_id) : undefined;
  }
  async members(organization: string, actor: string) {
    const {rows} = await this.sql.query(`SELECT u.id,u.display_name,u.email,m.role,m.suspended_at,m.revoked_at
      FROM identity_memberships m JOIN identity_users u ON u.id=m.user_id
      WHERE m.organization_id=$1 AND EXISTS (
        SELECT 1 FROM identity_memberships a WHERE a.organization_id=$1 AND a.user_id=$2
          AND a.role='ORGANIZER' AND a.suspended_at IS NULL AND a.revoked_at IS NULL)
      ORDER BY u.display_name,u.id`,[organization,actor]);
    return rows.map(row=>({id:String(row.id),name:String(row.display_name),email:String(row.email),
      role:row.role as OrganizationRole,suspended:Boolean(row.suspended_at),revoked:Boolean(row.revoked_at)}));
  }
  async setSuspended(organization: string, actor: string, member: string, suspended: boolean, revoke=false) {
    const result = await this.sql.query(`WITH target AS (
      UPDATE identity_memberships m
        SET suspended_at=CASE WHEN $4::boolean THEN COALESCE(m.suspended_at,statement_timestamp()) ELSE NULL END,
            revoked_at=CASE WHEN $5::boolean THEN statement_timestamp() ELSE NULL END
        WHERE m.organization_id=$1 AND m.user_id=$3 AND m.role='GATE_OPERATOR' AND m.revoked_at IS NULL AND EXISTS (
          SELECT 1 FROM identity_memberships a WHERE a.organization_id=$1 AND a.user_id=$2
            AND a.role='ORGANIZER' AND a.suspended_at IS NULL AND a.revoked_at IS NULL)
      RETURNING m.user_id
    )
    INSERT INTO identity_membership_audit(organization_id,actor_id,member_id,suspended,revoked)
    SELECT $1,$2,user_id,$4,$5 FROM target`,[organization,actor,member,suspended,revoke]);
    return result.rowCount===1;
  }
}
