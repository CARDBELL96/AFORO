import { Suspense, lazy, useEffect, useMemo, useRef, useState, type FormEvent, type SyntheticEvent } from 'react';
import {
  Activity, ArrowDownAZ, ArrowUpAZ, CircleAlert,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  Check,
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
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api, CoreRequestError } from '../core';
import AccountMenu, { initialsFor } from '../components/AccountMenu';
import { StudioProgressBar } from '../components/StudioProgressBar';
import { AforoBrandLockup } from '../components/AforoBrand';
import { AdminDetail } from '../components/AdminDetail';
import { AdminFilterBar } from '../components/admin/AdminFilterBar';
import { AdminStatusBadge, type AdminBadgeTone } from '../components/admin/AdminStatusBadge';
import { AdminEmptyState, AdminPagination, AdminTableRegion } from '../components/admin/AdminTable';
import type { AdminMetricKey } from '../components/admin/AdminMetricDrawer';
import {
  buildAuditCsv,
  computeAdminHealthIndicators,
  describeAuditEntry,
  filterAccountsBySegment,
  formatCompactDate,
  formatFullDate,
  operatorOperationalStatus,
  paginate,
  verificationStatusLabel,
  type AccountSegment,
  type AdminAccount,
  type AdminAssignment,
  type AdminAuditEntry,
  type AdminIntegrationsStatus,
  type AdminOrganization,
  type ReadableAudit,
} from './admin-helpers';
import './admin-plus.css';

const loadMetricDrawer = () => import('../components/admin/AdminMetricDrawer');
const loadAuditSection = () => import('../components/admin/AdminAuditSection');
const loadSettingsSection = () => import('../components/admin/AdminSettingsSection');

const AdminMetricDrawer = lazy(loadMetricDrawer);
const AdminAuditSection = lazy(loadAuditSection);
const AdminSettingsSection = lazy(loadSettingsSection);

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
  integrations?: AdminIntegrationsStatus;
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
  | 'events'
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
  | { kind: 'accountDetail'; account: AdminAccount }
  | { kind: 'orgDetail'; org: AdminOrganization }
  | { kind: 'auditDetail'; entry: AdminAuditEntry }
  | { kind: 'createOrg' }
  | { kind: 'renameOrg'; org: AdminOrganization }
  | { kind: 'ownersOrg'; org: AdminOrganization }
  | { kind: 'deleteOrg'; org: AdminOrganization; impact: OrgImpact | null; loading: boolean }
  | { kind: 'invite'; account?: AdminAccount }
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

function placeActionMenu(event: SyntheticEvent<HTMLDetailsElement>) {
  const details = event.currentTarget;
  const button = details.querySelector('summary');
  const menu = details.querySelector<HTMLElement>('.admin-action-popover');
  if (!button || !menu) return;
  if (!details.open) {
    if (menu.matches(':popover-open')) menu.hidePopover();
    return;
  }
  if (menu.matches(':popover-open')) return;
  const anchor = button.getBoundingClientRect();
  menu.showPopover();
  const bounds = menu.getBoundingClientRect();
  const edge = 8;
  menu.style.left = `${Math.max(edge, Math.min(anchor.right - bounds.width, window.innerWidth - bounds.width - edge))}px`;
  menu.style.top = `${Math.max(edge, Math.min(anchor.bottom + 4, window.innerHeight - bounds.height - edge))}px`;
}

function synchronizeActionMenu(event: SyntheticEvent<HTMLDivElement>) {
  const menu = event.currentTarget;
  if (!menu.matches(':popover-open')) {
    const details = menu.closest('details');
    if (details) details.open = false;
  }
}

