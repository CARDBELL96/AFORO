import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  KeyRound,
  LayoutDashboard,
  Mail,
  Menu,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  ScanLine,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api } from '../core';
import AccountMenu, { initialsFor } from '../components/AccountMenu';
import {
  describeAuditEntry,
  filterAccountsBySegment,
  operatorOperationalStatus,
  paginate,
  verificationStatusLabel,
  type AccountSegment,
  type AdminAccount,
  type AdminAuditEntry,
  type AdminOrganization,
} from './admin-helpers';
import './admin-plus.css';

export type GlobalOverview = {
  organizations: number;
  organizers: number;
  operators: number;
  invitations: number;
  suspendedOrganizations: number;
  directory: AdminOrganization[] | null;
  accounts: AdminAccount[] | null;
  events: {
    published: number;
    recent: {
      id?: string;
      organizationId: string;
      title: string;
      published: boolean;
      publishedEventId?: string;
      lifecycleStatus?: string;
      sectors?: { id: string; name: string }[];
    }[];
  };
  audit: AdminAuditEntry[] | null;
};

type CredentialReceipt = {
  id: string;
  name: string;
  email: string;
  role?: string;
  temporaryPassword: string;
  temporaryPasswordExpiresAt: string;
  administrativelyActivated?: boolean;
};

type AdminSection =
  | 'overview'
  | 'organizations'
  | 'studioAccounts'
  | 'accessAccounts'
  | 'buyers'
  | 'invitations'
  | 'audit'
  | 'settings';

type OrgImpact = { events: number; members: number; invitations: number; assignments: number; tickets: number; canDelete: boolean };

type ModalState =
  | null
  | { kind: 'createAccount'; defaultRole: 'ORGANIZER' | 'GATE_OPERATOR' }
  | { kind: 'editAccount'; account: AdminAccount }
  | { kind: 'deleteAccount'; account: AdminAccount }
  | { kind: 'manageAssignments'; account: AdminAccount }
  | { kind: 'createOrg' }
  | { kind: 'renameOrg'; org: AdminOrganization }
  | { kind: 'ownersOrg'; org: AdminOrganization }
  | { kind: 'deleteOrg'; org: AdminOrganization; impact: OrgImpact | null; loading: boolean }
  | { kind: 'invite' }
  | {
      kind: 'confirmAction';
      title: string;
      description: string;
      confirmLabel: string;
      danger?: boolean;
      action:
        | 'suspendOrganization'
        | 'resumeOrganization'
        | 'suspendAccount'
        | 'resumeAccount'
        | 'revokeSessions'
        | 'grantAdmin'
        | 'revokeAdmin'
        | 'resetTemporaryPassword';
      target: string;
    };

const PAGE_SIZE = 8;

const SECTION_META: Record<AdminSection, { title: string; subtitle: string }> = {
  overview: { title: 'Resumen global', subtitle: 'Indicadores verificados y operación centralizada de la plataforma.' },
  organizations: { title: 'Organizaciones', subtitle: 'Directorio de productoras, propietarios y estado operativo.' },
  studioAccounts: { title: 'Cuentas Studio', subtitle: 'Organizadores y administradores globales con acceso a Studio.' },
  accessAccounts: { title: 'Cuentas Access', subtitle: 'Operadores asignados al control de ingreso y escaneo QR.' },
  buyers: { title: 'Compradores', subtitle: 'Cuentas de asistentes registradas en AFORO Web.' },
  invitations: { title: 'Invitaciones', subtitle: 'Emisión de enlaces privados de incorporación a organizaciones activas.' },
  audit: { title: 'Auditoría', subtitle: 'Historial trazable de acciones administrativas autorizadas.' },
  settings: { title: 'Configuración', subtitle: 'Sesión administrativa, perfil y estado real del modo académico.' },
};

export interface AdminOverviewProps {
  data: GlobalOverview;
  name: string;
  email?: string;
  avatar?: string;
  busy: boolean;
  error: string;
  refresh: () => void;
  exit: () => void;
  switchAccount?: () => void;
  profile: () => void;
}

