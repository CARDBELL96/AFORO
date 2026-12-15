import { BusinessError, type Sql, type Transaction } from '../../../shared';
import type { Membership, OrganizationRole, OrganizationStore, OrganizationSettings } from '../application/organizations';

export class PgOrganizations implements OrganizationStore {
  constructor(private readonly sql: Sql, private readonly tx: Transaction) {}
  async isGlobalAdministrator(actor:string){
    const result=await this.sql.query(`SELECT 1 FROM identity_global_administrators a JOIN identity_users u ON u.id=a.user_id
      WHERE a.user_id=$1 AND u.verified_at IS NOT NULL AND u.administrative_suspended_at IS NULL`,[actor]);
    return result.rowCount===1;
  }
  async administer(actor:string,input:Parameters<OrganizationStore['administer']>[1]){
    await this.tx(async db=>{
      await db.query("SELECT pg_advisory_xact_lock(hashtext('aforo:global-administration'))");
      const admin=await db.query(`SELECT 1 FROM identity_global_administrators a JOIN identity_users u ON u.id=a.user_id
        WHERE a.user_id=$1 AND u.verified_at IS NOT NULL AND u.administrative_suspended_at IS NULL`,[actor]);
      if(!admin.rowCount)throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
      const {target,organization,action}=input;
      if(action==='revokeAdmin'||action==='suspendAccount'){
        const last=await db.query(`SELECT 1 FROM identity_global_administrators target
          WHERE target.user_id=$1 AND NOT EXISTS (SELECT 1 FROM identity_global_administrators a
            JOIN identity_users u ON u.id=a.user_id WHERE a.user_id<>$1
              AND u.administrative_suspended_at IS NULL AND u.verified_at IS NOT NULL)`,[target]);
        if(last.rowCount)throw new BusinessError(409,'LAST_ADMIN','Debe quedar un administrador global activo.');
      }
      if(action==='removeOwner'||action==='suspendAccount'){
        const last=await db.query(`SELECT 1 FROM identity_organization_owners target
          WHERE target.user_id=$1 AND ($2::uuid IS NULL OR target.organization_id=$2)
          AND NOT EXISTS (SELECT 1 FROM identity_organization_owners o
            JOIN identity_users u ON u.id=o.user_id JOIN identity_memberships m USING (organization_id,user_id)
            WHERE o.organization_id=target.organization_id AND o.user_id<>$1 AND u.verified_at IS NOT NULL
              AND u.administrative_suspended_at IS NULL AND m.suspended_at IS NULL AND m.revoked_at IS NULL)`,
          [target,action==='removeOwner'?organization:null]);
        if(last.rowCount)throw new BusinessError(409,'LAST_OWNER','Debe quedar un propietario activo.');
      }
      const actions:Record<typeof action,{sql:string;params:unknown[]}>={
        createOrganization:{sql:`WITH org AS (
          INSERT INTO identity_organizations(id,name) SELECT gen_random_uuid(),$2 FROM identity_users
            WHERE id=$1 AND verified_at IS NOT NULL AND administrative_suspended_at IS NULL RETURNING id
        ), membership AS (
          INSERT INTO identity_memberships(organization_id,user_id,role) SELECT id,$1,'ORGANIZER' FROM org
            RETURNING organization_id,user_id
        )
        INSERT INTO identity_organization_owners(organization_id,user_id) SELECT organization_id,user_id FROM membership RETURNING organization_id`,
        params:[target,input.name]},
        renameOrganization:{sql:'UPDATE identity_organizations SET name=$2 WHERE id=$1',params:[target,input.name]},
        suspendOrganization:{sql:'UPDATE identity_organizations SET administrative_suspended_at=statement_timestamp() WHERE id=$1',params:[target]},
        resumeOrganization:{sql:'UPDATE identity_organizations SET administrative_suspended_at=NULL WHERE id=$1',params:[target]},
        suspendAccount:{sql:'UPDATE identity_users SET administrative_suspended_at=statement_timestamp() WHERE id=$1',params:[target]},
        resumeAccount:{sql:'UPDATE identity_users SET administrative_suspended_at=NULL WHERE id=$1',params:[target]},
        grantAdmin:{sql:`INSERT INTO identity_global_administrators(user_id) SELECT id FROM identity_users
          WHERE id=$1 AND verified_at IS NOT NULL AND administrative_suspended_at IS NULL ON CONFLICT DO NOTHING`,params:[target]},
        revokeAdmin:{sql:'DELETE FROM identity_global_administrators WHERE user_id=$1',params:[target]},
        addOwner:{sql:`INSERT INTO identity_organization_owners(organization_id,user_id)
          SELECT m.organization_id,m.user_id FROM identity_memberships m JOIN identity_users u ON u.id=m.user_id
          WHERE m.organization_id=$1 AND m.user_id=$2 AND m.role='ORGANIZER' AND m.suspended_at IS NULL AND m.revoked_at IS NULL
          AND u.verified_at IS NOT NULL AND u.administrative_suspended_at IS NULL ON CONFLICT DO NOTHING`,params:[organization,target]},
        removeOwner:{sql:'DELETE FROM identity_organization_owners WHERE organization_id=$1 AND user_id=$2',params:[organization,target]},
        revokeSessions:{sql:'SELECT id FROM identity_users WHERE id=$1',params:[target]},
      };
      const operation=actions[action];
      const result=await db.query(operation.sql,operation.params);
      if(!result.rowCount)throw new BusinessError(404,'ADMIN_TARGET_UNAVAILABLE','El destino de la operación no está disponible.');
      if(action==='suspendAccount'||action==='revokeAdmin'||action==='revokeSessions')
        await db.query('DELETE FROM identity_sessions WHERE user_id=$1',[target]);
      await db.query('INSERT INTO identity_global_audit(actor_id,action,target_id) VALUES ($1,$2,$3)',
        [actor,organization?action+':'+organization:action,result.rows[0]?.organization_id??target]);
    });
  }
  async createManagedAccount(input:Parameters<NonNullable<OrganizationStore['createManagedAccount']>>[0]){
    await this.tx(async db=>{
      await db.query("SELECT pg_advisory_xact_lock(hashtext('aforo:global-administration'))");
      const admin=await db.query(`SELECT 1 FROM identity_global_administrators a JOIN identity_users u ON u.id=a.user_id
        WHERE a.user_id=$1 AND u.verified_at IS NOT NULL AND u.administrative_suspended_at IS NULL`,[input.actor]);
      if(!admin.rowCount)throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
      const org=await db.query('SELECT id FROM identity_organizations WHERE id=$1 AND administrative_suspended_at IS NULL',[input.organizationId]);
      if(!org.rowCount)throw new BusinessError(404,'ORGANIZATION_NOT_FOUND','La organización seleccionada no está disponible.');
      const inserted=await db.query(`INSERT INTO identity_users(
          id,email,display_name,password_hash,verified_at,administratively_activated_at,must_change_password,temporary_password_expires_at,
          first_name,last_name,document_type,document_number,phone,job_title,avatar
        ) VALUES ($1,$2,$3,$4,NULL,CASE WHEN $5::boolean THEN statement_timestamp() ELSE NULL END,true,$6,$7,$8,$9,$10,$11,$12,$13)
        ON CONFLICT (email) DO NOTHING RETURNING id`,
        [
          input.id,input.email,input.name,input.passwordHash,input.activateAdministratively,input.expiresAt,
          input.firstName??null,input.lastName??null,input.documentType??null,input.documentNumber??null,
          input.phone??null,input.jobTitle??null,input.avatar??null,
        ]);
      if(!inserted.rowCount)throw new BusinessError(409,'EMAIL_IN_USE','Ya existe una cuenta registrada con ese correo.');
      await db.query('INSERT INTO identity_memberships(organization_id,user_id,role) VALUES ($1,$2,$3)',
        [input.organizationId,input.id,input.role]);
      await db.query('INSERT INTO identity_global_audit(actor_id,action,target_id) VALUES ($1,$2,$3)',
        [input.actor,`createManagedAccount:${input.role}:${input.organizationId}`,input.id]);
    });
  }
  async resetTemporaryPassword(actor:string,target:string,passwordHash:string,expiresAt:Date){
    return this.tx(async db=>{
      await db.query("SELECT pg_advisory_xact_lock(hashtext('aforo:global-administration'))");
      const admin=await db.query(`SELECT 1 FROM identity_global_administrators a JOIN identity_users u ON u.id=a.user_id
        WHERE a.user_id=$1 AND u.verified_at IS NOT NULL AND u.administrative_suspended_at IS NULL`,[actor]);
      if(!admin.rowCount)throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
      const isTargetAdmin=await db.query('SELECT 1 FROM identity_global_administrators WHERE user_id=$1',[target]);
      if(isTargetAdmin.rowCount)throw new BusinessError(409,'PROTECTED_ADMIN','No se puede emitir contraseña temporal a un Administrador Plus.');
      const {rows:[updated]}=await db.query(`UPDATE identity_users
        SET password_hash=$2,must_change_password=true,temporary_password_expires_at=$3
        WHERE id=$1 AND administrative_suspended_at IS NULL RETURNING email,display_name`,
        [target,passwordHash,expiresAt]);
      if(!updated)throw new BusinessError(404,'ADMIN_TARGET_UNAVAILABLE','La cuenta no está disponible.');
      await db.query('DELETE FROM identity_sessions WHERE user_id=$1',[target]);
      await db.query('INSERT INTO identity_global_audit(actor_id,action,target_id) VALUES ($1,$2,$3)',
        [actor,'resetTemporaryPassword',target]);
      return {email:String(updated.email),name:String(updated.display_name)};
    });
  }
  async updateManagedAccount(actor:string,target:string,input:Parameters<NonNullable<OrganizationStore['updateManagedAccount']>>[2]){
    await this.tx(async db=>{
      await db.query("SELECT pg_advisory_xact_lock(hashtext('aforo:global-administration'))");
      const admin=await db.query(`SELECT 1 FROM identity_global_administrators a JOIN identity_users u ON u.id=a.user_id
        WHERE a.user_id=$1 AND u.verified_at IS NOT NULL AND u.administrative_suspended_at IS NULL AND u.deleted_at IS NULL`,[actor]);
      if(!admin.rowCount)throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
      const current=await db.query(
        'SELECT email,first_name,last_name,document_type,document_number,phone,job_title,avatar FROM identity_users WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',
        [target],
      );
      if(!current.rowCount)throw new BusinessError(404,'ADMIN_TARGET_UNAVAILABLE','La cuenta no está disponible.');
      const row=current.rows[0];
      const nextFirst=input.firstName===undefined ? row.first_name : input.firstName;
      const nextLast=input.lastName===undefined ? row.last_name : input.lastName;
      const nextDocType=input.documentType===undefined ? row.document_type : input.documentType;
      const nextDocNum=input.documentNumber===undefined ? (input.documentType===null ? null : row.document_number) : input.documentNumber;
      const nextPhone=input.phone===undefined ? row.phone : input.phone;
      const nextJob=input.jobTitle===undefined ? row.job_title : input.jobTitle;
      const nextAvatar=input.avatar===undefined ? row.avatar : input.avatar;
      const emailChanged=Boolean(input.email && input.email!==row.email);
      if(emailChanged){
        const clash=await db.query('SELECT 1 FROM identity_users WHERE email=$1 AND id<>$2',[input.email,target]);
        if(clash.rowCount)throw new BusinessError(409,'EMAIL_IN_USE','Ese correo ya pertenece a otra cuenta.');
        await db.query(
          `UPDATE identity_users
           SET display_name=$2,email=$3,verified_at=NULL,
               first_name=$4,last_name=$5,document_type=$6,document_number=$7,phone=$8,job_title=$9,avatar=$10
           WHERE id=$1`,
          [target,input.name,input.email,nextFirst,nextLast,nextDocType,nextDocNum,nextPhone,nextJob,nextAvatar],
        );
      }else{
        await db.query(
          `UPDATE identity_users
           SET display_name=$2,
               first_name=$3,last_name=$4,document_type=$5,document_number=$6,phone=$7,job_title=$8,avatar=$9
           WHERE id=$1`,
          [target,input.name,nextFirst,nextLast,nextDocType,nextDocNum,nextPhone,nextJob,nextAvatar],
        );
      }
      await db.query('INSERT INTO identity_global_audit(actor_id,action,target_id) VALUES ($1,$2,$3)',[actor,'updateManagedAccount',target]);
    });
  }
  async deleteManagedAccount(actor:string,target:string){
    return this.tx(async db=>{
      await db.query("SELECT pg_advisory_xact_lock(hashtext('aforo:global-administration'))");
      const admin=await db.query(`SELECT 1 FROM identity_global_administrators a JOIN identity_users u ON u.id=a.user_id
        WHERE a.user_id=$1 AND u.verified_at IS NOT NULL AND u.administrative_suspended_at IS NULL AND u.deleted_at IS NULL`,[actor]);
      if(!admin.rowCount)throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
      if(actor===target)throw new BusinessError(409,'CANNOT_DELETE_SELF','No puedes eliminar tu propia cuenta administrativa.');
      const lastAdmin=await db.query(`SELECT 1 FROM identity_global_administrators target
        WHERE target.user_id=$1 AND NOT EXISTS (SELECT 1 FROM identity_global_administrators a
          JOIN identity_users u ON u.id=a.user_id WHERE a.user_id<>$1
            AND u.administrative_suspended_at IS NULL AND u.deleted_at IS NULL AND u.verified_at IS NOT NULL)`,[target]);
      if(lastAdmin.rowCount)throw new BusinessError(409,'LAST_ADMIN','Debe quedar al menos un Administrador Plus activo.');
      const lastOwner=await db.query(`SELECT 1 FROM identity_organization_owners target
        WHERE target.user_id=$1 AND NOT EXISTS (SELECT 1 FROM identity_organization_owners o
          JOIN identity_users u ON u.id=o.user_id JOIN identity_memberships m USING (organization_id,user_id)
          WHERE o.organization_id=target.organization_id AND o.user_id<>$1 AND u.verified_at IS NOT NULL
            AND u.administrative_suspended_at IS NULL AND u.deleted_at IS NULL AND m.suspended_at IS NULL AND m.revoked_at IS NULL)`,[target]);
      if(lastOwner.rowCount)throw new BusinessError(409,'LAST_OWNER','Debe quedar al menos un propietario activo en cada organización.');
      const updated=await db.query(`UPDATE identity_users
        SET deleted_at=statement_timestamp(),administrative_suspended_at=COALESCE(administrative_suspended_at,statement_timestamp()),
            must_change_password=false,temporary_password_expires_at=NULL,password_hash='!deleted',
            first_name=NULL,last_name=NULL,job_title=NULL,document_type=NULL,document_number=NULL,phone=NULL,avatar=NULL
        WHERE id=$1 AND deleted_at IS NULL RETURNING id`,[target]);
      if(!updated.rowCount)throw new BusinessError(404,'ADMIN_TARGET_UNAVAILABLE','La cuenta no está disponible.');
      await db.query('DELETE FROM identity_sessions WHERE user_id=$1',[target]);
      await db.query('DELETE FROM identity_challenges WHERE user_id=$1',[target]);
      await db.query('DELETE FROM identity_global_administrators WHERE user_id=$1',[target]);
      await db.query('DELETE FROM identity_organization_owners WHERE user_id=$1',[target]);
      await db.query('UPDATE identity_memberships SET suspended_at=COALESCE(suspended_at,statement_timestamp()),revoked_at=COALESCE(revoked_at,statement_timestamp()) WHERE user_id=$1',[target]);
      await db.query('UPDATE access_gate_assignments SET revoked_at=statement_timestamp(),revoked_by=$2 WHERE user_id=$1 AND revoked_at IS NULL',[target,actor]);
      await db.query('INSERT INTO identity_global_audit(actor_id,action,target_id) VALUES ($1,$2,$3)',[actor,'deleteManagedAccount',target]);
      return {mode:'logical_delete' as const};
    });
  }
  async organizationImpact(actor:string,organization:string){
    const admin=await this.sql.query(`SELECT 1 FROM identity_global_administrators a JOIN identity_users u ON u.id=a.user_id
      WHERE a.user_id=$1 AND u.verified_at IS NOT NULL AND u.administrative_suspended_at IS NULL AND u.deleted_at IS NULL`,[actor]);
    if(!admin.rowCount)throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
    const {rows:[row]}=await this.sql.query(`SELECT
      (SELECT count(*)::int FROM catalog_studio_events WHERE organization_id=$1) AS events,
      (SELECT count(*)::int FROM identity_memberships WHERE organization_id=$1 AND revoked_at IS NULL) AS members,
      (SELECT count(*)::int FROM identity_organization_invitations WHERE organization_id=$1) AS invitations,
      (SELECT count(*)::int FROM access_gate_assignments WHERE organization_id=$1) AS assignments,
      (SELECT count(*)::int FROM tickets t JOIN catalog_studio_events e ON e.published_event_id=t.event_id WHERE e.organization_id=$1) AS tickets`,[organization]);
    const impact={
      events:Number(row.events),members:Number(row.members),invitations:Number(row.invitations),
      assignments:Number(row.assignments),tickets:Number(row.tickets),
    };
    return {...impact,canDelete:impact.events===0 && impact.invitations===0 && impact.assignments===0 && impact.tickets===0};
  }
  async deleteOrganization(actor:string,organization:string){
    await this.tx(async db=>{
      await db.query("SELECT pg_advisory_xact_lock(hashtext('aforo:global-administration'))");
      const admin=await db.query(`SELECT 1 FROM identity_global_administrators a JOIN identity_users u ON u.id=a.user_id
        WHERE a.user_id=$1 AND u.verified_at IS NOT NULL AND u.administrative_suspended_at IS NULL AND u.deleted_at IS NULL`,[actor]);
      if(!admin.rowCount)throw new BusinessError(403,'GLOBAL_ADMIN_REQUIRED','Se requiere Administrador Plus.');
      const {rows:[deps]}=await db.query(`SELECT
        (SELECT count(*)::int FROM catalog_studio_events WHERE organization_id=$1) AS events,
        (SELECT count(*)::int FROM catalog_venues WHERE organization_id=$1) AS venues,
        (SELECT count(*)::int FROM identity_organization_invitations WHERE organization_id=$1) AS invitations,
        (SELECT count(*)::int FROM access_gate_assignments WHERE organization_id=$1) AS assignments,
        (SELECT count(*)::int FROM tickets t JOIN catalog_studio_events e ON e.published_event_id=t.event_id WHERE e.organization_id=$1) AS tickets`,[organization]);
      if(Number(deps.events)>0 || Number(deps.venues)>0 || Number(deps.invitations)>0 || Number(deps.assignments)>0 || Number(deps.tickets)>0)
        throw new BusinessError(409,'ORGANIZATION_HAS_DEPENDENCIES','La organización tiene eventos, recintos o historial asociado. Usa suspender en su lugar.');
      await db.query('DELETE FROM identity_organization_owners WHERE organization_id=$1',[organization]);
      await db.query('DELETE FROM identity_memberships WHERE organization_id=$1',[organization]);
      const deleted=await db.query('DELETE FROM identity_organizations WHERE id=$1',[organization]);
      if(!deleted.rowCount)throw new BusinessError(404,'ORGANIZATION_NOT_FOUND','Organización no encontrada.');
      await db.query('INSERT INTO identity_global_audit(actor_id,action,target_id) VALUES ($1,$2,$3)',[actor,'deleteOrganization',organization]);
    });
  }
  async globalOverview(actor:string){
    const {rows:[row]}=await this.sql.query(`SELECT
      (SELECT count(*)::int FROM identity_organizations) AS organizations,
      (SELECT count(*)::int FROM identity_organizations WHERE administrative_suspended_at IS NOT NULL) AS "suspendedOrganizations",
      (SELECT count(DISTINCT user_id)::int FROM identity_memberships WHERE role='ORGANIZER' AND suspended_at IS NULL AND revoked_at IS NULL) AS organizers,
      (SELECT count(DISTINCT user_id)::int FROM identity_memberships WHERE role='GATE_OPERATOR' AND suspended_at IS NULL AND revoked_at IS NULL) AS operators,
      (SELECT count(*)::int FROM identity_organization_invitations WHERE accepted_at IS NULL AND cancelled_at IS NULL AND expires_at>statement_timestamp()) AS invitations,
      (SELECT json_agg(item ORDER BY item.name,item.id) FROM
        (SELECT o.id,o.name,o.administrative_suspended_at IS NOT NULL AS suspended,
          ARRAY(SELECT p.user_id FROM identity_organization_owners p WHERE p.organization_id=o.id ORDER BY p.user_id) AS owners
          FROM identity_organizations o ORDER BY o.name,o.id LIMIT 100) item) AS directory,
      (SELECT json_agg(item) FROM (SELECT u.id,u.display_name AS name,u.email,
        u.first_name AS "firstName",u.last_name AS "lastName",
        u.phone,u.job_title AS "jobTitle",u.avatar,
        u.document_type AS "documentType",
        CASE WHEN u.document_number IS NULL THEN NULL
             WHEN length(u.document_number) <= 4 THEN '****'
             ELSE repeat('*', LEAST(8, length(u.document_number) - 4)) || right(u.document_number, 4)
        END AS "documentNumberMasked",
        u.document_number IS NOT NULL AS "hasDocument",
        u.administrative_suspended_at IS NOT NULL AS suspended,
        u.verified_at IS NOT NULL AS verified,
        u.administratively_activated_at IS NOT NULL AS "administrativelyActivated",
        u.must_change_password AS "mustChangePassword",
        EXISTS (SELECT 1 FROM identity_global_administrators a WHERE a.user_id=u.id) AS admin,
        ARRAY(SELECT DISTINCT m.role FROM identity_memberships m WHERE m.user_id=u.id AND m.revoked_at IS NULL AND m.suspended_at IS NULL) AS roles,
        COALESCE((SELECT json_agg(json_build_object('id',o.id,'name',o.name,'role',m.role) ORDER BY o.name)
          FROM identity_memberships m JOIN identity_organizations o ON o.id=m.organization_id
          WHERE m.user_id=u.id AND m.revoked_at IS NULL AND m.suspended_at IS NULL),'[]'::json) AS organizations,
        COALESCE((SELECT json_agg(json_build_object('id',g.id,'organizationId',g.organization_id,'eventId',g.studio_event_id,
          'eventName',e.details->>'name','gate',g.gate,'sectorId',g.sector_id) ORDER BY g.gate,g.id)
          FROM access_gate_assignments g JOIN catalog_studio_events e ON e.id=g.studio_event_id
          WHERE g.user_id=u.id AND g.revoked_at IS NULL),'[]'::json) AS assignments
        FROM identity_users u WHERE u.deleted_at IS NULL ORDER BY u.display_name,u.id LIMIT 100) item) AS accounts,
      (SELECT json_agg(item) FROM (SELECT id,actor_id AS actor,action,target_id AS target,occurred_at AS at
        FROM identity_global_audit ORDER BY id DESC LIMIT 30) item) AS audit
      WHERE EXISTS (SELECT 1 FROM identity_global_administrators a JOIN identity_users u ON u.id=a.user_id
        WHERE a.user_id=$1 AND u.administrative_suspended_at IS NULL AND u.verified_at IS NOT NULL)`,[actor]);
    return row;
  }
  async invite(input:Parameters<OrganizationStore['invite']>[0]) {
    const result=await this.sql.query(`INSERT INTO identity_organization_invitations(id,organization_id,created_by,email,name,role,digest,expires_at)
      SELECT $1,o.id,u.id,$4,$5,$6,$7,statement_timestamp()+interval '24 hours'
      FROM identity_organizations o CROSS JOIN identity_users u
      WHERE o.id=$2 AND u.id=$3 AND o.administrative_suspended_at IS NULL
        AND u.verified_at IS NOT NULL AND u.administrative_suspended_at IS NULL AND (
        ($8::boolean AND EXISTS (SELECT 1 FROM identity_global_administrators a WHERE a.user_id=u.id))
        OR (NOT $8::boolean AND EXISTS (SELECT 1 FROM identity_memberships m WHERE m.organization_id=o.id
          AND m.user_id=u.id AND m.role='ORGANIZER' AND m.suspended_at IS NULL AND m.revoked_at IS NULL)))`,
      [input.id,input.organization,input.actor,input.email,input.name,input.role,input.digest,input.global]);
    if(!result.rowCount)throw new BusinessError(403,'INVITATION_FORBIDDEN','No puedes emitir una invitación para esta organización.');
  }
  async invitations(organization:string) {
    const {rows}=await this.sql.query(`SELECT id,email,name,role,expires_at AS "expiresAt",
      CASE WHEN accepted_at IS NOT NULL THEN 'accepted' WHEN cancelled_at IS NOT NULL THEN 'cancelled'
        WHEN expires_at<=statement_timestamp() THEN 'expired' ELSE 'pending' END AS status
      FROM identity_organization_invitations WHERE organization_id=$1 ORDER BY expires_at DESC LIMIT 100`,[organization]);
    return rows;
  }
  async cancelInvitation(organization:string,id:string,actor:string) {
    const result=await this.sql.query(`UPDATE identity_organization_invitations SET cancelled_at=statement_timestamp(),cancelled_by=$3
      WHERE organization_id=$1 AND id=$2 AND accepted_at IS NULL AND cancelled_at IS NULL AND expires_at>statement_timestamp()`,
      [organization,id,actor]);
    return result.rowCount===1;
  }
  async renewInvitation(organization:string,id:string,actor:string,replacement:string,digest:string) {
    const result=await this.sql.query(`WITH previous AS (
      UPDATE identity_organization_invitations SET cancelled_at=statement_timestamp(),cancelled_by=$3
      WHERE organization_id=$1 AND id=$2 AND accepted_at IS NULL AND cancelled_at IS NULL
      RETURNING email,name,role
    )
    INSERT INTO identity_organization_invitations(id,organization_id,created_by,email,name,role,digest,expires_at)
    SELECT $4,$1,$3,email,name,role,$5,statement_timestamp()+interval '24 hours' FROM previous RETURNING email`,
    [organization,id,actor,replacement,digest]);
    return result.rows[0]?.email as string|undefined;
  }
  async acceptInvitation(digest:string,account:string,email:string) {
    return this.tx(async db=>{
      await db.query("SELECT pg_advisory_xact_lock(hashtext('aforo:global-administration'))");
      const {rows:[invite]}=await db.query(`SELECT i.id,i.organization_id,i.role FROM identity_organization_invitations i
        JOIN identity_organizations o ON o.id=i.organization_id
        JOIN identity_users u ON u.id=i.created_by
        JOIN identity_users recipient ON recipient.id=$3 AND recipient.email=i.email
        WHERE i.digest=$1 AND i.email=$2 AND i.accepted_at IS NULL AND i.cancelled_at IS NULL
          AND i.expires_at>statement_timestamp() AND (EXISTS (
            SELECT 1 FROM identity_memberships m WHERE m.organization_id=i.organization_id AND m.user_id=i.created_by
              AND m.role='ORGANIZER' AND m.suspended_at IS NULL AND m.revoked_at IS NULL)
            OR EXISTS (SELECT 1 FROM identity_global_administrators a WHERE a.user_id=i.created_by))
          AND o.administrative_suspended_at IS NULL AND u.administrative_suspended_at IS NULL
          AND recipient.verified_at IS NOT NULL AND recipient.administrative_suspended_at IS NULL
        FOR UPDATE OF i FOR SHARE OF o,u,recipient`,[digest,email,account]);
      if(!invite)return false;
      const membership=await db.query(`INSERT INTO identity_memberships (organization_id,user_id,role) VALUES ($1,$2,$3)
        ON CONFLICT (organization_id,user_id) DO NOTHING`,[invite.organization_id,account,invite.role]);
      if(membership.rowCount!==1)return false;
      await db.query('UPDATE identity_organization_invitations SET accepted_at=statement_timestamp(),accepted_by=$2 WHERE id=$1',
        [invite.id,account]);
      return true;
    });
  }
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
      await db.query('INSERT INTO identity_organization_owners(organization_id,user_id) VALUES ($1,$2)',[id,owner]);
    });
  }
  async list(user: string): Promise<Membership[]> {
    const { rows } = await this.sql.query(`SELECT o.id,o.name,m.role FROM identity_memberships m
      JOIN identity_organizations o ON o.id=m.organization_id WHERE m.user_id=$1 AND m.suspended_at IS NULL AND m.revoked_at IS NULL
      AND o.administrative_suspended_at IS NULL ORDER BY o.name,o.id`, [user]);
    return rows.map(row => ({ id: String(row.id), name: String(row.name), role: row.role as OrganizationRole }));
  }
  async role(organization: string, user: string) {
    const { rows: [row] } = await this.sql.query(`SELECT m.role FROM identity_memberships m
      JOIN identity_organizations o ON o.id=m.organization_id JOIN identity_users u ON u.id=m.user_id
      WHERE m.organization_id=$1 AND m.user_id=$2 AND m.suspended_at IS NULL AND m.revoked_at IS NULL
        AND o.administrative_suspended_at IS NULL AND u.administrative_suspended_at IS NULL`, [organization,user]);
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