const SECTION_META: Record<AdminSection, { title: string; subtitle: string }> = {
  overview: { title: 'Resumen global', subtitle: 'Indicadores verificados y operación centralizada de la plataforma.' },
  organizations: { title: 'Organizaciones', subtitle: 'Directorio de productoras, propietarios y estado operativo.' },
  events: { title: 'Eventos globales', subtitle: 'Administración global del catálogo multi-organización preservando el aislamiento.' },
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
  const [activeMetric, setActiveMetric] = useState<AdminMetricKey | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modal, setModal] = useState<ModalState>(null);
  const [accountTab, setAccountTab] = useState<'general' | 'scope' | 'security'>('general');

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

  const [evQuery, setEvQuery] = useState('');
  const [evOrgFilter, setEvOrgFilter] = useState<string>('all');
  const [evStateFilter, setEvStateFilter] = useState<'all' | 'published' | 'draft' | 'archived' | 'cancelled'>('all');
  const [evPage, setEvPage] = useState(1);

  // Feedback operativo
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [credentials, setCredentials] = useState<CredentialReceipt | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [invitationLink, setInvitationLink] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [assignOrgId, setAssignOrgId] = useState('');
  const [assignEventId, setAssignEventId] = useState('');
  const assigning = useRef(false);
  const [confirmedAssignments, setConfirmedAssignments] = useState<Record<string, AdminAssignment[]>>({});

  // Auto-ocultar notificaciones temporales de éxito
  useEffect(() => {
    if (!banner || banner.tone === 'error') return;
    const timer = setTimeout(() => setBanner(null), 5500);
    return () => clearTimeout(timer);
  }, [banner]);

  function closeMenus() {
    document.querySelectorAll<HTMLDetailsElement>('.admin-action-menu[open]').forEach(d => { d.open = false; });
  }

  function openAccountDetail(account: AdminAccount) {
    closeMenus();
    setAccountTab('general');
    setModal({ kind: 'accountDetail', account });
  }

  function openAuditDetail(id: string) {
    const entry = auditRaw.find(row => row.id === id);
    if (entry) setModal({ kind: 'auditDetail', entry });
  }

  const directory = data.directory ?? [];
  const accounts = useMemo(() => (data.accounts ?? []).map(account => {
    const confirmed = confirmedAssignments[account.id];
    if (!confirmed?.length) return account;
    const existing = account.assignments ?? [];
    return { ...account, assignments: [...existing, ...confirmed.filter(item => !existing.some(row => row.id === item.id))] };
  }), [data.accounts, confirmedAssignments]);

  useEffect(() => {
    setConfirmedAssignments(previous => Object.fromEntries(Object.entries(previous).flatMap(([member, rows]) => {
      const loaded = data.accounts?.find(account => account.id === member)?.assignments ?? [];
      const unconfirmed = rows.filter(row => !loaded.some(item => item.id === row.id));
      return unconfirmed.length ? [[member, unconfirmed]] : [];
    })));
  }, [data.accounts]);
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
      if (ev.key === 'Escape' && !document.querySelector('dialog[open]')) {
        if (modal) setModal(null);
        else if (drawerOpen) setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, drawerOpen]);

  function prefetchSection(target: AdminSection) {
    if (target === 'audit') void loadAuditSection();
    else if (target === 'settings') void loadSettingsSection();
  }

  function toggleMetric(metric: AdminMetricKey) {
    setActiveMetric(prev => (prev === metric ? null : metric));
  }

  function navigateFromMetric(target: {
    section: 'organizations' | 'studioAccounts' | 'accessAccounts' | 'buyers' | 'invitations';
    orgStatus?: 'all' | 'active' | 'suspended';
    accStatus?: 'all' | 'active' | 'suspended';
    accVerify?: 'all' | 'verified' | 'admin' | 'unverified';
    query?: string;
  }) {
    navigate(target.section);
    if (target.orgStatus) setOrgStatus(target.orgStatus);
    if (target.accStatus) setAccStatus(target.accStatus);
    if (target.accVerify) setAccVerify(target.accVerify);
    if (target.query !== undefined) {
      if (target.section === 'organizations') setOrgQuery(target.query);
      else setAccQuery(target.query);
    }
    setActiveMetric(null);
  }

  function navigate(next: AdminSection) {
    if (section!==next) { setAccQuery(""); setAccStatus("all"); setAccVerify("all"); }
    setSelectedEvent(undefined);
    setSection(next);
    setDrawerOpen(false);
    setAccPage(1);
    setOrgPage(1);
    setAuditPage(1);
    setEvPage(1);
  }

  async function runCreateAccount(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const form = new FormData(ev.currentTarget);
    const firstName = String(form.get('firstName') ?? '').trim();
    const lastName = String(form.get('lastName') ?? '').trim();
    const fullName = `${firstName} ${lastName}`.trim() || String(form.get('name') ?? '').trim();
    const documentType = String(form.get('documentType') ?? '').trim();
    const documentNumber = String(form.get('documentNumber') ?? '').trim();
    const phone = String(form.get('phone') ?? '').trim();
    const jobTitle = String(form.get('jobTitle') ?? '').trim();
    if (documentNumber && !documentType) {
      setBanner({ tone: 'error', text: 'Selecciona el tipo de documento antes de ingresar el número.' });
      return;
    }
    if (documentType === 'DNI' && documentNumber && !/^[0-9]{8}$/.test(documentNumber)) {
      setBanner({ tone: 'error', text: 'El DNI debe contener exactamente 8 dígitos numéricos.' });
      return;
    }
    setSaving(true);
    setBanner(null);
    setCredentials(null);
    setCopiedCreds(false);
    try {
      const payload: Record<string, unknown> = {
        organizationId: String(form.get('organizationId') ?? ''),
        name: fullName,
        email: String(form.get('email') ?? ''),
        role: String(form.get('role') ?? 'GATE_OPERATOR'),
        activateAdministratively: form.get('activateAdministratively') === 'on',
      };
      if (firstName) payload.firstName = firstName;
      if (lastName) payload.lastName = lastName;
      if (documentType && documentNumber) {
        payload.documentType = documentType;
        payload.documentNumber = documentNumber;
      }
      if (phone) payload.phone = phone;
      if (jobTitle) payload.jobTitle = jobTitle;

      const received = await api<CredentialReceipt>('/studio/admin/accounts/create', payload);
      setCredentials(received);
      setModal(null);
      setBanner({
        tone: 'success',
        text: 'Usuario registrado correctamente. Copia las credenciales iniciales ahora; no volverán a mostrarse.',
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
    const firstName = String(form.get('firstName') ?? '').trim();
    const lastName = String(form.get('lastName') ?? '').trim();
    const fullName = `${firstName} ${lastName}`.trim() || String(form.get('name') ?? '').trim();
    const documentType = String(form.get('documentType') ?? '').trim();
    const documentNumber = String(form.get('documentNumber') ?? '').trim();
    const phone = String(form.get('phone') ?? '').trim();
    const jobTitle = String(form.get('jobTitle') ?? '').trim();
    if (documentNumber && !documentType) {
      setBanner({ tone: 'error', text: 'Selecciona el tipo de documento antes de ingresar el número.' });
      return;
    }
    if (documentType === 'DNI' && documentNumber && !/^[0-9]{8}$/.test(documentNumber)) {
      setBanner({ tone: 'error', text: 'El DNI debe contener exactamente 8 dígitos numéricos.' });
      return;
    }
    setSaving(true);
    setBanner(null);
    try {
      const payload: Record<string, unknown> = {
        target,
        name: fullName,
        email: String(form.get('email') ?? ''),
      };
      if (firstName) payload.firstName = firstName;
      if (lastName) payload.lastName = lastName;
      if (documentType && documentNumber) {
        payload.documentType = documentType;
        payload.documentNumber = documentNumber;
      }
      if (phone) payload.phone = phone;
      if (jobTitle) payload.jobTitle = jobTitle;

      await api('/studio/admin/accounts/update', payload);
      setModal(null);
      setBanner({ tone: 'success', text: 'Perfil y datos de la cuenta actualizados.' });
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
    if (assigning.current || saving) return;
    const element = ev.currentTarget;
    const form = new FormData(element);
    const input = {
      organizationId: String(form.get('organizationId') ?? ''),
      memberId,
      eventId: String(form.get('eventId') ?? ''),
      gate: String(form.get('gate') ?? '').trim(),
      sectorId: String(form.get('sectorId') ?? ''),
    };
    if (!input.gate) {
      setBanner({ tone: 'error', text: 'Escribe un nombre para la puerta.' });
      return;
    }
    const duplicate = accounts.find(account => account.id === memberId)?.assignments?.some(item =>
      item.organizationId === input.organizationId && item.eventId === input.eventId &&
      item.gate === input.gate && item.sectorId === input.sectorId);
    if (duplicate) {
      setBanner({ tone: 'success', text: 'El operador ya tiene este puesto asignado en AFORO Access.' });
      return;
    }
    assigning.current = true;
    setSaving(true);
    setBanner(null);
    try {
      const { id } = await api<{ id: string }>('/studio/admin/assignments/create', input);
      const eventName = data.events.recent.find(item => item.id === input.eventId)?.title;
      const { organizationId, eventId, gate, sectorId } = input;
      setConfirmedAssignments(previous => ({
        ...previous, [memberId]: [...(previous[memberId] ?? []), { id, organizationId, eventId, gate, sectorId, eventName }],
      }));
      if (element.isConnected) element.reset();
      setBanner({ tone: 'success', text: 'Asignación creada. El operador ya puede verla en AFORO Access.' });
      refresh();
    } catch (reason) {
      setBanner({ tone: 'error', text: reason instanceof CoreRequestError && reason.status < 500
        ? reason.message : 'No pudimos confirmar la asignación. Actualiza la lista antes de reintentar.' });
    } finally {
      assigning.current = false;
      setSaving(false);
    }
  }

  async function runRevokeAssignment(organizationId: string, assignmentId: string) {
    setSaving(true);
    setBanner(null);
    try {
      await api('/studio/admin/assignments/revoke', { organizationId, assignmentId });
      setConfirmedAssignments(previous => Object.fromEntries(Object.entries(previous)
        .map(([member, rows]) => [member, rows.filter(row => row.id !== assignmentId)])));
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

  const [selectedEvent,setSelectedEvent] = useState<(typeof data.events.recent)[number]>();
  const [sortOrder, setSortOrder] = useState<Record<string,number>>({});
  const direction = sortOrder[section] || 0;
  function sorted<T>(rows:T[],label:(item:T)=>string) {
    return !direction ? rows : [...rows].sort((a,b)=>direction*label(a).localeCompare(label(b),"es",{numeric:true}));
  }
  function sortable(label:string) {
    const Icon = direction===1 ? ArrowUpAZ : ArrowDownAZ;
    return <th aria-sort={direction===1?"ascending":direction===-1?"descending":"none"}>
      <button className="directory-sort" onClick={()=>{
        setSortOrder({...sortOrder,[section]:direction===1?-1:1});
        setAccPage(1);setOrgPage(1);setEvPage(1);
      }}>{label} <Icon size={14} aria-hidden/></button>
    </th>;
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
  const pagedOrgs = paginate(sorted(filteredOrgs,o=>o.name), orgPage, PAGE_SIZE);

  // Filtrado Eventos globales por organización y estado
  const orgById = useMemo(() => new Map(directory.map(org => [org.id, org])), [directory]);
  const filteredGlobalEvents = useMemo(() => {
    const q = evQuery.trim().toLocaleLowerCase();
    return data.events.recent.filter(ev => {
      if (evOrgFilter !== 'all' && ev.organizationId !== evOrgFilter) return false;
      const lifecycle = ev.lifecycleStatus ?? 'active';
      if (evStateFilter === 'published' && (!ev.published || lifecycle !== 'active')) return false;
      if (evStateFilter === 'draft' && ev.published) return false;
      if (evStateFilter === 'archived' && lifecycle !== 'archived') return false;
      if (evStateFilter === 'cancelled' && lifecycle !== 'cancelled') return false;
      if (!q) return true;
      const orgName = orgById.get(ev.organizationId)?.name ?? '';
      return ev.title.toLocaleLowerCase().includes(q) || orgName.toLocaleLowerCase().includes(q);
    });
  }, [data.events.recent, evQuery, evOrgFilter, evStateFilter, orgById]);
  const pagedGlobalEvents = paginate(sorted(filteredGlobalEvents,e=>e.title), evPage, PAGE_SIZE);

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
  const pagedAccounts = paginate(sorted(filteredAccounts,a=>a.name), accPage, PAGE_SIZE);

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
  const health = useMemo(() => computeAdminHealthIndicators(accounts, directory), [accounts, directory]);

  function exportAuditCsv() {
    if (!filteredAudit.length) return;
    const csv = buildAuditCsv(filteredAudit);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aforo-auditoria-${stamp}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBanner({
      tone: 'success',
      text: `Se exportaron ${filteredAudit.length} registros de auditoría en formato CSV.`,
    });
  }

  function categoryTone(category: ReadableAudit['category']): AdminBadgeTone {
    if (category === 'Seguridad') return 'warn';
    if (category === 'Permisos') return 'info';
    if (category === 'Organización') return 'active';
    return 'neutral';
  }

  function integrationBadge(status?: string): { text: string; tone: AdminBadgeTone } {
    switch (status) {
      case 'active':
        return { text: 'Activo', tone: 'active' };
      case 'configured':
      case 'resend':
      case 'gemini_configured':
        return { text: 'Configurado', tone: 'active' };
      case 'mercado_pago_sandbox':
        return { text: 'Sandbox activo', tone: 'info' };
      case 'local_outbox':
        return { text: 'Buzón local', tone: 'warn' };
      case 'academic_simulation':
        return { text: 'Modo académico', tone: 'warn' };
      case 'not_configured':
        return { text: 'Sin configurar', tone: 'neutral' };
      default:
        return { text: 'No reportado', tone: 'neutral' };
    }
  }

  const navGroups: { title: string; items: { id: AdminSection; label: string; icon: typeof LayoutDashboard; count?: number }[] }[] = [
    {
      title: 'Consola',
      items: [
        { id: 'overview', label: 'Resumen global', icon: LayoutDashboard },
        { id: 'organizations', label: 'Organizaciones', icon: Building2, count: data.organizations },
        { id: 'events', label: 'Eventos globales', icon: Calendar, count: data.events.published },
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

  return (
    <div className={`admin-shell${collapsed ? ' is-collapsed' : ''}${drawerOpen ? ' is-drawer-open' : ''}`}>
      <StudioProgressBar active={busy || saving} tone="lime" label="Procesando operación administrativa" />
      <div className="admin-drawer-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" />

      <aside className="admin-sidebar" aria-label="Navegación de Administrador Plus">
        <div className="admin-sidebar-head">
          <div className="admin-brand">
            <AforoBrandLockup variant="plus" size={28} loading={busy || saving} subtitle="Administrador Plus · Studio" />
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
                    onMouseEnter={() => prefetchSection(item.id)}
                    onFocus={() => prefetchSection(item.id)}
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

        <main key={section} className="admin-content studio-route">
          {error && (
            <div className="admin-banner is-error" role="alert">
              <CircleAlert size={16} aria-hidden/><span>{error}</span>
            </div>
          )}

          {banner && (
            <div className={`admin-toast${banner.tone === 'error' ? ' is-error' : ''}`} role={banner.tone === 'error' ? 'alert' : 'status'}>
              {banner.tone==='error'?<CircleAlert size={16} aria-hidden/>:<Check size={16} aria-hidden/>}<span>{banner.text}</span>
              <button type="button" className="admin-icon-btn" aria-label="Cerrar notificación" onClick={() => setBanner(null)}>
                <X size={14} />
              </button>
            </div>
          )}

          {credentials && (
            <section className="admin-credentials-box" role="status" aria-live="polite">
              <div className="admin-credentials-head">
                <h3>
                  <KeyRound size={17} aria-hidden="true" /> Credenciales iniciales generadas (se muestran una única vez)
                </h3>
                <button type="button" className="admin-icon-btn" aria-label="Ocultar credenciales" onClick={() => setCredentials(null)}>
                  <X size={14} />
                </button>
              </div>
              <p className="admin-credentials-meta">
                <strong>{credentials.name}</strong> · {credentials.email} · Vigencia hasta{' '}
                {formatFullDate(credentials.temporaryPasswordExpiresAt)}
              </p>
              <input
                className="admin-secret-input"
                readOnly
                aria-label="Contraseña temporal generada"
                value={credentials.temporaryPassword}
                onFocus={e => e.target.select()}
              />
              <div className="admin-credentials-foot">
                <span className="admin-credentials-note">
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
              <div className="admin-credentials-head">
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
            <div className="admin-section-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <section className="admin-kpi-grid" aria-label="Indicadores globales">
                <button
                  type="button"
                  className="admin-kpi-card cat-orgs"
                  aria-expanded={activeMetric === 'organizations'}
                  onMouseEnter={() => void loadMetricDrawer()}
                  onFocus={() => void loadMetricDrawer()}
                  onClick={() => toggleMetric('organizations')}
                >
                  <div className="admin-kpi-top">
                    <span>Organizaciones</span>
                    <span className="admin-kpi-icon"><Building2 size={16} aria-hidden="true" /></span>
                  </div>
                  <strong className="admin-kpi-value">{data.organizations}</strong>
                  <span className="admin-kpi-sub">
                    {activeOrgCount} activas{data.suspendedOrganizations > 0 ? ` · ${data.suspendedOrganizations} suspendidas` : ''}
                  </span>
                  <div className="admin-kpi-foot" aria-hidden="true">
                    <span className="admin-kpi-bar" />
                    <ArrowUpRight size={14} className="admin-kpi-cue" />
                  </div>
                </button>
                <button
                  type="button"
                  className="admin-kpi-card cat-buyers"
                  aria-expanded={activeMetric === 'buyers'}
                  onMouseEnter={() => void loadMetricDrawer()}
                  onFocus={() => void loadMetricDrawer()}
                  onClick={() => toggleMetric('buyers')}
                >
                  <div className="admin-kpi-top">
                    <span>Compradores</span>
                    <span className="admin-kpi-icon"><Users size={16} aria-hidden="true" /></span>
                  </div>
                  <strong className="admin-kpi-value">{health.buyersTotal}</strong>
                  <span className="admin-kpi-sub">
                    {health.buyersVerified} con correo verificado
                  </span>
                  <div className="admin-kpi-foot" aria-hidden="true">
                    <span className="admin-kpi-bar" />
                    <ArrowUpRight size={14} className="admin-kpi-cue" />
                  </div>
                </button>
                <button
                  type="button"
                  className="admin-kpi-card cat-events"
                  aria-expanded={activeMetric === 'events'}
                  onMouseEnter={() => void loadMetricDrawer()}
                  onFocus={() => void loadMetricDrawer()}
                  onClick={() => toggleMetric('events')}
                >
                  <div className="admin-kpi-top">
                    <span>Eventos publicados</span>
                    <span className="admin-kpi-icon"><Calendar size={16} aria-hidden="true" /></span>
                  </div>
                  <strong className="admin-kpi-value">{data.events.published}</strong>
                  <span className="admin-kpi-sub">Visibles en cartelera</span>
                  <div className="admin-kpi-foot" aria-hidden="true">
                    <span className="admin-kpi-bar" />
                    <ArrowUpRight size={14} className="admin-kpi-cue" />
                  </div>
                </button>
                <button
                  type="button"
                  className="admin-kpi-card cat-organizers"
                  aria-expanded={activeMetric === 'organizers'}
                  onMouseEnter={() => void loadMetricDrawer()}
                  onFocus={() => void loadMetricDrawer()}
                  onClick={() => toggleMetric('organizers')}
                >
                  <div className="admin-kpi-top">
                    <span>Organizadores</span>
                    <span className="admin-kpi-icon"><UserCheck size={16} aria-hidden="true" /></span>
                  </div>
                  <strong className="admin-kpi-value">{data.organizers}</strong>
                  <span className="admin-kpi-sub">Activos en AFORO Studio</span>
                  <div className="admin-kpi-foot" aria-hidden="true">
                    <span className="admin-kpi-bar" />
                    <ArrowUpRight size={14} className="admin-kpi-cue" />
                  </div>
                </button>
                <button
                  type="button"
                  className="admin-kpi-card cat-operators"
                  aria-expanded={activeMetric === 'operators'}
                  onMouseEnter={() => void loadMetricDrawer()}
                  onFocus={() => void loadMetricDrawer()}
                  onClick={() => toggleMetric('operators')}
                >
                  <div className="admin-kpi-top">
                    <span>Operadores</span>
                    <span className="admin-kpi-icon"><ScanLine size={16} aria-hidden="true" /></span>
                  </div>
                  <strong className="admin-kpi-value">{data.operators}</strong>
                  <span className="admin-kpi-sub">Activos en AFORO Access</span>
                  <div className="admin-kpi-foot" aria-hidden="true">
                    <span className="admin-kpi-bar" />
                    <ArrowUpRight size={14} className="admin-kpi-cue" />
                  </div>
                </button>
                <button
                  type="button"
                  className="admin-kpi-card cat-neutral"
                  aria-expanded={activeMetric === 'invitations'}
                  onMouseEnter={() => void loadMetricDrawer()}
                  onFocus={() => void loadMetricDrawer()}
                  onClick={() => toggleMetric('invitations')}
                >
                  <div className="admin-kpi-top">
                    <span>Invitaciones</span>
                    <span className="admin-kpi-icon"><Mail size={16} aria-hidden="true" /></span>
                  </div>
                  <strong className="admin-kpi-value">{data.invitations}</strong>
                  <span className="admin-kpi-sub">Pendientes vigentes</span>
                  <div className="admin-kpi-foot" aria-hidden="true">
                    <span className="admin-kpi-bar" />
                    <ArrowUpRight size={14} className="admin-kpi-cue" />
                  </div>
                </button>
              </section>

              <section className="admin-health-strip" aria-label="Indicadores operativos de seguimiento">
                <button
                  type="button"
                  className={`admin-health-chip${health.suspendedOrganizations > 0 ? ' is-danger' : ''}`}
                  aria-expanded={activeMetric === 'suspendedOrganizations'}
                  onMouseEnter={() => void loadMetricDrawer()}
                  onClick={() => toggleMetric('suspendedOrganizations')}
                >
                  <span>Organizaciones suspendidas</span>
                  <strong>{health.suspendedOrganizations}</strong>
                </button>
                <button
                  type="button"
                  className={`admin-health-chip${health.unassignedOperators > 0 ? ' is-alert' : ''}`}
                  aria-expanded={activeMetric === 'unassignedOperators'}
                  onMouseEnter={() => void loadMetricDrawer()}
                  onClick={() => toggleMetric('unassignedOperators')}
                >
                  <span>Operadores sin asignación</span>
                  <strong>{health.unassignedOperators}</strong>
                </button>
                <button
                  type="button"
                  className={`admin-health-chip${health.pendingPasswordAccounts > 0 ? ' is-alert' : ''}`}
                  aria-expanded={activeMetric === 'pendingPasswordAccounts'}
                  onMouseEnter={() => void loadMetricDrawer()}
                  onClick={() => toggleMetric('pendingPasswordAccounts')}
                >
                  <span>Cambio de clave pendiente</span>
                  <strong>{health.pendingPasswordAccounts}</strong>
                </button>
                <button
                  type="button"
                  className={`admin-health-chip${health.suspendedAccounts > 0 ? ' is-danger' : ''}`}
                  aria-expanded={activeMetric === 'suspendedAccounts'}
                  onMouseEnter={() => void loadMetricDrawer()}
                  onClick={() => toggleMetric('suspendedAccounts')}
                >
                  <span>Cuentas suspendidas</span>
                  <strong>{health.suspendedAccounts}</strong>
                </button>
              </section>

              {activeMetric && (
                <Suspense fallback={<div className="admin-skeleton admin-skeleton--panel" aria-busy="true" />}>
                  <AdminMetricDrawer
                    metric={activeMetric}
                    busy={busy}
                    error={error}
                    directory={directory}
                    accounts={accounts}
                    studioAccounts={studioAccounts}
                    accessAccounts={accessAccounts}
                    buyerAccounts={buyerAccounts}
                    events={data.events.recent}
                    publishedEventsCount={data.events.published}
                    invitationsCount={data.invitations}
                    onClose={() => setActiveMetric(null)}
                    onNavigateDirectory={navigateFromMetric}
                    onOpenAccount={openAccountDetail}
                    onOpenOrg={org => setModal({ kind: 'orgDetail', org })}
                  />
                </Suspense>
              )}

              <section aria-label="Operaciones rápidas">
                <h2 className="admin-section-label">Operaciones rápidas</h2>
                <div className="admin-quick-grid">
                  <button
                    type="button"
                    className="admin-quick-card"
                    onClick={() => setModal({ kind: 'createAccount', defaultRole: 'ORGANIZER' })}
                  >
                    <span className="admin-quick-icon" aria-hidden="true"><UserPlus size={18} /></span>
                    <span className="admin-quick-copy">
                      <strong>Crear cuenta directa</strong>
                      <span>Alta de organizador u operador con clave temporal</span>
                    </span>
                    <ArrowRight size={16} className="admin-quick-arrow" aria-hidden="true" />
                  </button>
                  <button type="button" className="admin-quick-card" onClick={() => setModal({ kind: 'createOrg' })}>
                    <span className="admin-quick-icon" aria-hidden="true"><Building2 size={18} /></span>
                    <span className="admin-quick-copy">
                      <strong>Nueva organización</strong>
                      <span>Registrar productora y asignar propietario verificado</span>
                    </span>
                    <ArrowRight size={16} className="admin-quick-arrow" aria-hidden="true" />
                  </button>
                  <button type="button" className="admin-quick-card" onClick={() => setModal({ kind: 'invite' })}>
                    <span className="admin-quick-icon" aria-hidden="true"><Mail size={18} /></span>
                    <span className="admin-quick-copy">
                      <strong>Emitir invitación</strong>
                      <span>Generar enlace privado para Studio o Access</span>
                    </span>
                    <ArrowRight size={16} className="admin-quick-arrow" aria-hidden="true" />
                  </button>
                </div>
              </section>

              <div className="admin-split">
                <section className="admin-panel" aria-label="Actividad administrativa reciente">
                  <div className="admin-panel-head">
                    <div>
                      <h2><Activity size={16} aria-hidden="true" /> Actividad administrativa reciente</h2>
                      <p>Últimas operaciones registradas en el libro de auditoría global.</p>
                    </div>
                    <div className="admin-panel-head-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn--secondary admin-btn--sm"
                        onMouseEnter={() => prefetchSection('audit')}
                        onClick={() => navigate('audit')}
                      >
                        Ver auditoría
                      </button>
                    </div>
                  </div>
                  {readableAudit.length ? (
                    <ul className="admin-feed-list">
                      {readableAudit.slice(0, 6).map(item => (
                        <li key={item.id} className="admin-feed-item">
                          <span
                            className={`admin-feed-icon ${
                              item.category === 'Organización'
                                ? 'cat-orgs'
                                : item.category === 'Permisos'
                                  ? 'cat-info'
                                  : item.category === 'Seguridad'
                                    ? 'cat-warn'
                                    : ''
                            }`}
                            aria-hidden="true"
                          >
                            {item.category === 'Organización' ? <Building2 size={16} /> : item.category === 'Permisos' ? <ShieldCheck size={16} /> : item.category === 'Seguridad' ? <KeyRound size={16} /> : <UserCheck size={16} />}
                          </span>
                          <div className="admin-feed-body">
                            <button
                              type="button"
                              className="admin-detail-link admin-feed-title"
                              title={item.label}
                              onClick={() => openAuditDetail(item.id)}
                            >
                              {item.label}
                            </button>
                            <span className="admin-feed-meta" title={`${item.targetLabel} · por ${item.actorLabel}`}>
                              {item.targetLabel}
                            </span>
                          </div>
                          <div className="admin-feed-aside">
                            <span className="admin-feed-date" title={formatFullDate(item.at)}>
                              {formatCompactDate(item.at)}
                            </span>
                            <AdminStatusBadge tone={categoryTone(item.category)}>{item.category}</AdminStatusBadge>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <AdminEmptyState
                      title="Sin actividad registrada"
                      description="Las acciones administrativas aparecerán aquí automáticamente."
                    />
                  )}
                </section>

                <section className="admin-panel" aria-label="Eventos recientes">
                  <div className="admin-panel-head">
                    <div>
                      <h2><Calendar size={16} aria-hidden="true" /> Eventos recientes</h2>
                      <p>Eventos vinculados a las organizaciones del directorio.</p>
                    </div>
                  </div>
                  {data.events.recent.length ? (
                    <ul className="admin-event-list">
                      {data.events.recent.slice(0, 6).map((ev, idx) => {
                        const orgName = directory.find(org => org.id === ev.organizationId)?.name ?? 'Organización';
                        return (
                          <li key={ev.id ?? `${ev.organizationId}-${idx}`} className="admin-event-item">
                            <span className="admin-feed-icon cat-events" aria-hidden="true">
                              <Calendar size={16} />
                            </span>
                            <div className="admin-feed-body">
                              <strong className="admin-feed-title" title={ev.title}>{ev.title}</strong>
                              <span className="admin-feed-meta" title={orgName}>{orgName}</span>
                            </div>
                            <div className="admin-feed-aside">
                              <AdminStatusBadge tone={ev.published ? 'active' : 'neutral'} dot>
                                {ev.published ? 'Publicado' : 'Borrador'}
                              </AdminStatusBadge>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <AdminEmptyState
                      title="Sin eventos recientes"
                      description="Aún no se han publicado eventos en el directorio."
                    />
                  )}
                </section>
              </div>
            </div>
          )}

          {/* ==================== 2. ORGANIZACIONES ==================== */}
          {section === 'organizations' && (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2><Building2 size={16} aria-hidden="true" /> Directorio de organizaciones</h2>
                  <p>Gestiona estado operativo, renombrado y propietarios autorizados.</p>
                </div>
                <div className="admin-panel-head-actions">
                  <button type="button" className="admin-btn admin-btn--primary" onClick={() => setModal({ kind: 'createOrg' })}>
                    <Plus size={15} /> Crear organización
                  </button>
                </div>
              </div>

              <AdminFilterBar
                query={orgQuery}
                onQueryChange={next => { setOrgQuery(next); setOrgPage(1); }}
                placeholder="Buscar por nombre o propietario…"
                searchLabel="Buscar organizaciones"
                hasActiveFilters={Boolean(orgQuery.trim()) || orgStatus !== 'all'}
                onResetFilters={() => { setOrgQuery(''); setOrgStatus('all'); setOrgPage(1); }}
              >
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
              </AdminFilterBar>

              {pagedOrgs.rows.length ? (
                <AdminTableRegion label="Directorio de organizaciones">
                  <table className="admin-table admin-table--responsive">
                    <colgroup>
                      <col />
                      <col style={{ width: '24%' }} />
                      <col className="col-count" />
                      <col className="col-status" />
                      <col className="col-actions" />
                    </colgroup>
                    <thead>
                      <tr>
                        {sortable("Organización")}
                        <th>Propietarios</th>
                        <th>Eventos</th>
                        <th>Estado</th>
                        <th className="col-align-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedOrgs.rows.map(org => {
                        const owners = org.owners.map(id => accountById.get(id)?.name ?? 'Propietario');
                        return (
                          <tr key={org.id}>
                            <td data-label="Organización">
                              <button
                                type="button"
                                className="admin-detail-link admin-cell-clamp"
                                title={org.name}
                                onClick={() => setModal({ kind: 'orgDetail', org })}
                              >
                                {org.name}
                              </button>
                            </td>
                            <td data-label="Propietarios">
                              <span className="admin-cell-wrap" title={owners.join(', ')}>
                                {owners[0] ?? 'Sin propietario visible'}
                                {owners.length > 1 && <small className="admin-extra">+{owners.length - 1}</small>}
                              </span>
                            </td>
                            <td data-label="Eventos">{eventsCountByOrg.get(org.id) ?? 0}</td>
                            <td data-label="Estado">
                              <AdminStatusBadge tone={org.suspended ? 'suspended' : 'active'} dot>
                                {org.suspended ? 'Suspendida' : 'Activa'}
                              </AdminStatusBadge>
                            </td>
                            <td data-label="Acciones" className="col-align-right">
                              <details className="admin-action-menu" onToggle={placeActionMenu}>
                                <summary aria-label={`Acciones de ${org.name}`}><MoreHorizontal size={18} aria-hidden="true" /></summary>
                                <div className="admin-action-popover" popover="auto" onToggle={synchronizeActionMenu}>
                                  <button type="button" onClick={() => { closeMenus(); setModal({ kind: 'orgDetail', org }); }}>
                                    <Building2 size={14} /> Ver ficha
                                  </button>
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
                </AdminTableRegion>
              ) : (
                <AdminEmptyState
                  title="No hay organizaciones que coincidan"
                  description="Prueba ajustando los criterios de búsqueda o el filtro de estado."
                />
              )}

              <AdminPagination
                page={pagedOrgs.page}
                totalPages={pagedOrgs.totalPages}
                total={pagedOrgs.total}
                onPageChange={setOrgPage}
              />
            </section>
          )}

          {/* ==================== 2B. EVENTOS GLOBALES (MULTI-ORGANIZACIÓN) ==================== */}
          {section === 'events' && (
            <section className="admin-panel studio-view-stage">
              <div className="admin-panel-head">
                <div>
                  <h2>
                    <Calendar size={16} aria-hidden="true" />
                    Eventos globales ({data.events.published} publicados en catálogo nacional)
                  </h2>
                  <p className="admin-panel-desc">
                    Vista administrativa global con filtro por organización. Los organizadores ordinarios conservan aislamiento estricto sobre su propia organización.
                  </p>
                </div>
              </div>

              {data.events.published > data.events.recent.length && (
                <div className="admin-banner" role="status" style={{ marginBottom: 14 }}>
                  <Calendar size={16} aria-hidden="true" />
                  <span>
                    Catálogo nacional verificado: <strong>{data.events.published}</strong> eventos publicados. El resumen administrativo lista hasta <strong>{data.events.recent.length}</strong> registros recientes ordenados por identificador.
                  </span>
                </div>
              )}

              <AdminFilterBar
                query={evQuery}
                onQueryChange={(val: string) => { setEvQuery(val); setEvPage(1); }}
                placeholder="Buscar por título de evento u organización…"
                searchLabel="Buscar eventos globales"
                hasActiveFilters={Boolean(evQuery || evOrgFilter !== 'all' || evStateFilter !== 'all')}
                onResetFilters={() => { setEvQuery(''); setEvOrgFilter('all'); setEvStateFilter('all'); setEvPage(1); }}
              >
                <select
                  className="admin-select"
                  aria-label="Filtrar eventos por organización"
                  value={evOrgFilter}
                  onChange={e => { setEvOrgFilter(e.target.value); setEvPage(1); }}
                >
                  <option value="all">Todas las organizaciones ({directory.length})</option>
                  {directory.map(org => (
                    <option key={org.id} value={org.id}>
                      {org.name}{org.suspended ? ' (Suspendida)' : ''}
                    </option>
                  ))}
                </select>
                <select
                  className="admin-select"
                  aria-label="Filtrar eventos por estado"
                  value={evStateFilter}
                  onChange={e => { setEvStateFilter(e.target.value as typeof evStateFilter); setEvPage(1); }}
                >
                  <option value="all">Todos los estados</option>
                  <option value="published">Publicados activos</option>
                  <option value="draft">Borradores</option>
                  <option value="archived">Archivados</option>
                  <option value="cancelled">Cancelados</option>
                </select>
              </AdminFilterBar>

              {pagedGlobalEvents.rows.length ? (
                <AdminTableRegion label="Directorio global de eventos">
                  <table className="admin-table admin-table--responsive">
                    <thead>
                      <tr>
                        {sortable("Evento")}
                        <th>Organización propietaria</th>
                        <th>Sectores</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedGlobalEvents.rows.map(ev => {
                        const org = orgById.get(ev.organizationId);
                        const lifecycle = ev.lifecycleStatus ?? 'active';
                        const badgeTone = lifecycle === 'cancelled'
                          ? 'suspended'
                          : lifecycle === 'archived'
                            ? 'neutral'
                            : ev.published
                              ? 'active'
                              : 'warn';
                        const badgeLabel = lifecycle === 'cancelled'
                          ? 'Cancelado'
                          : lifecycle === 'archived'
                            ? 'Archivado'
                            : ev.published
                              ? 'Publicado'
                              : 'Borrador';
                        return (
                          <tr key={ev.id}>
                            <td data-label="Evento">
                              <button className="admin-detail-link admin-cell-clamp" onClick={()=>setSelectedEvent(ev)}>{ev.title}</button>
                            </td>
                            <td data-label="Organización propietaria">
                              {org ? (
                                <button
                                  type="button"
                                  className="admin-detail-link admin-cell-clamp"
                                  title={org.name}
                                  onClick={() => setModal({ kind: 'orgDetail', org })}
                                >
                                  {org.name}
                                </button>
                              ) : (
                                <span className="admin-cell-wrap">Organización registrada</span>
                              )}
                            </td>
                            <td data-label="Sectores">{ev.sectors?.length ?? 0}</td>
                            <td data-label="Estado">
                              <AdminStatusBadge tone={badgeTone} dot>
                                {badgeLabel}
                              </AdminStatusBadge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </AdminTableRegion>
              ) : (
                <AdminEmptyState
                  title="No hay eventos que coincidan"
                  description="Prueba limpiando el filtro de organización, estado o búsqueda."
                />
              )}

              <AdminPagination
                page={pagedGlobalEvents.page}
                totalPages={pagedGlobalEvents.totalPages}
                total={pagedGlobalEvents.total}
                onPageChange={setEvPage}
              />
            </section>
          )}

          {/* ==================== 3, 4, 5. CUENTAS (STUDIO / ACCESS / COMPRADORES) ==================== */}
          {(section === 'studioAccounts' || section === 'accessAccounts' || section === 'buyers') && (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>
                    {section === 'studioAccounts' ? <UserCheck size={16} aria-hidden="true" /> : section === 'accessAccounts' ? <ScanLine size={16} aria-hidden="true" /> : <Users size={16} aria-hidden="true" />}
                    {SECTION_META[section].title}
                  </h2>
                  <p>{SECTION_META[section].subtitle}</p>
                </div>
                {section !== 'buyers' && (
                  <div className="admin-panel-head-actions">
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
                  </div>
                )}
              </div>

              <AdminFilterBar
                query={accQuery}
                onQueryChange={next => { setAccQuery(next); setAccPage(1); }}
                placeholder="Buscar por nombre o correo electrónico…"
                searchLabel={`Buscar en ${SECTION_META[section].title}`}
                hasActiveFilters={Boolean(accQuery.trim()) || accStatus !== 'all' || accVerify !== 'all'}
                onResetFilters={() => { setAccQuery(''); setAccStatus('all'); setAccVerify('all'); setAccPage(1); }}
              >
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
              </AdminFilterBar>

              {pagedAccounts.rows.length ? (
                <AdminTableRegion label={SECTION_META[section].title}>
                  <table className="admin-table admin-table--responsive">
                    <colgroup>
                      <col />
                      {section !== 'buyers' && <col style={{ width: '24%' }} />}
                      <col className="col-status" />
                      {section === 'accessAccounts' && <col className="col-count" />}
                      <col className="col-actions" />
                    </colgroup>
                    <thead>
                      <tr>
                        {sortable("Usuario")}
                        {section !== 'buyers' && <th>Organización</th>}
                        <th>Estado</th>
                        {section === 'accessAccounts' && <th>Eventos</th>}
                        <th className="col-align-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedAccounts.rows.map(acc => {
                        const opStatus = operatorOperationalStatus(acc);
                        const orgNames = (acc.organizations ?? []).map(o => o.name);
                        const assignList = acc.assignments ?? [];
                        const uniqueEvents = new Set(assignList.map(a => a.eventId)).size;
                        return (
                          <tr key={acc.id}>
                            <td data-label="Usuario">
                              <div className="admin-user-cell">
                                <span className="admin-avatar" aria-hidden="true">{initialsFor(acc.name, acc.email)}</span>
                                <div className="admin-user-meta">
                                  <button
                                    type="button"
                                    className="admin-user-name admin-detail-link"
                                    title={acc.name}
                                    onClick={() => openAccountDetail(acc)}
                                  >
                                    {acc.name}
                                  </button>
                                  <span className="admin-user-email">{acc.admin ? "Administrador global" : section==="buyers" ? "Comprador" : section==="accessAccounts" ? "Operador Access" : "Organizador"}</span>
                                </div>
                              </div>
                            </td>
                            {section !== 'buyers' && (
                              <td data-label="Organización">
                                <span className="admin-cell-clamp" title={orgNames.join(', ')}>
                                  {orgNames[0] ?? 'Sin organización'}
                                  {orgNames.length > 1 && <small className="admin-extra">+{orgNames.length - 1}</small>}
                                </span>
                              </td>
                            )}
                            <td data-label="Estado">
                              <div className="admin-badges">
                                {section === 'accessAccounts' ? (
                                  <AdminStatusBadge tone={opStatus.tone} dot>{opStatus.text}</AdminStatusBadge>
                                ) : (
                                  <AdminStatusBadge tone={acc.suspended ? 'suspended' : 'active'} dot>
                                    {acc.suspended ? 'Suspendida' : 'Activa'}
                                  </AdminStatusBadge>
                                )}
                                {directory.some(org=>org.owners.includes(acc.id)) && <AdminStatusBadge tone="neutral">Propietario</AdminStatusBadge>}
                                {!acc.verified && <AdminStatusBadge tone="warn">Correo pendiente</AdminStatusBadge>}
                                {acc.mustChangePassword && (
                                  <AdminStatusBadge tone="warn">Clave pendiente</AdminStatusBadge>
                                )}
                              </div>
                            </td>
                            {section === 'accessAccounts' && <td data-label="Eventos">{uniqueEvents}</td>}
                            <td data-label="Acciones" className="col-align-right">
                              <details className="admin-action-menu" onToggle={placeActionMenu}>
                                <summary aria-label={`Acciones de ${acc.name}`}><MoreHorizontal size={18} aria-hidden="true" /></summary>
                                <div className="admin-action-popover" popover="auto" onToggle={synchronizeActionMenu}>
                                  <button type="button" onClick={() => openAccountDetail(acc)}>Ver ficha</button>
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
                </AdminTableRegion>
              ) : (
                <AdminEmptyState
                  title="No hay cuentas en esta vista"
                  description="Ajusta los filtros o crea una cuenta nueva cuando corresponda."
                />
              )}

              <AdminPagination
                page={pagedAccounts.page}
                totalPages={pagedAccounts.totalPages}
                total={pagedAccounts.total}
                onPageChange={setAccPage}
              />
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
                <div className="admin-panel-head-actions">
                  <button type="button" className="admin-btn admin-btn--primary" onClick={() => setModal({ kind: 'invite' })}>
                    <Plus size={15} /> Emitir invitación
                  </button>
                </div>
              </div>
              <div className="admin-settings-list">
                <div className="admin-settings-row">
                  <div className="admin-settings-copy">
                    <strong>Invitaciones pendientes vigentes</strong>
                    <span>El detalle, la renovación y la cancelación están disponibles en Equipo para los organizadores de cada espacio.</span>
                  </div>
                  <div className="admin-settings-control">
                    <AdminStatusBadge tone="active" dot>{data.invitations} pendientes</AdminStatusBadge>
                  </div>
                </div>
                <div className="admin-settings-row">
                  <div className="admin-settings-copy">
                    <strong>Entrega de enlaces de incorporación</strong>
                    <span>
                      {data.integrations?.mail.status === 'resend'
                        ? 'Resend está configurado; también puedes copiar el enlace privado generado tras emitir una invitación.'
                        : 'Mientras el correo externo opere en modo académico o buzón local, copia el enlace privado generado y entrégalo al colaborador.'}
                    </span>
                  </div>
                  <div className="admin-settings-control">
                    <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => setModal({ kind: 'invite' })}>
                      Generar enlace
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ==================== 7. AUDITORÍA (LAZY) ==================== */}
          {section === 'audit' && (
            <Suspense fallback={<div className="admin-skeleton admin-skeleton--panel" aria-busy="true" aria-label="Cargando auditoría" />}>
              <AdminAuditSection
                query={auditQuery}
                category={auditCategory}
                onQueryChange={next => { setAuditQuery(next); setAuditPage(1); }}
                onCategoryChange={next => { setAuditCategory(next); setAuditPage(1); }}
                onResetFilters={() => { setAuditQuery(''); setAuditCategory('all'); setAuditPage(1); }}
                filteredCount={filteredAudit.length}
                paged={pagedAudit}
                onPageChange={setAuditPage}
                onExportCsv={exportAuditCsv}
                onOpenDetail={openAuditDetail}
                categoryTone={categoryTone}
              />
            </Suspense>
          )}

          {/* ==================== 8. CONFIGURACIÓN (LAZY) ==================== */}
          {section === 'settings' && (
            <Suspense fallback={<div className="admin-skeleton admin-skeleton--panel" aria-busy="true" aria-label="Cargando configuración" />}>
              <AdminSettingsSection
                name={name}
                email={email}
                integrations={data.integrations}
                onProfile={profile}
                onSwitchAccount={switchAccount ?? exit}
                onExit={exit}
                integrationBadge={integrationBadge}
              />
            </Suspense>
          )}
        </main>
      </div>

      {/* ==================== MODALES ACCESIBLES ==================== */}
      {modal?.kind === 'orgDetail' && (() => {
        const org = modal.org;
        const listedEvents = data.events.recent.filter(event => event.organizationId === org.id);
        return <AdminDetail title={org.name} subtitle="Organizaciones / Ficha" close={() => setModal(null)}>
          <dl className="admin-detail-fields">
            <div><dt>Estado</dt><dd>{org.suspended ? 'Suspendida' : 'Activa'}</dd></div>
            <div><dt>Propietarios</dt><dd>{org.owners.map(id => accountById.get(id)?.name ?? id).join(', ') || 'Sin propietarios visibles'}</dd></div>
            <div><dt>Eventos en el directorio</dt><dd>{listedEvents.length ? <ul>{listedEvents.map(event =>
              <li key={event.id ?? event.title}>{event.title} · {event.published ? 'Publicado' : 'Borrador'}</li>)}</ul> : 'Sin eventos en el directorio'}</dd></div>
          </dl>
          <div className="admin-detail-actions">
            <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setModal({ kind: 'renameOrg', org })}>Editar nombre</button>
            <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setModal({ kind: 'ownersOrg', org })}>Gestionar propietarios</button>
            <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setModal({
              kind: 'confirmAction', action: org.suspended ? 'resumeOrganization' : 'suspendOrganization', target: org.id,
              title: org.suspended ? 'Reactivar organización' : 'Suspender organización',
              description: org.suspended ? 'Se reanudará la operación de la organización.' : 'Se pausará la operación y se conservará el historial.',
              confirmLabel: org.suspended ? 'Reactivar' : 'Suspender', danger: !org.suspended,
            })}>{org.suspended ? 'Reactivar' : 'Suspender'}</button>
            <button type="button" className="admin-btn admin-btn--danger" onClick={() => void openDeleteOrg(org)}>Revisar eliminación</button>
          </div>
        </AdminDetail>;
      })()}
      {selectedEvent && <AdminDetail title={selectedEvent.title} subtitle={orgById.get(selectedEvent.organizationId)?.name ?? "Evento global"} close={()=>setSelectedEvent(undefined)}>
        <dl className="admin-detail-fields">
          <div><dt>Estado</dt><dd>{selectedEvent.lifecycleStatus==="cancelled"?"Cancelado":selectedEvent.lifecycleStatus==="archived"?"Archivado":selectedEvent.published?"Publicado":"Borrador"}</dd></div>
          <div><dt>Sectores</dt><dd>{selectedEvent.sectors?.length ?? 0}</dd></div>
          <div><dt>Referencia</dt><dd><code>{selectedEvent.id}</code></dd></div>
        </dl>
      </AdminDetail>}
      {modal?.kind === 'auditDetail' && (() => {
        const { entry } = modal;
        const readable = describeAuditEntry(entry, accounts, directory);
        return <AdminDetail title={readable.label} subtitle="Auditoría / Registro" close={() => setModal(null)}>
          <dl className="admin-detail-fields">
            <div><dt>Categoría</dt><dd>{readable.category}</dd></div>
            <div><dt>Actor autorizado</dt><dd>{readable.actorLabel}</dd></div>
            <div><dt>Recurso afectado</dt><dd>{readable.targetLabel}</dd></div>
            <div><dt>Fecha y hora</dt><dd>{new Date(entry.at).toLocaleString('es-PE')}</dd></div>
            <div><dt>Identificadores del registro</dt><dd><code>{entry.id}</code><br /><code>{entry.action}</code><br />
              Actor <code>{entry.actor}</code><br />Recurso <code>{entry.target}</code></dd></div>
          </dl>
        </AdminDetail>;
      })()}
      {modal?.kind === 'accountDetail' && (() => {
        const account = accounts.find(row => row.id === modal.account.id) ?? modal.account;
        const operator = account.roles.includes('GATE_OPERATOR');
        const kind = operator ? 'Operador de AFORO Access' : account.admin ? 'Administrador Plus' :
          account.roles.includes('ORGANIZER') ? 'Organizador de AFORO Studio' : 'Comprador de AFORO Web';
        const verification = verificationStatusLabel(account);
        return <AdminDetail title={account.name} subtitle={kind} close={() => setModal(null)}>
          <nav aria-label="Secciones de la cuenta" className="admin-detail-tabs">
            {(['general', 'scope', 'security'] as const).map(tab =>
              <button key={tab} type="button" aria-pressed={accountTab === tab} onClick={() => setAccountTab(tab)}>
                {tab === 'general' ? 'General' : tab === 'security' ? 'Seguridad' : operator ? 'Asignaciones' : 'Organizaciones'}
              </button>)}
          </nav>
          {accountTab === 'general' && <>
            <dl className="admin-detail-fields">
              <div><dt>Nombre completo</dt><dd>{account.name}</dd></div>
              {(account.firstName || account.lastName) && (
                <div><dt>Nombres y apellidos</dt><dd>{[account.firstName, account.lastName].filter(Boolean).join(' ')}</dd></div>
              )}
              <div><dt>Correo electrónico</dt><dd>{account.email}</dd></div>
              {account.phone && <div><dt>Teléfono</dt><dd>{account.phone}</dd></div>}
              {account.jobTitle && <div><dt>Cargo</dt><dd>{account.jobTitle}</dd></div>}
              <div>
                <dt>Documento de identidad</dt>
                <dd>
                  {account.documentNumberMasked
                    ? `${account.documentType ?? 'Documento'} · ${account.documentNumberMasked}`
                    : 'No registrado (opcional)'}
                </dd>
              </div>
              <div><dt>Estado de la cuenta</dt><dd>{account.suspended ? 'Suspendida' : 'Activa'}</dd></div>
              <div><dt>Organización</dt><dd>{account.organizations?.[0]?.name ?? 'Sin organización'}</dd></div>
              <div><dt>Verificación</dt><dd>{verification.text}</dd></div>
            </dl>
            <div className="admin-detail-actions"><button type="button" className="admin-btn admin-btn--secondary"
              onClick={() => setModal({ kind: 'editAccount', account })}>Editar perfil y cuenta</button></div>
          </>}
          {accountTab === 'scope' && <div className="admin-detail-actions">
            {operator ? <>
              <p>{account.assignments?.length ?? 0} puestos activos</p>
              {Boolean(account.assignments?.length) && <ul className="admin-detail-assignment-list">{account.assignments?.map(item =>
                <li key={item.id}><span>{item.eventName ?? item.eventId} · {item.gate} · {item.sectorId}</span>
                  <button type="button" className="admin-btn admin-btn--danger admin-btn--sm" disabled={saving}
                    onClick={() => void runRevokeAssignment(item.organizationId, item.id)}>Revocar</button></li>)}</ul>}
              <button type="button" className="admin-btn admin-btn--primary" onClick={() => {
                setAssignOrgId(account.organizations?.find(org => org.role === 'GATE_OPERATOR')?.id ?? '');
                setAssignEventId('');
                setModal({ kind: 'manageAssignments', account });
              }}>Gestionar asignaciones</button>
            </> : <ul>{account.organizations?.length ? account.organizations.map(org =>
              <li key={org.id}>{org.name} · {org.role === 'ORGANIZER' ? 'Organizador' : 'Operador Access'}</li>) :
              <li>Sin organizaciones asociadas</li>}</ul>}
            {account.roles.includes('ORGANIZER') && !account.suspended && <>
              <p>La nueva membresía requiere aceptar la invitación con el correo verificado. Conserva los accesos actuales y no concede administración global.</p>
              <button type="button" className="admin-btn admin-btn--primary" onClick={()=>setModal({kind:'invite',account})}><Mail size={16}/> Invitar a otra organización</button>
            </>}
          </div>}
          {accountTab === 'security' && <div className="admin-detail-actions">
            <p>{account.mustChangePassword ? 'Cambio de contraseña pendiente.' : 'Sin cambio obligatorio de contraseña pendiente.'}</p>
            <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setModal({
              kind: 'confirmAction', action: 'revokeSessions', target: account.id, title: 'Revocar sesiones',
              description: 'Se cerrarán las sesiones activas de esta cuenta.', confirmLabel: 'Revocar sesiones',
            })}>Revocar sesiones</button>
            {!account.admin && !account.suspended && account.roles.length > 0 &&
              <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setModal({
                kind: 'confirmAction', action: 'resetTemporaryPassword', target: account.id, title: 'Contraseña provisional',
                description: 'Se invalidará la contraseña anterior y se exigirá un cambio al iniciar sesión.', confirmLabel: 'Generar contraseña',
              })}>Generar contraseña provisional</button>}
            <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setModal({
              kind: 'confirmAction', action: account.suspended ? 'resumeAccount' : 'suspendAccount', target: account.id,
              title: account.suspended ? 'Reactivar cuenta' : 'Suspender cuenta',
              description: account.suspended ? 'La cuenta podrá acceder nuevamente.' : 'Se suspenderá el acceso y se cerrarán sus sesiones.',
              confirmLabel: account.suspended ? 'Reactivar' : 'Suspender', danger: !account.suspended,
            })}>{account.suspended ? 'Reactivar' : 'Suspender'} cuenta</button>
            {!account.admin && <button type="button" className="admin-btn admin-btn--danger"
              onClick={() => setModal({ kind: 'deleteAccount', account })}>Eliminar cuenta</button>}
          </div>}
        </AdminDetail>;
      })()}
      {modal && modal.kind !== 'orgDetail' && modal.kind !== 'auditDetail' && modal.kind !== 'accountDetail' && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={() => !saving && setModal(null)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            {modal.kind === 'createAccount' && (
              <>
                <div className="admin-modal-head">
                  <div>
                    <h2><UserPlus size={16} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: '0.4rem' }} /> Registrar nuevo usuario</h2>
                    <p className="admin-modal-sub">Información personal, perfil laboral y acceso a la plataforma.</p>
                  </div>
                  <button type="button" className="admin-icon-btn" aria-label="Cerrar" onClick={() => setModal(null)}><X size={15} /></button>
                </div>
                <form className="admin-modal-body" onSubmit={runCreateAccount}>
                  <fieldset className="admin-form-section">
                    <legend>Información personal</legend>
                    <div className="admin-form-grid">
                      <div className="admin-field">
                        <label htmlFor="ad-acc-first">Nombres</label>
                        <input id="ad-acc-first" className="admin-input" name="firstName" maxLength={80} required placeholder="Ej. Carlos" />
                      </div>
                      <div className="admin-field">
                        <label htmlFor="ad-acc-last">Apellidos</label>
                        <input id="ad-acc-last" className="admin-input" name="lastName" maxLength={80} required placeholder="Ej. Mendoza" />
                      </div>
                      <div className="admin-field">
                        <label htmlFor="ad-acc-doctype">Tipo de documento (opcional)</label>
                        <select id="ad-acc-doctype" className="admin-select" name="documentType" defaultValue="">
                          <option value="">Sin documento</option>
                          <option value="DNI">DNI (8 dígitos)</option>
                          <option value="CE">Carné de extranjería</option>
                          <option value="PASAPORTE">Pasaporte</option>
                          <option value="OTRO">Otro</option>
                        </select>
                      </div>
                      <div className="admin-field">
                        <label htmlFor="ad-acc-docnum">Número de documento</label>
                        <input id="ad-acc-docnum" className="admin-input" name="documentNumber" maxLength={24} placeholder="Opcional · se muestra enmascarado" />
                      </div>
                      <div className="admin-field">
                        <label htmlFor="ad-acc-email">Correo electrónico</label>
                        <input id="ad-acc-email" className="admin-input" name="email" type="email" maxLength={120} required placeholder="usuario@aforo.pe" />
                      </div>
                      <div className="admin-field">
                        <label htmlFor="ad-acc-phone">Teléfono (opcional)</label>
                        <input id="ad-acc-phone" className="admin-input" name="phone" type="tel" maxLength={20} placeholder="+51 900 000 000" />
                      </div>
                    </div>
                  </fieldset>

                  <fieldset className="admin-form-section">
                    <legend>Información laboral</legend>
                    <div className="admin-form-grid">
                      <div className="admin-field">
                        <label htmlFor="ad-acc-role">Tipo de cuenta</label>
                        <select id="ad-acc-role" className="admin-select" name="role" defaultValue={modal.defaultRole}>
                          <option value="ORGANIZER">Organizador Studio</option>
                          <option value="GATE_OPERATOR">Operador Access</option>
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
                      <div className="admin-field admin-field--full">
                        <label htmlFor="ad-acc-job">Cargo (opcional)</label>
                        <input id="ad-acc-job" className="admin-input" name="jobTitle" maxLength={80} placeholder="Ej. Gestor de eventos, Jefe de puerta" />
                      </div>
                    </div>
                  </fieldset>

                  <fieldset className="admin-form-section">
                    <legend>Seguridad de la cuenta</legend>
                    <div className="admin-security-notes">
                      <div>
                        <KeyRound size={15} aria-hidden="true" />
                        <span><strong>Contraseña temporal</strong> · Caducidad de 24 horas y cambio obligatorio al iniciar sesión.</span>
                      </div>
                      <div>
                        <Mail size={15} aria-hidden="true" />
                        <span><strong>Verificación de correo</strong> · El correo permanece sin verificar hasta que el usuario lo confirme.</span>
                      </div>
                    </div>
                    <label className="admin-checkbox">
                      <input type="checkbox" name="activateAdministratively" defaultChecked />
                      <span>Activar administrativamente para ingreso inmediato con contraseña temporal.</span>
                    </label>
                  </fieldset>

                  <div className="admin-modal-foot">
                    <button type="button" className="admin-btn admin-btn--secondary" disabled={saving} onClick={() => setModal(null)}>Cancelar</button>
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
                      {saving ? 'Registrando…' : 'Registrar usuario'}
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
                        {activeOrganizations.filter(org=>!modal.account?.organizations?.some(m=>m.id===org.id)).map(org => (
                          <option key={org.id} value={org.id}>{org.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="admin-field">
                      <label htmlFor="ad-inv-name">Nombre</label>
                      <input id="ad-inv-name" defaultValue={modal.account?.name} readOnly={!!modal.account} className="admin-input" name="name" maxLength={100} required />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="ad-inv-role">Rol</label>
                      <select id="ad-inv-role" className="admin-select" name="role" defaultValue={modal.account?"ORGANIZER":"GATE_OPERATOR"}>
                        {!modal.account && <option value="GATE_OPERATOR">Operador de Access</option>}
                        <option value="ORGANIZER">Organizador de Studio</option>
                      </select>
                    </div>
                    <div className="admin-field admin-field--full">
                      <label htmlFor="ad-inv-email">Correo electrónico</label>
                      <input id="ad-inv-email" defaultValue={modal.account?.email} readOnly={!!modal.account} className="admin-input" name="email" type="email" maxLength={120} required />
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

            {modal.kind === 'editAccount' && (() => {
              const nameParts = modal.account.name.trim().split(/\s+/);
              const defaultFirst = modal.account.firstName ?? nameParts[0] ?? '';
              const defaultLast = modal.account.lastName ?? nameParts.slice(1).join(' ');
              return (
              <>
                <div className="admin-modal-head">
                  <h2>Editar perfil y cuenta</h2>
                  <button type="button" className="admin-icon-btn" aria-label="Cerrar" onClick={() => setModal(null)}><X size={15} /></button>
                </div>
                <form className="admin-modal-body" onSubmit={ev => void runEditAccount(ev, modal.account.id)}>
                  <div className="admin-form-grid">
                    <div className="admin-field">
                      <label htmlFor="ad-edit-first">Nombres</label>
                      <input id="ad-edit-first" className="admin-input" name="firstName" maxLength={80} required defaultValue={defaultFirst} />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="ad-edit-last">Apellidos</label>
                      <input id="ad-edit-last" className="admin-input" name="lastName" maxLength={80} defaultValue={defaultLast} />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="ad-edit-doctype">Tipo de documento (opcional)</label>
                      <select id="ad-edit-doctype" className="admin-select" name="documentType" defaultValue={modal.account.documentType ?? ''}>
                        <option value="">Sin cambios / sin documento</option>
                        <option value="DNI">DNI (8 dígitos)</option>
                        <option value="CE">Carné de extranjería</option>
                        <option value="PASAPORTE">Pasaporte</option>
                        <option value="OTRO">Otro</option>
                      </select>
                    </div>
                    <div className="admin-field">
                      <label htmlFor="ad-edit-docnum">Número de documento</label>
                      <input
                        id="ad-edit-docnum"
                        className="admin-input"
                        name="documentNumber"
                        maxLength={24}
                        placeholder={modal.account.documentNumberMasked ? `Actual: ${modal.account.documentNumberMasked}` : 'Opcional'}
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="ad-edit-email">Correo electrónico</label>
                      <input id="ad-edit-email" className="admin-input" name="email" type="email" maxLength={120} required defaultValue={modal.account.email} />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="ad-edit-phone">Teléfono (opcional)</label>
                      <input id="ad-edit-phone" className="admin-input" name="phone" type="tel" maxLength={20} defaultValue={modal.account.phone ?? ''} placeholder="+51 900 000 000" />
                    </div>
                    <div className="admin-field admin-field--full">
                      <label htmlFor="ad-edit-job">Cargo (opcional)</label>
                      <input id="ad-edit-job" className="admin-input" name="jobTitle" maxLength={80} defaultValue={modal.account.jobTitle ?? ''} placeholder="Ej. Gestor de eventos" />
                    </div>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--ad-muted)', margin: 0 }}>
                    Si modificas el correo electrónico, su estado de verificación se reiniciará automáticamente. El número de documento nunca se expone completo en listados ni auditorías.
                  </p>
                  <div className="admin-modal-foot">
                    <button type="button" className="admin-btn admin-btn--secondary" disabled={saving} onClick={() => setModal(null)}>Cancelar</button>
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
                      {saving ? 'Guardando…' : 'Guardar cambios'}
                    </button>
                  </div>
                </form>
              </>
              );
            })()}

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
