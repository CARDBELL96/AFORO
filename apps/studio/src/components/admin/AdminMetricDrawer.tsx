import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  KeyRound,
  Mail,
  ScanLine,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AdminStatusBadge, type AdminBadgeTone } from './AdminStatusBadge';
import { AdminEmptyState } from './AdminTable';
import {
  operatorOperationalStatus,
  verificationStatusLabel,
  type AdminAccount,
  type AdminOrganization,
} from '../../pages/admin-helpers';

export type AdminMetricKey =
  | 'organizations'
  | 'buyers'
  | 'events'
  | 'organizers'
  | 'operators'
  | 'invitations'
  | 'suspendedOrganizations'
  | 'unassignedOperators'
  | 'pendingPasswordAccounts'
  | 'suspendedAccounts';

export interface MetricEventRow {
  id?: string;
  organizationId: string;
  title: string;
  published: boolean;
  lifecycleStatus?: string;
}

export interface AdminMetricDrawerProps {
  metric: AdminMetricKey;
  busy: boolean;
  error: string;
  directory: readonly AdminOrganization[];
  accounts: readonly AdminAccount[];
  studioAccounts: readonly AdminAccount[];
  accessAccounts: readonly AdminAccount[];
  buyerAccounts: readonly AdminAccount[];
  events: readonly MetricEventRow[];
  publishedEventsCount: number;
  invitationsCount: number;
  onClose: () => void;
  onNavigateDirectory: (target: {
    section: 'organizations' | 'studioAccounts' | 'accessAccounts' | 'buyers' | 'invitations';
    orgStatus?: 'all' | 'active' | 'suspended';
    accStatus?: 'all' | 'active' | 'suspended';
    accVerify?: 'all' | 'verified' | 'admin' | 'unverified';
    query?: string;
  }) => void;
  onOpenAccount: (account: AdminAccount) => void;
  onOpenOrg: (org: AdminOrganization) => void;
}

interface SummaryStat {
  label: string;
  value: number;
  tone?: AdminBadgeTone;
}

interface DetailRow {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  badgeTone: AdminBadgeTone;
  onClick?: () => void;
}