export default function AdminOverview({
  data,
  name,
  email,
  avatar,
  busy,
  error,
  refresh,
  exit,
  switchAccount,
  profile,
}: AdminOverviewProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modal, setModal] = useState<ModalState>(null);

  // Filtros y paginación
  const [orgQuery, setOrgQuery] = useState('');
  const [orgStatus, setOrgStatus] = useState<'all' | 'active' | 'suspended'>('all');
  const [orgPage, setOrgPage] = useState(1);

  const [accQuery, setAccQuery] = useState('');
  const [accStatus, setAccStatus] = useState<'all' | 'active' | 'suspended'>('all');
  const [accVerify, setAccVerify] = useState<'all' | 'verified' | 'admin' | 'unverified'>('all');
  const [accPage, setAccPage] = useState(1);

  const [auditQuery, setAuditQuery] = useState('');
  const [auditCategory, setAuditCategory] = useState<string>('all');
  const [auditPage, setAuditPage] = useState(1);

  // Feedback operativo
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [credentials, setCredentials] = useState<CredentialReceipt | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [invitationLink, setInvitationLink] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [assignOrgId, setAssignOrgId] = useState('');
  const [assignEventId, setAssignEventId] = useState('');

  // Auto-ocultar notificaciones temporales de éxito
  useEffect(() => {
    if (!banner || banner.tone === 'error') return;
    const timer = setTimeout(() => setBanner(null), 5500);
    return () => clearTimeout(timer);
  }, [banner]);

  function closeMenus() {
    document.querySelectorAll<HTMLDetailsElement>('.admin-action-menu[open]').forEach(d => { d.open = false; });
  }

  const directory = data.directory ?? [];
  const accounts = data.accounts ?? [];
  const auditRaw = data.audit ?? [];
  const activeOrganizations = directory.filter(org => !org.suspended);

  const studioAccounts = useMemo(() => filterAccountsBySegment(accounts, 'studio'), [accounts]);
  const accessAccounts = useMemo(() => filterAccountsBySegment(accounts, 'access'), [accounts]);
  const buyerAccounts = useMemo(() => filterAccountsBySegment(accounts, 'buyers'), [accounts]);
  const accountById = useMemo(() => new Map(accounts.map(a => [a.id, a])), [accounts]);
  const eventsCountByOrg = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of data.events.recent) {
      map.set(ev.organizationId, (map.get(ev.organizationId) ?? 0) + 1);
    }
    return map;
  }, [data.events.recent]);

  const readableAudit = useMemo(
    () => auditRaw.map(entry => describeAuditEntry(entry, accounts, directory)),
    [auditRaw, accounts, directory],
  );

  // Cierre de modales y drawer con Escape
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (modal) setModal(null);
        else if (drawerOpen) setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, drawerOpen]);

  function navigate(next: AdminSection) {
    setSection(next);
    setDrawerOpen(false);
    setAccPage(1);
    setOrgPage(1);
    setAuditPage(1);
  }

  async function runCreateAccount(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const form = new FormData(ev.currentTarget);
    setSaving(true);
    setBanner(null);
    setCredentials(null);
    setCopiedCreds(false);
    try {
      const received = await api<CredentialReceipt>('/studio/admin/accounts/create', {
        organizationId: String(form.get('organizationId') ?? ''),
        name: String(form.get('name') ?? ''),
        email: String(form.get('email') ?? ''),
        role: String(form.get('role') ?? 'GATE_OPERATOR'),
        activateAdministratively: form.get('activateAdministratively') === 'on',
      });
      setCredentials(received);
      setModal(null);
      setBanner({
        tone: 'success',
        text: 'Cuenta creada correctamente. Copia las credenciales iniciales ahora; no volverán a mostrarse.',
      });
      refresh();
    } catch (reason) {
      setBanner({ tone: 'error', text: reason instanceof Error ? reason.message : 'No se pudo crear la cuenta.' });
    } finally {
      setSaving(false);
    }
  }

  async function runCreateOrg(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const form = new FormData(ev.currentTarget);
    setSaving(true);
    setBanner(null);
    try {
      await api('/studio/admin/action', {
        action: 'createOrganization',
        target: String(form.get('target') ?? ''),
        name: String(form.get('name') ?? ''),
      });
      setModal(null);
      setBanner({ tone: 'success', text: 'Organización creada y asignada al propietario seleccionado.' });
      refresh();
    } catch (reason) {
      setBanner({ tone: 'error', text: reason instanceof Error ? reason.message : 'No se pudo crear la organización.' });
    } finally {
      setSaving(false);
    }
  }

  async function runRenameOrg(ev: FormEvent<HTMLFormElement>, orgId: string) {
    ev.preventDefault();
    const form = new FormData(ev.currentTarget);
    setSaving(true);
    setBanner(null);
    try {
      await api('/studio/admin/action', {
        action: 'renameOrganization',
        target: orgId,
        name: String(form.get('name') ?? ''),
      });
      setModal(null);
      setBanner({ tone: 'success', text: 'Nombre de la organización actualizado.' });
      refresh();
    } catch (reason) {
      setBanner({ tone: 'error', text: reason instanceof Error ? reason.message : 'No se pudo renombrar la organización.' });
    } finally {
      setSaving(false);
    }
  }

  async function runOwnerMutation(action: 'addOwner' | 'removeOwner', organizationId: string, target: string) {
    setSaving(true);
    setBanner(null);
    try {
      await api('/studio/admin/action', { action, organizationId, target });
      setBanner({
        tone: 'success',
        text: action === 'addOwner' ? 'Propietario añadido a la organización.' : 'Propietario retirado de la organización.',
      });
      refresh();
    } catch (reason) {
      setBanner({ tone: 'error', text: reason instanceof Error ? reason.message : 'No se pudo actualizar los propietarios.' });
    } finally {
      setSaving(false);
    }
  }

  async function runEditAccount(ev: FormEvent<HTMLFormElement>, target: string) {
    ev.preventDefault();
    const form = new FormData(ev.currentTarget);
    setSaving(true);
    setBanner(null);
    try {
      await api('/studio/admin/accounts/update', {
        target,
        name: String(form.get('name') ?? ''),
        email: String(form.get('email') ?? ''),
      });
      setModal(null);
      setBanner({ tone: 'success', text: 'Información de la cuenta actualizada.' });
      refresh();
    } catch (reason) {
      setBanner({ tone: 'error', text: reason instanceof Error ? reason.message : 'No se pudo actualizar la cuenta.' });
    } finally {
      setSaving(false);
    }
  }

  async function runDeleteAccount(target: string) {
    setSaving(true);
    setBanner(null);
    try {
      await api('/studio/admin/accounts/delete', { target });
      setModal(null);
      setBanner({ tone: 'success', text: 'Cuenta dada de baja de forma segura. Sesiones y accesos revocados; historial preservado.' });
      refresh();
    } catch (reason) {
      setBanner({ tone: 'error', text: reason instanceof Error ? reason.message : 'No se pudo eliminar la cuenta.' });
    } finally {
      setSaving(false);
    }
  }

  async function openDeleteOrg(org: AdminOrganization) {
    closeMenus();
    setModal({ kind: 'deleteOrg', org, impact: null, loading: true });
    try {
      const impact = await api<OrgImpact>('/studio/admin/organizations/impact', { organizationId: org.id });
      setModal({ kind: 'deleteOrg', org, impact, loading: false });
    } catch (reason) {
      setModal(null);
      setBanner({ tone: 'error', text: reason instanceof Error ? reason.message : 'No se pudo consultar el impacto.' });
    }
  }

  async function runDeleteOrg(orgId: string) {
    setSaving(true);
    setBanner(null);
    try {
      await api('/studio/admin/organizations/delete', { organizationId: orgId });
      setModal(null);
      setBanner({ tone: 'success', text: 'Organización sin dependencias eliminada.' });
      refresh();
    } catch (reason) {
      setBanner({ tone: 'error', text: reason instanceof Error ? reason.message : 'No se pudo eliminar la organización.' });
    } finally {
      setSaving(false);
    }
  }

  async function runCreateAssignment(ev: FormEvent<HTMLFormElement>, memberId: string) {
    ev.preventDefault();
    const form = new FormData(ev.currentTarget);
    setSaving(true);
    setBanner(null);
    try {
      await api('/studio/admin/assignments/create', {
        organizationId: String(form.get('organizationId') ?? ''),
        memberId,
        eventId: String(form.get('eventId') ?? ''),
        gate: String(form.get('gate') ?? ''),
        sectorId: String(form.get('sectorId') ?? ''),
      });
      (ev.currentTarget as HTMLFormElement).reset();
      setBanner({ tone: 'success', text: 'Asignación creada. El operador ya puede verla en AFORO Access.' });
      refresh();
    } catch (reason) {
      setBanner({ tone: 'error', text: reason instanceof Error ? reason.message : 'No se pudo crear la asignación.' });
    } finally {
      setSaving(false);
    }
  }

  async function runRevokeAssignment(organizationId: string, assignmentId: string) {
    setSaving(true);
    setBanner(null);
    try {
      await api('/studio/admin/assignments/revoke', { organizationId, assignmentId });
      setBanner({ tone: 'success', text: 'Asignación revocada. El operador ya no podrá admitir ingresos en ese puesto.' });
      refresh();
    } catch (reason) {
      setBanner({ tone: 'error', text: reason instanceof Error ? reason.message : 'No se pudo revocar la asignación.' });
    } finally {
      setSaving(false);
    }
  }

  async function runConfirmedAction() {
    if (!modal || modal.kind !== 'confirmAction') return;
    setSaving(true);
    setBanner(null);
    setCredentials(null);
    setCopiedCreds(false);
    try {
      if (modal.action === 'resetTemporaryPassword') {
        const received = await api<CredentialReceipt>('/studio/admin/accounts/reset-password', { target: modal.target });
        setCredentials(received);
        setBanner({
          tone: 'success',
          text: 'Nueva contraseña temporal emitida (vigencia 24 h). Cópiala ahora; no volverá a mostrarse.',
        });
      } else {
        await api('/studio/admin/action', { action: modal.action, target: modal.target });
        setBanner({ tone: 'success', text: 'Operación administrativa aplicada correctamente.' });
      }
      setModal(null);
      refresh();
    } catch (reason) {
      setBanner({ tone: 'error', text: reason instanceof Error ? reason.message : 'No se pudo completar la operación.' });
    } finally {
      setSaving(false);
    }
  }

  async function runInvite(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const form = new FormData(ev.currentTarget);
    setSaving(true);
    setBanner(null);
    setInvitationLink('');
    setCopiedInvite(false);
    try {
      const received = await api<{ token: string; delivery: string }>('/studio/admin/invitations', {
        organizationId: String(form.get('organizationId') ?? ''),
        name: String(form.get('name') ?? ''),
        email: String(form.get('email') ?? ''),
        role: String(form.get('role') ?? 'GATE_OPERATOR'),
      });
      setInvitationLink(`${location.origin}/#invitation=${encodeURIComponent(received.token)}`);
      setModal(null);
      setBanner({
        tone: 'success',
        text: received.delivery === 'accepted_by_provider'
          ? 'Invitación emitida y aceptada por Resend.'
          : 'Invitación emitida. Enlace privado listo para entregar.',
      });
      refresh();
    } catch (reason) {
      setBanner({ tone: 'error', text: reason instanceof Error ? reason.message : 'No se pudo emitir la invitación.' });
    } finally {
      setSaving(false);
    }
  }

  async function copyCredentials() {
    if (!credentials) return;
    const roleText = credentials.role === 'ORGANIZER'
      ? 'Studio · Organizador'
      : credentials.role === 'GATE_OPERATOR'
        ? 'Access · Operador'
        : 'Acceso AFORO';
    const text = `Cuenta AFORO (${roleText})\nNombre: ${credentials.name}\nCorreo: ${credentials.email}\nContraseña temporal (vigencia 24 h): ${credentials.temporaryPassword}\nNota: Al iniciar sesión deberás definir una contraseña personal de al menos 12 caracteres.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
    } catch {
      setCopiedCreds(false);
    }
  }

  async function copyInvitation() {
    if (!invitationLink) return;
    try {
      await navigator.clipboard.writeText(invitationLink);
      setCopiedInvite(true);
    } catch {
      setCopiedInvite(false);
    }
  }

  // Filtrado Organizaciones
  const filteredOrgs = useMemo(() => {
    const q = orgQuery.trim().toLocaleLowerCase();
    return directory.filter(org => {
      if (orgStatus === 'active' && org.suspended) return false;
      if (orgStatus === 'suspended' && !org.suspended) return false;
      if (!q) return true;
      const ownerNames = org.owners.map(id => accountById.get(id)?.name ?? '').join(' ').toLocaleLowerCase();
      return org.name.toLocaleLowerCase().includes(q) || ownerNames.includes(q);
    });
  }, [directory, orgQuery, orgStatus, accountById]);
  const pagedOrgs = paginate(filteredOrgs, orgPage, PAGE_SIZE);

  // Filtrado Cuentas por segmento activo
  const currentSegment: AccountSegment = section === 'studioAccounts' ? 'studio' : section === 'accessAccounts' ? 'access' : 'buyers';
  const segmentAccounts = currentSegment === 'studio' ? studioAccounts : currentSegment === 'access' ? accessAccounts : buyerAccounts;
  const filteredAccounts = useMemo(() => {
    const q = accQuery.trim().toLocaleLowerCase();
    return segmentAccounts.filter(acc => {
      if (accStatus === 'active' && acc.suspended) return false;
      if (accStatus === 'suspended' && !acc.suspended) return false;
      if (accVerify === 'verified' && !acc.verified) return false;
      if (accVerify === 'admin' && !acc.administrativelyActivated) return false;
      if (accVerify === 'unverified' && (acc.verified || acc.administrativelyActivated)) return false;
      if (!q) return true;
      return acc.name.toLocaleLowerCase().includes(q) || acc.email.toLocaleLowerCase().includes(q);
    });
  }, [segmentAccounts, accQuery, accStatus, accVerify]);
  const pagedAccounts = paginate(filteredAccounts, accPage, PAGE_SIZE);

  // Filtrado Auditoría
  const filteredAudit = useMemo(() => {
    const q = auditQuery.trim().toLocaleLowerCase();
    return readableAudit.filter(item => {
      if (auditCategory !== 'all' && item.category !== auditCategory) return false;
      if (!q) return true;
      return (
        item.label.toLocaleLowerCase().includes(q) ||
        item.actorLabel.toLocaleLowerCase().includes(q) ||
        item.targetLabel.toLocaleLowerCase().includes(q)
      );
    });
  }, [readableAudit, auditQuery, auditCategory]);
  const pagedAudit = paginate(filteredAudit, auditPage, PAGE_SIZE);

  const activeOrgCount = Math.max(0, data.organizations - data.suspendedOrganizations);

  const navGroups: { title: string; items: { id: AdminSection; label: string; icon: typeof LayoutDashboard; count?: number }[] }[] = [
    {
      title: 'Consola',
      items: [
        { id: 'overview', label: 'Resumen global', icon: LayoutDashboard },
        { id: 'organizations', label: 'Organizaciones', icon: Building2, count: data.organizations },
      ],
    },
    {
      title: 'Cuentas y accesos',
      items: [
        { id: 'studioAccounts', label: 'Cuentas Studio', icon: UserCheck, count: studioAccounts.length },
        { id: 'accessAccounts', label: 'Cuentas Access', icon: ScanLine, count: accessAccounts.length },
        { id: 'buyers', label: 'Compradores', icon: Users, count: buyerAccounts.length },
        { id: 'invitations', label: 'Invitaciones', icon: Mail, count: data.invitations },
      ],
    },
    {
      title: 'Gobernanza',
      items: [
        { id: 'audit', label: 'Auditoría', icon: Activity, count: readableAudit.length },
        { id: 'settings', label: 'Configuración', icon: Settings },
      ],
    },
  ];

  const renderPagination = (
    pageInfo: { page: number; totalPages: number; total: number },
    setPage: (next: number) => void,
  ) => (
    <div className="admin-pagination">
      <span>
        {pageInfo.total === 0 ? '0 registros' : `Mostrando página ${pageInfo.page} de ${pageInfo.totalPages} (${pageInfo.total} en total)`}
      </span>
      <div className="admin-row-actions">
        <button
          type="button"
          className="admin-btn admin-btn--secondary admin-btn--sm"
          disabled={pageInfo.page <= 1}
          onClick={() => setPage(pageInfo.page - 1)}
        >
          <ChevronLeft size={14} aria-hidden="true" /> Anterior
        </button>
        <button
          type="button"
          className="admin-btn admin-btn--secondary admin-btn--sm"
          disabled={pageInfo.page >= pageInfo.totalPages}
          onClick={() => setPage(pageInfo.page + 1)}
        >
          Siguiente <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  return (
    <div className={`admin-shell${collapsed ? ' is-collapsed' : ''}${drawerOpen ? ' is-drawer-open' : ''}`}>
      <div className="admin-drawer-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" />

      <aside className="admin-sidebar" aria-label="Navegación de Administrador Plus">
        <div className="admin-sidebar-head">
          <div className="admin-brand">
            <span className="admin-brand-mark" aria-hidden="true">
              <ShieldCheck size={18} />
            </span>
            <div className="admin-brand-text">
              <span className="admin-brand-title">
                AFORO <span>STUDIO</span>
              </span>
              <span className="admin-brand-sub">Administrador Plus</span>
            </div>
          </div>
          <button
            type="button"
            className="admin-icon-btn admin-desktop-collapse"
            aria-label={collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
            onClick={() => setCollapsed(prev => !prev)}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
          <button
            type="button"
            className="admin-icon-btn admin-mobile-toggle"
            aria-label="Cerrar menú"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <nav className="admin-nav">
          {navGroups.map(group => (
            <div key={group.title}>
              <div className="admin-nav-group-title">{group.title}</div>
              {group.items.map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="admin-nav-item"
                    aria-current={section === item.id ? 'page' : undefined}
                    title={collapsed ? item.label : undefined}
                    onClick={() => navigate(item.id)}
                  >
                    <Icon size={17} aria-hidden="true" />
                    <span className="admin-nav-label">{item.label}</span>
                    {typeof item.count === 'number' && <span className="admin-nav-count">{item.count}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="admin-sidebar-foot">
          <AccountMenu
            placement="sidebar"
            name={name}
            email={email}
            avatar={avatar}
            roleLabel="Administrador Plus"
            onProfile={profile}
            onSwitchAccount={switchAccount ?? exit}
            onSignOut={exit}
          />
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-icon-btn admin-mobile-toggle"
              aria-label="Abrir navegación"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={18} />
            </button>
            <div className="admin-breadcrumb">
              <span className="admin-breadcrumb-kicker">Administrador Plus · {SECTION_META[section].title}</span>
              <h1>{SECTION_META[section].title}</h1>
            </div>
          </div>

          <div className="admin-topbar-right">
            <span className="admin-role-pill">
              <ShieldCheck size={13} aria-hidden="true" /> Administrador Plus
            </span>
            <button
              type="button"
              className="admin-icon-btn"
              aria-label="Actualizar datos"
              disabled={busy || saving}
              onClick={refresh}
            >
              <RefreshCw size={15} />
            </button>
            <AccountMenu
              placement="topbar"
              name={name}
              email={email}
              avatar={avatar}
              roleLabel="Administrador Plus"
              onProfile={profile}
              onSwitchAccount={switchAccount ?? exit}
              onSignOut={exit}
            />
          </div>
        </header>

        <main className="admin-content">
          {error && (
            <div className="admin-banner is-error" role="alert">
              <span>{error}</span>
            </div>
          )}

          {banner && (
            <div className={`admin-toast${banner.tone === 'error' ? ' is-error' : ''}`} role={banner.tone === 'error' ? 'alert' : 'status'}>
              <span>{banner.text}</span>
              <button type="button" className="admin-icon-btn" aria-label="Cerrar notificación" onClick={() => setBanner(null)}>
                <X size={14} />
              </button>
            </div>
          )}

          {credentials && (
            <section className="admin-credentials-box" role="status" aria-live="polite">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                <h3>
                  <KeyRound size={17} aria-hidden="true" /> Credenciales iniciales generadas (se muestran una única vez)
                </h3>
                <button type="button" className="admin-icon-btn" aria-label="Ocultar credenciales" onClick={() => setCredentials(null)}>
                  <X size={14} />
                </button>
              </div>
              <p style={{ fontSize: '0.86rem' }}>
                <strong>{credentials.name}</strong> · {credentials.email} · Vigencia hasta{' '}
                {new Date(credentials.temporaryPasswordExpiresAt).toLocaleString('es-PE')}
              </p>
              <input
                className="admin-secret-input"
                readOnly
                aria-label="Contraseña temporal generada"
                value={credentials.temporaryPassword}
                onFocus={e => e.target.select()}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                <span style={{ fontSize: '0.78rem', color: 'rgba(244,240,232,0.78)' }}>
                  El usuario deberá cambiar obligatoriamente esta contraseña en su primer inicio de sesión. El correo permanece sin verificar.
                </span>
                <button type="button" className="admin-btn admin-btn--primary admin-btn--sm" onClick={() => void copyCredentials()}>
                  {copiedCreds ? <Check size={14} /> : <Copy size={14} />}
                  {copiedCreds ? 'Credenciales copiadas' : 'Copiar credenciales iniciales'}
                </button>
              </div>
            </section>
          )}

          {invitationLink && (
            <section className="admin-credentials-box" role="status">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                <h3>
                  <Mail size={17} aria-hidden="true" /> Enlace privado de invitación (vigencia 24 h)
                </h3>
                <button type="button" className="admin-icon-btn" aria-label="Cerrar enlace" onClick={() => setInvitationLink('')}>
                  <X size={14} />
                </button>
              </div>
              <input
                className="admin-secret-input"
                readOnly
                aria-label="Enlace privado de invitación"
                value={invitationLink}
                onFocus={e => e.target.select()}
              />
              <div>
                <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => void copyInvitation()}>
                  {copiedInvite ? <Check size={14} /> : <Copy size={14} />}
                  {copiedInvite ? 'Enlace copiado' : 'Copiar enlace privado'}
                </button>
              </div>
            </section>
          )}

          {/* ==================== 1. RESUMEN GLOBAL ==================== */}
          {section === 'overview' && (
            <>
              <section className="admin-kpi-grid" aria-label="Indicadores globales">
                <article className="admin-kpi-card">
                  <div className="admin-kpi-top">
                    <span>Organizaciones activas</span>
                    <span className="admin-kpi-icon"><Building2 size={16} /></span>
                  </div>
                  <strong className="admin-kpi-value">{activeOrgCount}</strong>
                  <span className="admin-kpi-sub">De {data.organizations} registradas</span>
                </article>
                <article className={`admin-kpi-card${data.suspendedOrganizations > 0 ? ' is-warn' : ''}`}>
                  <div className="admin-kpi-top">
                    <span>Organizaciones suspendidas</span>
                    <span className="admin-kpi-icon"><Building2 size={16} /></span>
                  </div>
                  <strong className="admin-kpi-value">{data.suspendedOrganizations}</strong>
                  <span className="admin-kpi-sub">Con operación pausada</span>
                </article>
                <article className="admin-kpi-card">
                  <div className="admin-kpi-top">
                    <span>Organizadores activos</span>
                    <span className="admin-kpi-icon"><UserCheck size={16} /></span>
                  </div>
                  <strong className="admin-kpi-value">{data.organizers}</strong>
                  <span className="admin-kpi-sub">Acceso a AFORO Studio</span>
                </article>
                <article className="admin-kpi-card">
                  <div className="admin-kpi-top">
                    <span>Operadores activos</span>
                    <span className="admin-kpi-icon"><ScanLine size={16} /></span>
                  </div>
                  <strong className="admin-kpi-value">{data.operators}</strong>
                  <span className="admin-kpi-sub">Acceso a AFORO Access</span>
                </article>
                <article className="admin-kpi-card">
                  <div className="admin-kpi-top">
                    <span>Eventos publicados</span>
                    <span className="admin-kpi-icon"><Calendar size={16} /></span>
                  </div>
                  <strong className="admin-kpi-value">{data.events.published}</strong>
                  <span className="admin-kpi-sub">Visibles en cartelera</span>
                </article>
                <article className="admin-kpi-card">
                  <div className="admin-kpi-top">
                    <span>Invitaciones pendientes</span>
                    <span className="admin-kpi-icon"><Mail size={16} /></span>
                  </div>
                  <strong className="admin-kpi-value">{data.invitations}</strong>
                  <span className="admin-kpi-sub">Vigentes sin aceptar</span>
                </article>
              </section>

              <section className="admin-quick-grid" aria-label="Accesos rápidos">
                <button
                  type="button"
                  className="admin-quick-card"
                  onClick={() => setModal({ kind: 'createAccount', defaultRole: 'ORGANIZER' })}
                >
                  <div>
                    <strong>Crear cuenta directa</strong>
                    <span>Alta de organizador u operador con contraseña temporal</span>
                  </div>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
                <button type="button" className="admin-quick-card" onClick={() => setModal({ kind: 'createOrg' })}>
                  <div>
                    <strong>Nueva organización</strong>
                    <span>Registrar productora y asignar propietario verificado</span>
                  </div>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
                <button type="button" className="admin-quick-card" onClick={() => setModal({ kind: 'invite' })}>
                  <div>
                    <strong>Emitir invitación</strong>
                    <span>Generar enlace privado para colaborar en Studio o Access</span>
                  </div>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </section>

              <div className="admin-split">
                <section className="admin-panel">
                  <div className="admin-panel-head">
                    <div>
                      <h2><Activity size={16} aria-hidden="true" /> Actividad administrativa reciente</h2>
                      <p>Últimas operaciones registradas en el libro de auditoría global.</p>
                    </div>
                    <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => navigate('audit')}>
                      Ver auditoría
                    </button>
                  </div>
                  {readableAudit.length ? (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Acción</th>
                            <th>Recurso afectado</th>
                            <th>Fecha</th>
                          </tr>
                        </thead>
                        <tbody>
                          {readableAudit.slice(0, 6).map(item => (
                            <tr key={item.id}>
                              <td>
                                <strong>{item.label}</strong>
                                <span className="admin-user-email">{item.actorLabel}</span>
                              </td>
                              <td>{item.targetLabel}</td>
                              <td style={{ whiteSpace: 'nowrap', color: 'var(--ad-muted)' }}>
                                {new Date(item.at).toLocaleString('es-PE')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="admin-empty">
                      <strong>Sin actividad registrada</strong>
                      <span>Las acciones administrativas aparecerán aquí automáticamente.</span>
                    </div>
                  )}
                </section>

                <section className="admin-panel">
                  <div className="admin-panel-head">
                    <div>
                      <h2><Calendar size={16} aria-hidden="true" /> Eventos recientes</h2>
                      <p>Eventos vinculados a las organizaciones del directorio.</p>
                    </div>
                  </div>
                  {data.events.recent.length ? (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Evento</th>
                            <th>Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.events.recent.slice(0, 6).map((ev, idx) => (
                            <tr key={`${ev.organizationId}-${idx}`}>
                              <td>
                                <strong>{ev.title}</strong>
                                <span className="admin-user-email">
                                  {directory.find(org => org.id === ev.organizationId)?.name ?? 'Organización'}
                                </span>
                              </td>
                              <td>
                                <span className={`admin-badge ${ev.published ? 'admin-badge--active' : 'admin-badge--neutral'}`}>
                                  {ev.published ? 'Publicado' : 'Borrador'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="admin-empty">
                      <strong>Sin eventos recientes</strong>
                      <span>Aún no se han publicado eventos en el directorio.</span>
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          {/* ==================== 2. ORGANIZACIONES ==================== */}
          {section === 'organizations' && (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2><Building2 size={16} aria-hidden="true" /> Directorio de organizaciones</h2>
                  <p>Gestiona estado operativo, renombrado y propietarios autorizados.</p>
                </div>
                <button type="button" className="admin-btn admin-btn--primary" onClick={() => setModal({ kind: 'createOrg' })}>
                  <Plus size={15} /> Crear organización
                </button>
              </div>

              <div className="admin-toolbar">
                <div className="admin-search">
                  <Search size={15} aria-hidden="true" />
                  <input
                    className="admin-input"
                    type="search"
                    placeholder="Buscar por nombre o propietario…"
                    value={orgQuery}
                    onChange={e => { setOrgQuery(e.target.value); setOrgPage(1); }}
                  />
                </div>
                <select
                  className="admin-select"
                  aria-label="Filtrar organizaciones por estado"
                  value={orgStatus}
                  onChange={e => { setOrgStatus(e.target.value as 'all' | 'active' | 'suspended'); setOrgPage(1); }}
                >
                  <option value="all">Todos los estados</option>
                  <option value="active">Activas</option>
                  <option value="suspended">Suspendidas</option>
                </select>
              </div>

              {pagedOrgs.rows.length ? (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Organización</th>
                        <th>Propietarios</th>
                        <th>Eventos</th>
                        <th>Estado</th>
                        <th style={{ textAlign: 'right' }}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedOrgs.rows.map(org => {
                        const owners = org.owners.map(id => accountById.get(id)?.name ?? 'Propietario');
                        return (
                          <tr key={org.id}>
                            <td>
                              <strong>{org.name}</strong>
                            </td>
                            <td>
                              {owners.length ? owners.join(', ') : <span style={{ color: 'var(--ad-muted)' }}>Sin propietario visible</span>}
                            </td>
                            <td>{eventsCountByOrg.get(org.id) ?? 0}</td>
                            <td>
                              <span className={`admin-badge ${org.suspended ? 'admin-badge--suspended' : 'admin-badge--active'}`}>
                                {org.suspended ? 'Suspendida' : 'Activa'}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <details className="admin-action-menu">
                                <summary><MoreHorizontal size={15} aria-hidden="true" /> Acciones</summary>
                                <div className="admin-action-popover">
                                  <button type="button" onClick={() => { closeMenus(); setModal({ kind: 'renameOrg', org }); }}>
                                    <Pencil size={14} /> Renombrar
                                  </button>
                                  <button type="button" onClick={() => { closeMenus(); setModal({ kind: 'ownersOrg', org }); }}>
                                    <Users size={14} /> Gestionar propietarios
                                  </button>
                                  <div className="admin-action-sep" />
                                  <button
                                    type="button"
                                    className={org.suspended ? '' : 'is-danger'}
                                    onClick={() => {
                                      closeMenus();
                                      setModal({
                                        kind: 'confirmAction',
                                        title: org.suspended ? 'Reactivar organización' : 'Suspender organización',
                                        description: org.suspended
                                          ? `Se restablecerá la operación de "${org.name}" en AFORO Studio y Access.`
                                          : `Se pausará temporalmente el acceso operativo de "${org.name}". Los datos históricos se conservan.`,
                                        confirmLabel: org.suspended ? 'Reactivar' : 'Suspender',
                                        danger: !org.suspended,
                                        action: org.suspended ? 'resumeOrganization' : 'suspendOrganization',
                                        target: org.id,
                                      });
                                    }}
                                  >
                                    <Building2 size={14} /> {org.suspended ? 'Reactivar organización' : 'Suspender organización'}
                                  </button>
                                  <button type="button" className="is-danger" onClick={() => void openDeleteOrg(org)}>
                                    <Trash2 size={14} /> Eliminar organización…
                                  </button>
                                </div>
                              </details>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="admin-empty">
                  <strong>No hay organizaciones que coincidan</strong>
                  <span>Prueba ajustando los criterios de búsqueda o el filtro de estado.</span>
                </div>
              )}

              {renderPagination(pagedOrgs, setOrgPage)}
            </section>
          )}

          {/* ==================== 3, 4, 5. CUENTAS (STUDIO / ACCESS / COMPRADORES) ==================== */}
          {(section === 'studioAccounts' || section === 'accessAccounts' || section === 'buyers') && (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>
                    {section === 'studioAccounts' ? <UserCheck size={16} /> : section === 'accessAccounts' ? <ScanLine size={16} /> : <Users size={16} />}
                    {SECTION_META[section].title}
                  </h2>
                  <p>{SECTION_META[section].subtitle}</p>
                </div>
                {section !== 'buyers' && (
                  <button
                    type="button"
                    className="admin-btn admin-btn--primary"
                    onClick={() =>
                      setModal({
                        kind: 'createAccount',
                        defaultRole: section === 'studioAccounts' ? 'ORGANIZER' : 'GATE_OPERATOR',
                      })
                    }
                  >
                    <UserPlus size={15} /> {section === 'studioAccounts' ? 'Crear organizador' : 'Crear operador'}
                  </button>
                )}
              </div>

              <div className="admin-toolbar">
                <div className="admin-search">
                  <Search size={15} aria-hidden="true" />
                  <input
                    className="admin-input"
                    type="search"
                    placeholder="Buscar por nombre o correo electrónico…"
                    value={accQuery}
                    onChange={e => { setAccQuery(e.target.value); setAccPage(1); }}
                  />
                </div>
                <select
                  className="admin-select"
                  aria-label="Filtrar por estado de cuenta"
                  value={accStatus}
                  onChange={e => { setAccStatus(e.target.value as 'all' | 'active' | 'suspended'); setAccPage(1); }}
                >
                  <option value="all">Todos los estados</option>
                  <option value="active">Activas</option>
                  <option value="suspended">Suspendidas</option>
                </select>
                <select
                  className="admin-select"
                  aria-label="Filtrar por verificación de correo"
                  value={accVerify}
                  onChange={e => { setAccVerify(e.target.value as 'all' | 'verified' | 'admin' | 'unverified'); setAccPage(1); }}
                >
                  <option value="all">Toda verificación</option>
                  <option value="verified">Correo verificado</option>
                  <option value="admin">Activada adm. (sin verificar)</option>
                  <option value="unverified">Sin verificar</option>
                </select>
              </div>

              {pagedAccounts.rows.length ? (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Usuario</th>
                        {section !== 'buyers' && <th>Organización</th>}
                        {section === 'accessAccounts' ? <th>Asignaciones</th> : <th>Rol</th>}
                        <th>Estado operativo</th>
                        <th>Verificación</th>
                        <th style={{ textAlign: 'right' }}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedAccounts.rows.map(acc => {
                        const ver = verificationStatusLabel(acc);
                        const opStatus = operatorOperationalStatus(acc);
                        const orgNames = (acc.organizations ?? []).map(o => o.name);
                        const assignList = acc.assignments ?? [];
                        const uniqueEvents = new Set(assignList.map(a => a.eventId)).size;
                        return (
                          <tr key={acc.id}>
                            <td>
                              <div className="admin-user-cell">
                                <span className="admin-avatar" aria-hidden="true">{initialsFor(acc.name, acc.email)}</span>
                                <div>
                                  <span className="admin-user-name">{acc.name}</span>
                                  <span className="admin-user-email">{acc.email}</span>
                                </div>
                              </div>
                            </td>
                            {section !== 'buyers' && (
                              <td>
                                {orgNames.length ? orgNames.join(', ') : <span style={{ color: 'var(--ad-muted)' }}>Sin organización</span>}
                              </td>
                            )}
                            {section === 'accessAccounts' ? (
                              <td>
                                <strong>{uniqueEvents} {uniqueEvents === 1 ? 'evento' : 'eventos'}</strong>
                                <span className="admin-user-email">{assignList.length} {assignList.length === 1 ? 'puerta asignada' : 'puertas asignadas'}</span>
                              </td>
                            ) : (
                              <td>
                                <div className="admin-badges">
                                  {acc.admin && <span className="admin-badge admin-badge--active">Administrador Plus</span>}
                                  {acc.roles.includes('ORGANIZER') && <span className="admin-badge admin-badge--neutral">Organizador</span>}
                                  {acc.roles.includes('GATE_OPERATOR') && <span className="admin-badge admin-badge--neutral">Operador Access</span>}
                                  {!acc.admin && !acc.roles.length && <span className="admin-badge admin-badge--neutral">Comprador Web</span>}
                                </div>
                              </td>
                            )}
                            <td>
                              <div className="admin-badges">
                                {section === 'accessAccounts' ? (
                                  <span className={`admin-badge admin-badge--${opStatus.tone}`}>{opStatus.text}</span>
                                ) : (
                                  <span className={`admin-badge ${acc.suspended ? 'admin-badge--suspended' : 'admin-badge--active'}`}>
                                    {acc.suspended ? 'Suspendida' : 'Activa'}
                                  </span>
                                )}
                                {acc.mustChangePassword && <span className="admin-badge admin-badge--warn">Cambio clave pendiente</span>}
                              </div>
                            </td>
                            <td>
                              <span className={`admin-badge admin-badge--${ver.tone}`}>{ver.text}</span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <details className="admin-action-menu">
                                <summary><MoreHorizontal size={15} aria-hidden="true" /> Acciones</summary>
                                <div className="admin-action-popover">
                                  <button type="button" onClick={() => { closeMenus(); setModal({ kind: 'editAccount', account: acc }); }}>
                                    <Pencil size={14} /> Editar información
                                  </button>
                                  {section === 'accessAccounts' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        closeMenus();
                                        const firstOrg = (acc.organizations ?? []).find(o => o.role === 'GATE_OPERATOR')?.id ?? '';
                                        setAssignOrgId(firstOrg);
                                        setAssignEventId('');
                                        setModal({ kind: 'manageAssignments', account: acc });
                                      }}
                                    >
                                      <ScanLine size={14} /> Asignaciones (eventos y puertas)
                                    </button>
                                  )}
                                  {!acc.admin && !acc.suspended && section !== 'buyers' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        closeMenus();
                                        setModal({
                                          kind: 'confirmAction',
                                          title: 'Generar contraseña provisional',
                                          description: `Se generará una contraseña provisional segura (vigencia 24 h) para ${acc.name} (${acc.email}), invalidando la contraseña anterior, revocando sesiones activas y exigiendo cambio obligatorio al iniciar sesión.`,
                                          confirmLabel: 'Generar contraseña provisional',
                                          action: 'resetTemporaryPassword',
                                          target: acc.id,
                                        });
                                      }}
                                    >
                                      <KeyRound size={14} /> Generar contraseña provisional
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      closeMenus();
                                      setModal({
                                        kind: 'confirmAction',
                                        title: 'Revocar sesiones activas',
                                        description: `Se cerrarán todas las sesiones activas de ${acc.name} (${acc.email}).`,
                                        confirmLabel: 'Revocar sesiones',
                                        action: 'revokeSessions',
                                        target: acc.id,
                                      });
                                    }}
                                  >
                                    <RefreshCw size={14} /> Revocar sesiones
                                  </button>
                                  {section === 'studioAccounts' && acc.verified && !acc.suspended && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        closeMenus();
                                        setModal({
                                          kind: 'confirmAction',
                                          title: acc.admin ? 'Retirar Administrador Plus' : 'Conceder Administrador Plus',
                                          description: acc.admin
                                            ? `Se retirarán los privilegios globales de ${acc.name}. El sistema impide dejar la plataforma sin un administrador global activo.`
                                            : `Se otorgarán privilegios de Administrador Plus a ${acc.name} (${acc.email}).`,
                                          confirmLabel: acc.admin ? 'Retirar privilegio' : 'Conceder privilegio',
                                          danger: acc.admin,
                                          action: acc.admin ? 'revokeAdmin' : 'grantAdmin',
                                          target: acc.id,
                                        });
                                      }}
                                    >
                                      <ShieldCheck size={14} /> {acc.admin ? 'Retirar Admin Plus' : 'Conceder Admin Plus'}
                                    </button>
                                  )}
                                  <div className="admin-action-sep" />
                                  <button
                                    type="button"
                                    className={acc.suspended ? '' : 'is-danger'}
                                    onClick={() => {
                                      closeMenus();
                                      setModal({
                                        kind: 'confirmAction',
                                        title: acc.suspended ? 'Reactivar cuenta' : 'Suspender cuenta',
                                        description: acc.suspended
                                          ? `Se habilitará nuevamente el acceso de ${acc.name} (${acc.email}).`
                                          : `Se suspenderá el acceso de ${acc.name} (${acc.email}) y se cerrarán sus sesiones activas.`,
                                        confirmLabel: acc.suspended ? 'Reactivar' : 'Suspender',
                                        danger: !acc.suspended,
                                        action: acc.suspended ? 'resumeAccount' : 'suspendAccount',
                                        target: acc.id,
                                      });
                                    }}
                                  >
                                    <UserCheck size={14} /> {acc.suspended ? 'Reactivar cuenta' : 'Suspender cuenta'}
                                  </button>
                                  {!acc.admin && (
                                    <button type="button" className="is-danger" onClick={() => { closeMenus(); setModal({ kind: 'deleteAccount', account: acc }); }}>
                                      <Trash2 size={14} /> Eliminar cuenta…
                                    </button>
                                  )}
                                </div>
                              </details>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="admin-empty">
                  <strong>No hay cuentas en esta vista</strong>
                  <span>Ajusta los filtros o crea una cuenta nueva cuando corresponda.</span>
                </div>
              )}

              {renderPagination(pagedAccounts, setAccPage)}
            </section>
          )}

          {/* ==================== 6. INVITACIONES ==================== */}
          {section === 'invitations' && (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2><Mail size={16} aria-hidden="true" /> Invitaciones a organizaciones</h2>
                  <p>Emite enlaces privados con vigencia de 24 horas para cuentas con correo verificado.</p>
                </div>
                <button type="button" className="admin-btn admin-btn--primary" onClick={() => setModal({ kind: 'invite' })}>
                  <Plus size={15} /> Emitir invitación
                </button>
              </div>
              <div className="admin-settings-list">
                <div className="admin-settings-row">
                  <div>
                    <strong>Invitaciones pendientes vigentes</strong>
                    <span>Conteo global reportado por API Core para todas las organizaciones activas.</span>
                  </div>
                  <span className="admin-badge admin-badge--active">{data.invitations} pendientes</span>
                </div>
                <div className="admin-settings-row">
                  <div>
                    <strong>Entrega en modo académico actual</strong>
                    <span>Mientras Resend opere con dominio de pruebas, puedes copiar el enlace privado generado y entregarlo directamente al colaborador.</span>
                  </div>
                  <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => setModal({ kind: 'invite' })}>
                    Generar enlace
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* ==================== 7. AUDITORÍA ==================== */}
          {section === 'audit' && (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2><Activity size={16} aria-hidden="true" /> Registro de auditoría global</h2>
                  <p>Eventos administrativos traducidos a lenguaje comprensible con actor y recurso afectado.</p>
                </div>
              </div>

              <div className="admin-toolbar">
                <div className="admin-search">
                  <Search size={15} aria-hidden="true" />
                  <input
                    className="admin-input"
                    type="search"
                    placeholder="Buscar por acción, actor o recurso…"
                    value={auditQuery}
                    onChange={e => { setAuditQuery(e.target.value); setAuditPage(1); }}
                  />
                </div>
                <select
                  className="admin-select"
                  aria-label="Filtrar auditoría por categoría"
                  value={auditCategory}
                  onChange={e => { setAuditCategory(e.target.value); setAuditPage(1); }}
                >
                  <option value="all">Todas las categorías</option>
                  <option value="Organización">Organización</option>
                  <option value="Cuentas">Cuentas</option>
                  <option value="Seguridad">Seguridad</option>
                  <option value="Permisos">Permisos</option>
                </select>
              </div>

              {pagedAudit.rows.length ? (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Categoría</th>
                        <th>Acción realizada</th>
                        <th>Actor autorizado</th>
                        <th>Recurso afectado</th>
                        <th>Fecha y hora</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedAudit.rows.map(item => (
                        <tr key={item.id}>
                          <td><span className="admin-badge admin-badge--neutral">{item.category}</span></td>
                          <td><strong>{item.label}</strong></td>
                          <td>{item.actorLabel}</td>
                          <td>{item.targetLabel}</td>
                          <td style={{ whiteSpace: 'nowrap', color: 'var(--ad-muted)' }}>
                            {new Date(item.at).toLocaleString('es-PE')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="admin-empty">
                  <strong>No hay registros que coincidan</strong>
                  <span>Prueba limpiando el buscador o cambiando la categoría.</span>
                </div>
              )}

              {renderPagination(pagedAudit, setAuditPage)}
            </section>
          )}

          {/* ==================== 8. CONFIGURACIÓN ==================== */}
          {section === 'settings' && (
            <div className="admin-split">
              <section className="admin-panel">
                <div className="admin-panel-head">
                  <div>
                    <h2><ShieldCheck size={16} aria-hidden="true" /> Sesión de Administrador Plus</h2>
                    <p>Estás operando con privilegios globales sobre organizaciones y cuentas.</p>
                  </div>
                </div>
                <div className="admin-settings-list">
                  <div className="admin-settings-row">
                    <div>
                      <strong>Operador autenticado</strong>
                      <span>{name}{email ? ` · ${email}` : ''}</span>
                    </div>
                    <span className="admin-badge admin-badge--active">Administrador Plus</span>
                  </div>
                  <div className="admin-settings-row">
                    <div>
                      <strong>Perfil y contraseña</strong>
                      <span>Actualiza tu nombre, teléfono, fotografía o contraseña personal.</span>
                    </div>
                    <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={profile}>
                      Abrir mi perfil
                    </button>
                  </div>
                  <div className="admin-settings-row">
                    <div>
                      <strong>Gestión de sesión</strong>
                      <span>Cambia a otra cuenta autorizada o cierra la sesión actual.</span>
                    </div>
                    <div className="admin-row-actions">
                      <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={switchAccount ?? exit}>
                        Cambiar cuenta
                      </button>
                      <button type="button" className="admin-btn admin-btn--danger admin-btn--sm" onClick={exit}>
                        Cerrar sesión
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <section className="admin-panel">
                <div className="admin-panel-head">
                  <div>
                    <h2><Settings size={16} aria-hidden="true" /> Entorno académico y límites</h2>
                    <p>Transparencia operativa de la configuración vigente.</p>
                  </div>
                </div>
                <div className="admin-settings-list">
                  <div className="admin-settings-row">
                    <div>
                      <strong>Correo electrónico (Resend)</strong>
                      <span>Opera en modalidad de pruebas; las cuentas creadas desde Administrador Plus se activan administrativamente sin marcar el correo como verificado.</span>
                    </div>
                    <span className="admin-badge admin-badge--warn">Modo académico</span>
                  </div>
                  <div className="admin-settings-row">
                    <div>
                      <strong>Protección de cuentas privilegiadas</strong>
                      <span>Los compradores sin verificar no pueden acceder a Studio, Access ni Administrador Plus, y las contraseñas temporales caducan a las 24 h con cambio obligatorio.</span>
                    </div>
                    <span className="admin-badge admin-badge--active">Activo</span>
                  </div>
                  <div className="admin-settings-row">
                    <div>
                      <strong>Protección del último Administrador Plus</strong>
                      <span>El backend impide suspender o revocar al último administrador global activo o al último propietario de una organización.</span>
                    </div>
                    <span className="admin-badge admin-badge--active">Enforced</span>
                  </div>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* ==================== MODALES ACCESIBLES ==================== */}
      {modal && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={() => !saving && setModal(null)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            {modal.kind === 'createAccount' && (
              <>
                <div className="admin-modal-head">
                  <h2>Crear cuenta directa (modo académico)</h2>
                  <button type="button" className="admin-icon-btn" aria-label="Cerrar" onClick={() => setModal(null)}><X size={15} /></button>
                </div>
                <form className="admin-modal-body" onSubmit={runCreateAccount}>
                  <div className="admin-form-grid">
                    <div className="admin-field admin-field--full">
                      <label htmlFor="ad-acc-name">Nombres y apellidos</label>
                      <input id="ad-acc-name" className="admin-input" name="name" maxLength={100} required placeholder="Ej. Lucía Mendoza" />
                    </div>
                    <div className="admin-field admin-field--full">
                      <label htmlFor="ad-acc-email">Correo electrónico</label>
                      <input id="ad-acc-email" className="admin-input" name="email" type="email" maxLength={120} required placeholder="colaborador@aforo.pe" />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="ad-acc-role">Rol operativo</label>
                      <select id="ad-acc-role" className="admin-select" name="role" defaultValue={modal.defaultRole}>
                        <option value="ORGANIZER">Organizador · AFORO Studio</option>
                        <option value="GATE_OPERATOR">Operador · AFORO Access</option>
                      </select>
                    </div>
                    <div className="admin-field">
                      <label htmlFor="ad-acc-org">Organización</label>
                      <select id="ad-acc-org" className="admin-select" name="organizationId" required defaultValue="">
                        <option value="">Selecciona una organización</option>
                        {activeOrganizations.map(org => (
                          <option key={org.id} value={org.id}>{org.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <label className="admin-checkbox">
                    <input type="checkbox" name="activateAdministratively" defaultChecked />
                    <span>Activar administrativamente en modo académico (el correo permanece sin verificar y se exigirá cambio de contraseña al primer inicio de sesión).</span>
                  </label>
                  <div className="admin-modal-foot">
                    <button type="button" className="admin-btn admin-btn--secondary" disabled={saving} onClick={() => setModal(null)}>Cancelar</button>
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
                      {saving ? 'Creando…' : 'Crear y generar contraseña temporal'}
                    </button>
                  </div>
                </form>
              </>
            )}

            {modal.kind === 'createOrg' && (
              <>
                <div className="admin-modal-head">
                  <h2>Nueva organización</h2>
                  <button type="button" className="admin-icon-btn" aria-label="Cerrar" onClick={() => setModal(null)}><X size={15} /></button>
                </div>
                <form className="admin-modal-body" onSubmit={runCreateOrg}>
                  <div className="admin-field">
                    <label htmlFor="ad-org-name">Nombre de la organización</label>
                    <input id="ad-org-name" className="admin-input" name="name" maxLength={120} required placeholder="Ej. Escena Ayacucho Producciones" />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="ad-org-owner">Propietario inicial (cuenta verificada)</label>
                    <select id="ad-org-owner" className="admin-select" name="target" required defaultValue="">
                      <option value="">Selecciona una cuenta verificada</option>
                      {accounts.filter(a => a.verified && !a.suspended).map(acc => (
                        <option key={acc.id} value={acc.id}>{acc.name} · {acc.email}</option>
                      ))}
                    </select>
                  </div>
                  <div className="admin-modal-foot">
                    <button type="button" className="admin-btn admin-btn--secondary" disabled={saving} onClick={() => setModal(null)}>Cancelar</button>
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
                      {saving ? 'Creando…' : 'Crear organización'}
                    </button>
                  </div>
                </form>
              </>
            )}

            {modal.kind === 'renameOrg' && (
              <>
                <div className="admin-modal-head">
                  <h2>Renombrar organización</h2>
                  <button type="button" className="admin-icon-btn" aria-label="Cerrar" onClick={() => setModal(null)}><X size={15} /></button>
                </div>
                <form className="admin-modal-body" onSubmit={ev => void runRenameOrg(ev, modal.org.id)}>
                  <div className="admin-field">
                    <label htmlFor="ad-rename-org">Nuevo nombre</label>
                    <input id="ad-rename-org" className="admin-input" name="name" maxLength={120} required defaultValue={modal.org.name} />
                  </div>
                  <div className="admin-modal-foot">
                    <button type="button" className="admin-btn admin-btn--secondary" disabled={saving} onClick={() => setModal(null)}>Cancelar</button>
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
                      {saving ? 'Guardando…' : 'Guardar nombre'}
                    </button>
                  </div>
                </form>
              </>
            )}

            {modal.kind === 'ownersOrg' && (
              <>
                <div className="admin-modal-head">
                  <h2>Propietarios · {modal.org.name}</h2>
                  <button type="button" className="admin-icon-btn" aria-label="Cerrar" onClick={() => setModal(null)}><X size={15} /></button>
                </div>
                <div className="admin-modal-body">
                  <div className="admin-settings-list" style={{ padding: 0 }}>
                    {modal.org.owners.map(ownerId => {
                      const owner = accountById.get(ownerId);
                      return (
                        <div className="admin-settings-row" key={ownerId}>
                          <div>
                            <strong>{owner?.name ?? 'Propietario'}</strong>
                            <span>{owner?.email ?? ''}</span>
                          </div>
                          <button
                            type="button"
                            className="admin-btn admin-btn--danger admin-btn--sm"
                            disabled={saving || modal.org.owners.length <= 1}
                            onClick={() => void runOwnerMutation('removeOwner', modal.org.id, ownerId)}
                          >
                            Retirar
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <form
                    onSubmit={ev => {
                      ev.preventDefault();
                      const target = String(new FormData(ev.currentTarget).get('target') ?? '');
                      if (target) void runOwnerMutation('addOwner', modal.org.id, target);
                    }}
                    style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-end' }}
                  >
                    <div className="admin-field" style={{ flex: 1 }}>
                      <label htmlFor="ad-add-owner">Añadir organizador verificado como propietario</label>
                      <select id="ad-add-owner" className="admin-select" name="target" required defaultValue="">
                        <option value="">Selecciona organizador</option>
                        {studioAccounts
                          .filter(a => a.verified && !a.suspended && !modal.org.owners.includes(a.id))
                          .map(acc => (
                            <option key={acc.id} value={acc.id}>{acc.name} · {acc.email}</option>
                          ))}
                      </select>
                    </div>
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>Añadir</button>
                  </form>
                  <div className="admin-modal-foot">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setModal(null)}>Cerrar</button>
                  </div>
                </div>
              </>
            )}

            {modal.kind === 'invite' && (
              <>
                <div className="admin-modal-head">
                  <h2>Emitir invitación a una organización</h2>
                  <button type="button" className="admin-icon-btn" aria-label="Cerrar" onClick={() => setModal(null)}><X size={15} /></button>
                </div>
                <form className="admin-modal-body" onSubmit={runInvite}>
                  <div className="admin-form-grid">
                    <div className="admin-field admin-field--full">
                      <label htmlFor="ad-inv-org">Organización activa</label>
                      <select id="ad-inv-org" className="admin-select" name="organizationId" required defaultValue="">
                        <option value="">Selecciona una organización</option>
                        {activeOrganizations.map(org => (
                          <option key={org.id} value={org.id}>{org.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="admin-field">
                      <label htmlFor="ad-inv-name">Nombre</label>
                      <input id="ad-inv-name" className="admin-input" name="name" maxLength={100} required />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="ad-inv-role">Rol</label>
                      <select id="ad-inv-role" className="admin-select" name="role" defaultValue="GATE_OPERATOR">
                        <option value="GATE_OPERATOR">Operador de Access</option>
                        <option value="ORGANIZER">Organizador de Studio</option>
                      </select>
                    </div>
                    <div className="admin-field admin-field--full">
                      <label htmlFor="ad-inv-email">Correo electrónico</label>
                      <input id="ad-inv-email" className="admin-input" name="email" type="email" maxLength={120} required />
                    </div>
                  </div>
                  <div className="admin-modal-foot">
                    <button type="button" className="admin-btn admin-btn--secondary" disabled={saving} onClick={() => setModal(null)}>Cancelar</button>
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
                      {saving ? 'Emitiendo…' : 'Emitir invitación'}
                    </button>
                  </div>
                </form>
              </>
            )}

            {modal.kind === 'editAccount' && (
              <>
                <div className="admin-modal-head">
                  <h2>Editar información de cuenta</h2>
                  <button type="button" className="admin-icon-btn" aria-label="Cerrar" onClick={() => setModal(null)}><X size={15} /></button>
                </div>
                <form className="admin-modal-body" onSubmit={ev => void runEditAccount(ev, modal.account.id)}>
                  <div className="admin-field">
                    <label htmlFor="ad-edit-name">Nombres y apellidos</label>
                    <input id="ad-edit-name" className="admin-input" name="name" maxLength={100} required defaultValue={modal.account.name} />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="ad-edit-email">Correo electrónico</label>
                    <input id="ad-edit-email" className="admin-input" name="email" type="email" maxLength={120} required defaultValue={modal.account.email} />
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--ad-muted)' }}>
                    Si modificas el correo electrónico, su estado de verificación se reiniciará automáticamente para no marcar correos no demostrados como verificados.
                  </p>
                  <div className="admin-modal-foot">
                    <button type="button" className="admin-btn admin-btn--secondary" disabled={saving} onClick={() => setModal(null)}>Cancelar</button>
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
                      {saving ? 'Guardando…' : 'Guardar cambios'}
                    </button>
                  </div>
                </form>
              </>
            )}

            {modal.kind === 'deleteAccount' && (
              <>
                <div className="admin-modal-head">
                  <h2>Eliminar cuenta de forma segura</h2>
                  <button type="button" className="admin-icon-btn" aria-label="Cerrar" onClick={() => setModal(null)}><X size={15} /></button>
                </div>
                <div className="admin-modal-body">
                  <p style={{ fontSize: '0.88rem', lineHeight: 1.5 }}>
                    Se aplicará baja segura a <strong>{modal.account.name}</strong> ({modal.account.email}): se revocarán sus sesiones, credenciales provisionales, membresías y asignaciones de puerta, impidiendo nuevos inicios de sesión.
                  </p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--ad-muted)' }}>
                    Los registros históricos de compras, entradas, admisiones y auditoría se conservan íntegros sin cascadas destructivas.
                  </p>
                  <div className="admin-modal-foot">
                    <button type="button" className="admin-btn admin-btn--secondary" disabled={saving} onClick={() => setModal(null)}>Cancelar</button>
                    <button type="button" className="admin-btn admin-btn--danger" disabled={saving} onClick={() => void runDeleteAccount(modal.account.id)}>
                      {saving ? 'Procesando…' : 'Confirmar baja de cuenta'}
                    </button>
                  </div>
                </div>
              </>
            )}

            {modal.kind === 'deleteOrg' && (
              <>
                <div className="admin-modal-head">
                  <h2>Eliminar organización · {modal.org.name}</h2>
                  <button type="button" className="admin-icon-btn" aria-label="Cerrar" onClick={() => setModal(null)}><X size={15} /></button>
                </div>
                <div className="admin-modal-body">
                  {modal.loading || !modal.impact ? (
                    <p style={{ fontSize: '0.88rem' }}>Analizando dependencias históricas en PostgreSQL…</p>
                  ) : (
                    <>
                      <div className="admin-settings-list" style={{ padding: 0 }}>
                        <div className="admin-settings-row"><strong>Eventos asociados</strong><span>{modal.impact.events}</span></div>
                        <div className="admin-settings-row"><strong>Miembros activos</strong><span>{modal.impact.members}</span></div>
                        <div className="admin-settings-row"><strong>Invitaciones registradas</strong><span>{modal.impact.invitations}</span></div>
                        <div className="admin-settings-row"><strong>Asignaciones de operadores</strong><span>{modal.impact.assignments}</span></div>
                        <div className="admin-settings-row"><strong>Entradas emitidas</strong><span>{modal.impact.tickets}</span></div>
                      </div>
                      {modal.impact.canDelete ? (
                        <p style={{ fontSize: '0.84rem', color: 'var(--ad-lime)' }}>
                          Esta organización no tiene eventos, invitaciones, asignaciones ni entradas históricas. Puede eliminarse de forma definitiva.
                        </p>
                      ) : (
                        <p style={{ fontSize: '0.84rem', color: '#ff9c8a' }}>
                          Eliminación definitiva bloqueada: existen dependencias históricas que deben conservarse. Usa <strong>Suspender organización</strong> para pausar su operación sin perder trazabilidad.
                        </p>
                      )}
                      <div className="admin-modal-foot">
                        <button type="button" className="admin-btn admin-btn--secondary" disabled={saving} onClick={() => setModal(null)}>Cerrar</button>
                        {modal.impact.canDelete ? (
                          <button type="button" className="admin-btn admin-btn--danger" disabled={saving} onClick={() => void runDeleteOrg(modal.org.id)}>
                            {saving ? 'Eliminando…' : 'Eliminar definitivamente'}
                          </button>
                        ) : !modal.org.suspended ? (
                          <button
                            type="button"
                            className="admin-btn admin-btn--danger"
                            disabled={saving}
                            onClick={() =>
                              setModal({
                                kind: 'confirmAction',
                                title: 'Suspender organización',
                                description: `Se pausará la operación de "${modal.org.name}" conservando todo su historial.`,
                                confirmLabel: 'Suspender',
                                danger: true,
                                action: 'suspendOrganization',
                                target: modal.org.id,
                              })
                            }
                          >
                            Suspender en su lugar
                          </button>
                        ) : null}
                      </div>
                    </>
                  )}
                </div>
              </>
            )}

            {modal.kind === 'manageAssignments' && (() => {
              const liveAcc = accounts.find(a => a.id === modal.account.id) ?? modal.account;
              const opOrgs = (liveAcc.organizations ?? []).filter(o => o.role === 'GATE_OPERATOR');
              const orgEvents = data.events.recent.filter(
                ev => ev.organizationId === assignOrgId && ev.published && ev.lifecycleStatus !== 'archived' && ev.lifecycleStatus !== 'cancelled' && ev.id,
              );
              const selectedEv = orgEvents.find(ev => ev.id === assignEventId);
              const currentAssignments = liveAcc.assignments ?? [];
              return (
                <>
                  <div className="admin-modal-head">
                    <h2>Asignaciones · {liveAcc.name}</h2>
                    <button type="button" className="admin-icon-btn" aria-label="Cerrar" onClick={() => setModal(null)}><X size={15} /></button>
                  </div>
                  <div className="admin-modal-body">
                    <div>
                      <strong style={{ fontSize: '0.84rem', display: 'block', marginBottom: '0.5rem' }}>
                        Asignaciones activas ({currentAssignments.length})
                      </strong>
                      {currentAssignments.length ? (
                        <div className="admin-settings-list" style={{ padding: 0 }}>
                          {currentAssignments.map(a => (
                            <div className="admin-settings-row" key={a.id}>
                              <div>
                                <strong>{a.eventName ?? 'Evento'}</strong>
                                <span>Puerta: {a.gate} · Sector: {a.sectorId}</span>
                              </div>
                              <button
                                type="button"
                                className="admin-btn admin-btn--danger admin-btn--sm"
                                disabled={saving}
                                onClick={() => void runRevokeAssignment(a.organizationId, a.id)}
                              >
                                Revocar
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p style={{ fontSize: '0.82rem', color: 'var(--ad-muted)' }}>
                          Este operador aún no tiene eventos ni puertas asignadas.
                        </p>
                      )}
                    </div>

                    <form className="admin-form-grid" onSubmit={ev => void runCreateAssignment(ev, liveAcc.id)} style={{ borderTop: '1px solid var(--ad-border)', paddingTop: '0.9rem' }}>
                      <div className="admin-field admin-field--full">
                        <label htmlFor="ad-asg-org">Organización del operador</label>
                        <select
                          id="ad-asg-org"
                          className="admin-select"
                          name="organizationId"
                          required
                          value={assignOrgId}
                          onChange={e => { setAssignOrgId(e.target.value); setAssignEventId(''); }}
                        >
                          <option value="">Selecciona organización</option>
                          {opOrgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                        </select>
                      </div>
                      <div className="admin-field admin-field--full">
                        <label htmlFor="ad-asg-ev">Evento publicado</label>
                        <select
                          id="ad-asg-ev"
                          className="admin-select"
                          name="eventId"
                          required
                          value={assignEventId}
                          onChange={e => setAssignEventId(e.target.value)}
                        >
                          <option value="">Selecciona evento</option>
                          {orgEvents.map(ev => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                        </select>
                      </div>
                      <div className="admin-field">
                        <label htmlFor="ad-asg-sec">Sector autorizado</label>
                        <select id="ad-asg-sec" className="admin-select" name="sectorId" required defaultValue="">
                          <option value="">Selecciona sector</option>
                          {(selectedEv?.sectors ?? []).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                      </div>
                      <div className="admin-field">
                        <label htmlFor="ad-asg-gate">Nombre de puerta</label>
                        <input id="ad-asg-gate" className="admin-input" name="gate" required maxLength={120} placeholder="Ej. Puerta Norte" />
                      </div>
                      <div className="admin-field admin-field--full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: '0.6rem' }}>
                        <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setModal(null)}>Cerrar</button>
                        <button type="submit" className="admin-btn admin-btn--primary" disabled={saving || !assignOrgId || !assignEventId}>
                          {saving ? 'Asignando…' : 'Asignar puesto'}
                        </button>
                      </div>
                    </form>
                  </div>
                </>
              );
            })()}

            {modal.kind === 'confirmAction' && (
              <>
                <div className="admin-modal-head">
                  <h2>{modal.title}</h2>
                  <button type="button" className="admin-icon-btn" aria-label="Cerrar" onClick={() => setModal(null)}><X size={15} /></button>
                </div>
                <div className="admin-modal-body">
                  <p style={{ fontSize: '0.88rem', lineHeight: 1.5, color: 'rgba(244,240,232,0.88)' }}>{modal.description}</p>
                  <div className="admin-modal-foot">
                    <button type="button" className="admin-btn admin-btn--secondary" disabled={saving} onClick={() => setModal(null)}>Cancelar</button>
                    <button
                      type="button"
                      className={`admin-btn ${modal.danger ? 'admin-btn--danger' : 'admin-btn--primary'}`}
                      disabled={saving}
                      onClick={() => void runConfirmedAction()}
                    >
                      {saving ? 'Aplicando…' : modal.confirmLabel}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