export default function AdminMetricDrawer({
  metric,
  busy,
  error,
  directory,
  accounts,
  studioAccounts,
  accessAccounts,
  buyerAccounts,
  events,
  publishedEventsCount,
  invitationsCount,
  onClose,
  onNavigateDirectory,
  onOpenAccount,
  onOpenOrg,
}: AdminMetricDrawerProps) {
  const headingId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [subFilter, setSubFilter] = useState<'all' | 'primary' | 'secondary'>('all');

  useEffect(() => {
    setSubFilter('all');
    closeRef.current?.focus();
  }, [metric]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const orgNameById = useMemo(
    () => new Map(directory.map(o => [o.id, o.name])),
    [directory],
  );

  const view = useMemo(() => {
    const activeOrgs = directory.filter(o => !o.suspended);
    const suspendedOrgs = directory.filter(o => o.suspended);
    const verifiedBuyers = buyerAccounts.filter(a => a.verified);
    const unverifiedBuyers = buyerAccounts.filter(a => !a.verified);
    const activeOrganizers = studioAccounts.filter(a => !a.suspended);
    const activeOperators = accessAccounts.filter(a => !a.suspended);
    const unassignedOps = activeOperators.filter(a => (a.assignments?.length ?? 0) === 0);
    const assignedOps = activeOperators.filter(a => (a.assignments?.length ?? 0) > 0);
    const pendingPwd = accounts.filter(a => !a.suspended && Boolean(a.mustChangePassword));
    const suspendedAccs = accounts.filter(a => a.suspended);

    let title = '';
    let categoryClass = 'cat-neutral';
    let icon = <Building2 size={17} aria-hidden="true" />;
    let stats: SummaryStat[] = [];
    let filterLabels: [string, string, string] | null = null;
    let rows: DetailRow[] = [];
    let ctaLabel = '';
    let ctaAction: (() => void) | null = null;

    switch (metric) {
      case 'organizations': {
        title = 'Organizaciones';
        categoryClass = 'cat-orgs';
        icon = <Building2 size={17} aria-hidden="true" />;
        stats = [
          { label: 'Activas', value: activeOrgs.length, tone: 'active' },
          { label: 'Suspendidas', value: suspendedOrgs.length, tone: suspendedOrgs.length > 0 ? 'suspended' : 'neutral' },
        ];
        filterLabels = ['Todas', 'Activas', 'Suspendidas'];
        const list = subFilter === 'primary' ? activeOrgs : subFilter === 'secondary' ? suspendedOrgs : directory;
        rows = list.slice(0, 8).map(org => ({
          id: org.id,
          title: org.name,
          subtitle: `${org.owners.length} ${org.owners.length === 1 ? 'propietario' : 'propietarios'}`,
          badgeText: org.suspended ? 'Suspendida' : 'Activa',
          badgeTone: org.suspended ? 'suspended' : 'active',
          onClick: () => onOpenOrg(org),
        }));
        ctaLabel = subFilter === 'primary'
          ? 'Ir a organizaciones activas'
          : subFilter === 'secondary'
            ? 'Ir a organizaciones suspendidas'
            : 'Directorio de organizaciones';
        ctaAction = () => onNavigateDirectory({
          section: 'organizations',
          orgStatus: subFilter === 'primary' ? 'active' : subFilter === 'secondary' ? 'suspended' : 'all',
        });
        break;
      }

      case 'buyers': {
        title = 'Compradores';
        categoryClass = 'cat-buyers';
        icon = <Users size={17} aria-hidden="true" />;
        stats = [
          { label: 'Con correo verificado', value: verifiedBuyers.length, tone: 'active' },
          { label: 'Sin verificar', value: unverifiedBuyers.length, tone: unverifiedBuyers.length > 0 ? 'warn' : 'neutral' },
        ];
        filterLabels = ['Todos', 'Verificados', 'Sin verificar'];
        const list = subFilter === 'primary' ? verifiedBuyers : subFilter === 'secondary' ? unverifiedBuyers : buyerAccounts;
        rows = list.slice(0, 8).map(acc => {
          const ver = verificationStatusLabel(acc);
          return {
            id: acc.id,
            title: acc.name,
            subtitle: acc.email,
            badgeText: acc.suspended ? 'Suspendida' : ver.text,
            badgeTone: acc.suspended ? 'suspended' : ver.tone,
            onClick: () => onOpenAccount(acc),
          };
        });
        ctaLabel = subFilter === 'primary'
          ? 'Ir a compradores verificados'
          : subFilter === 'secondary'
            ? 'Ir a compradores sin verificar'
            : 'Directorio de compradores';
        ctaAction = () => onNavigateDirectory({
          section: 'buyers',
          accStatus: 'all',
          accVerify: subFilter === 'primary' ? 'verified' : subFilter === 'secondary' ? 'unverified' : 'all',
        });
        break;
      }

      case 'events': {
        title = 'Eventos publicados';
        categoryClass = 'cat-events';
        icon = <Calendar size={17} aria-hidden="true" />;
        const recentPublished = events.filter(e => e.published);
        const recentDrafts = events.filter(e => !e.published);
        stats = [
          { label: 'Publicados en cartelera', value: publishedEventsCount, tone: 'active' },
          { label: 'Borradores recientes', value: recentDrafts.length, tone: 'neutral' },
        ];
        filterLabels = ['Recientes', 'Publicados', 'Borradores'];
        const list = subFilter === 'primary' ? recentPublished : subFilter === 'secondary' ? recentDrafts : events;
        rows = list.slice(0, 8).map((ev, idx) => ({
          id: ev.id ?? `${ev.organizationId}-${idx}`,
          title: ev.title,
          subtitle: orgNameById.get(ev.organizationId) ?? 'Organización',
          badgeText: ev.published ? 'Publicado' : 'Borrador',
          badgeTone: ev.published ? 'active' : 'neutral',
        }));
        ctaLabel = 'Ver organizaciones del directorio';
        ctaAction = () => onNavigateDirectory({ section: 'organizations', orgStatus: 'all' });
        break;
      }

      case 'organizers': {
        title = 'Organizadores';
        categoryClass = 'cat-organizers';
        icon = <UserCheck size={17} aria-hidden="true" />;
        const admins = studioAccounts.filter(a => a.admin);
        stats = [
          { label: 'Activos en Studio', value: activeOrganizers.length, tone: 'active' },
          { label: 'Administradores Plus', value: admins.length, tone: 'info' },
        ];
        filterLabels = ['Todos', 'Activos', 'Suspendidos'];
        const list = subFilter === 'primary'
          ? activeOrganizers
          : subFilter === 'secondary'
            ? studioAccounts.filter(a => a.suspended)
            : studioAccounts;
        rows = list.slice(0, 8).map(acc => ({
          id: acc.id,
          title: acc.name,
          subtitle: acc.email,
          badgeText: acc.suspended ? 'Suspendida' : acc.admin ? 'Admin Plus' : 'Activa',
          badgeTone: acc.suspended ? 'suspended' : acc.admin ? 'info' : 'active',
          onClick: () => onOpenAccount(acc),
        }));
        ctaLabel = 'Ir a Cuentas Studio';
        ctaAction = () => onNavigateDirectory({
          section: 'studioAccounts',
          accStatus: subFilter === 'primary' ? 'active' : subFilter === 'secondary' ? 'suspended' : 'all',
          accVerify: 'all',
        });
        break;
      }

      case 'operators': {
        title = 'Operadores';
        categoryClass = 'cat-operators';
        icon = <ScanLine size={17} aria-hidden="true" />;
        stats = [
          { label: 'Con asignaciones', value: assignedOps.length, tone: 'active' },
          { label: 'Sin asignación', value: unassignedOps.length, tone: unassignedOps.length > 0 ? 'warn' : 'neutral' },
        ];
        filterLabels = ['Todos', 'Con puesto', 'Sin asignación'];
        const list = subFilter === 'primary' ? assignedOps : subFilter === 'secondary' ? unassignedOps : accessAccounts;
        rows = list.slice(0, 8).map(acc => {
          const st = operatorOperationalStatus(acc);
          return {
            id: acc.id,
            title: acc.name,
            subtitle: `${acc.email} · ${acc.assignments?.length ?? 0} puestos`,
            badgeText: st.text,
            badgeTone: st.tone,
            onClick: () => onOpenAccount(acc),
          };
        });
        ctaLabel = 'Ir a Cuentas Access';
        ctaAction = () => onNavigateDirectory({ section: 'accessAccounts', accStatus: 'active', accVerify: 'all' });
        break;
      }

      case 'invitations': {
        title = 'Invitaciones';
        categoryClass = 'cat-neutral';
        icon = <Mail size={17} aria-hidden="true" />;
        stats = [
          { label: 'Pendientes vigentes', value: invitationsCount, tone: invitationsCount > 0 ? 'info' : 'neutral' },
          { label: 'Organizaciones habilitadas', value: activeOrgs.length, tone: 'active' },
        ];
        rows = activeOrgs.slice(0, 6).map(org => ({
          id: org.id,
          title: org.name,
          subtitle: 'Habilitada para recibir enlaces privados de incorporación',
          badgeText: 'Activa',
          badgeTone: 'active',
          onClick: () => onOpenOrg(org),
        }));
        ctaLabel = 'Ir a Invitaciones';
        ctaAction = () => onNavigateDirectory({ section: 'invitations' });
        break;
      }

      case 'suspendedOrganizations': {
        title = 'Organizaciones suspendidas';
        categoryClass = 'cat-danger';
        icon = <ShieldAlert size={17} aria-hidden="true" />;
        stats = [
          { label: 'Suspendidas', value: suspendedOrgs.length, tone: suspendedOrgs.length > 0 ? 'suspended' : 'neutral' },
          { label: 'Total registradas', value: directory.length, tone: 'neutral' },
        ];
        rows = suspendedOrgs.slice(0, 8).map(org => ({
          id: org.id,
          title: org.name,
          subtitle: `${org.owners.length} ${org.owners.length === 1 ? 'propietario' : 'propietarios'} · Operación pausada`,
          badgeText: 'Suspendida',
          badgeTone: 'suspended',
          onClick: () => onOpenOrg(org),
        }));
        ctaLabel = 'Ver organizaciones suspendidas';
        ctaAction = () => onNavigateDirectory({ section: 'organizations', orgStatus: 'suspended' });
        break;
      }

      case 'unassignedOperators': {
        title = 'Operadores sin asignación';
        categoryClass = 'cat-warn';
        icon = <ScanLine size={17} aria-hidden="true" />;
        stats = [
          { label: 'Sin puestos asignados', value: unassignedOps.length, tone: unassignedOps.length > 0 ? 'warn' : 'neutral' },
          { label: 'Operadores activos', value: activeOperators.length, tone: 'active' },
        ];
        rows = unassignedOps.slice(0, 8).map(acc => ({
          id: acc.id,
          title: acc.name,
          subtitle: acc.email,
          badgeText: 'Sin asignación',
          badgeTone: 'warn',
          onClick: () => onOpenAccount(acc),
        }));
        ctaLabel = 'Gestionar en Cuentas Access';
        ctaAction = () => onNavigateDirectory({ section: 'accessAccounts', accStatus: 'active', accVerify: 'all' });
        break;
      }

      case 'pendingPasswordAccounts': {
        title = 'Cambio de clave pendiente';
        categoryClass = 'cat-warn';
        icon = <KeyRound size={17} aria-hidden="true" />;
        const studioPending = pendingPwd.filter(a => a.admin || a.roles.includes('ORGANIZER'));
        const accessPending = pendingPwd.filter(a => a.roles.includes('GATE_OPERATOR'));
        stats = [
          { label: 'En Studio', value: studioPending.length, tone: studioPending.length > 0 ? 'warn' : 'neutral' },
          { label: 'En Access', value: accessPending.length, tone: accessPending.length > 0 ? 'warn' : 'neutral' },
        ];
        rows = pendingPwd.slice(0, 8).map(acc => ({
          id: acc.id,
          title: acc.name,
          subtitle: acc.email,
          badgeText: 'Clave pendiente',
          badgeTone: 'warn',
          onClick: () => onOpenAccount(acc),
        }));
        ctaLabel = studioPending.length >= accessPending.length ? 'Revisar en Cuentas Studio' : 'Revisar en Cuentas Access';
        ctaAction = () => onNavigateDirectory({
          section: studioPending.length >= accessPending.length ? 'studioAccounts' : 'accessAccounts',
          accStatus: 'active',
          accVerify: 'all',
        });
        break;
      }

      case 'suspendedAccounts': {
        title = 'Cuentas suspendidas';
        categoryClass = 'cat-danger';
        icon = <ShieldAlert size={17} aria-hidden="true" />;
        const studioSusp = suspendedAccs.filter(a => a.admin || a.roles.includes('ORGANIZER'));
        const accessSusp = suspendedAccs.filter(a => a.roles.includes('GATE_OPERATOR'));
        const buyersSusp = suspendedAccs.filter(a => !a.admin && !a.roles.includes('ORGANIZER') && !a.roles.includes('GATE_OPERATOR'));
        stats = [
          { label: 'Compradores', value: buyersSusp.length, tone: buyersSusp.length > 0 ? 'suspended' : 'neutral' },
          { label: 'Studio / Access', value: studioSusp.length + accessSusp.length, tone: studioSusp.length + accessSusp.length > 0 ? 'suspended' : 'neutral' },
        ];
        rows = suspendedAccs.slice(0, 8).map(acc => ({
          id: acc.id,
          title: acc.name,
          subtitle: acc.email,
          badgeText: 'Suspendida',
          badgeTone: 'suspended',
          onClick: () => onOpenAccount(acc),
        }));
        const targetSection = buyersSusp.length >= studioSusp.length + accessSusp.length
          ? 'buyers'
          : studioSusp.length >= accessSusp.length
            ? 'studioAccounts'
            : 'accessAccounts';
        ctaLabel = targetSection === 'buyers'
          ? 'Ver compradores suspendidos'
          : targetSection === 'studioAccounts'
            ? 'Ver cuentas Studio suspendidas'
            : 'Ver cuentas Access suspendidas';
        ctaAction = () => onNavigateDirectory({ section: targetSection, accStatus: 'suspended', accVerify: 'all' });
        break;
      }
    }

    return { title, categoryClass, icon, stats, filterLabels, rows, ctaLabel, ctaAction };
  }, [
    metric,
    subFilter,
    directory,
    accounts,
    studioAccounts,
    accessAccounts,
    buyerAccounts,
    events,
    publishedEventsCount,
    invitationsCount,
    orgNameById,
    onNavigateDirectory,
    onOpenAccount,
    onOpenOrg,
  ]);

  return (
    <section
      className={`admin-metric-drawer ${view.categoryClass}`}
      aria-labelledby={headingId}
      role="region"
    >
      <header className="admin-metric-drawer-head">
        <div className="admin-metric-drawer-title">
          <span className={`admin-kpi-icon ${view.categoryClass}`}>{view.icon}</span>
          <h3 id={headingId}>{view.title}</h3>
        </div>
        <button
          ref={closeRef}
          type="button"
          className="admin-icon-btn"
          aria-label={`Cerrar detalle de ${view.title}`}
          onClick={onClose}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </header>

      {error ? (
        <div className="admin-banner is-error" role="alert">
          <span>No se pudo actualizar el indicador: {error}</span>
        </div>
      ) : busy ? (
        <div className="admin-skeleton-stack" aria-busy="true" aria-label="Cargando detalle del indicador">
          <div className="admin-skeleton admin-skeleton--row" />
          <div className="admin-skeleton admin-skeleton--row" />
          <div className="admin-skeleton admin-skeleton--row" />
        </div>
      ) : (
        <>
          <dl className="admin-metric-breakdown">
            {view.stats.map(stat => (
              <div key={stat.label} className="admin-metric-breakdown-row">
                <dt>{stat.label}</dt>
                <dd className={stat.tone ? `tone-${stat.tone}` : ''}>{stat.value}</dd>
              </div>
            ))}
          </dl>

          {view.filterLabels && (
            <div className="admin-metric-filters" role="group" aria-label={`Filtrar ${view.title}`}>
              {(['all', 'primary', 'secondary'] as const).map((key, idx) => (
                <button
                  key={key}
                  type="button"
                  className="admin-metric-filter-btn"
                  aria-pressed={subFilter === key}
                  onClick={() => setSubFilter(key)}
                >
                  {view.filterLabels![idx]}
                </button>
              ))}
            </div>
          )}

          {view.rows.length ? (
            <ul className="admin-metric-list">
              {view.rows.map(row => (
                <li key={row.id} className="admin-metric-list-item">
                  <div className="admin-feed-body">
                    {row.onClick ? (
                      <button
                        type="button"
                        className="admin-detail-link admin-feed-title"
                        title={row.title}
                        onClick={row.onClick}
                      >
                        {row.title}
                      </button>
                    ) : (
                      <strong className="admin-feed-title" title={row.title}>{row.title}</strong>
                    )}
                    <span className="admin-feed-meta" title={row.subtitle}>{row.subtitle}</span>
                  </div>
                  <AdminStatusBadge tone={row.badgeTone} dot={row.badgeTone === 'active'}>
                    {row.badgeText}
                  </AdminStatusBadge>
                </li>
              ))}
            </ul>
          ) : (
            <AdminEmptyState
              title="Sin registros en este criterio"
              description="No hay elementos que coincidan con el filtro seleccionado actualmente."
            />
          )}

          {view.ctaAction && (
            <footer className="admin-metric-drawer-foot">
              <button
                type="button"
                className="admin-metric-cta"
                onClick={view.ctaAction}
              >
                <span>{view.ctaLabel}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </footer>
          )}
        </>
      )}
    </section>
  );
}
