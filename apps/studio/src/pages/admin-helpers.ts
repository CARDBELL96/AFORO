export interface AdminOrganization {
  id: string;
  name: string;
  suspended: boolean;
  owners: string[];
}

export interface AdminAssignment {
  id: string;
  organizationId: string;
  eventId: string;
  eventName?: string;
  gate: string;
  sectorId: string;
}

export type AdminDocumentType = 'DNI' | 'CE' | 'PASAPORTE' | 'OTRO';

export interface AdminAccount {
  id: string;
  name: string;
  firstName?: string | null;
  lastName?: string | null;
  email: string;
  phone?: string | null;
  jobTitle?: string | null;
  avatar?: string | null;
  documentType?: AdminDocumentType | null;
  documentNumberMasked?: string | null;
  hasDocument?: boolean;
  suspended: boolean;
  verified?: boolean;
  administrativelyActivated?: boolean;
  mustChangePassword?: boolean;
  admin: boolean;
  roles: string[];
  organizations?: { id: string; name: string; role: string }[];
  assignments?: AdminAssignment[];
}

export interface AdminAuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  at: string;
}

export interface AdminIntegrationItem {
  status: string;
  label: string;
}

export interface AdminIntegrationsStatus {
  database: AdminIntegrationItem;
  cache: AdminIntegrationItem;
  mail: AdminIntegrationItem;
  payments: AdminIntegrationItem;
  intelligence: AdminIntegrationItem;
  policies: {
    environment: 'production' | 'development';
    allowUnverifiedBuyers: boolean;
    demoAuth: boolean;
  };
}

export type AccountSegment = 'studio' | 'access' | 'buyers';

export function filterAccountsBySegment(accounts: readonly AdminAccount[], segment: AccountSegment): AdminAccount[] {
  if (segment === 'studio') {
    return accounts.filter(a => a.admin || a.roles.includes('ORGANIZER'));
  }
  if (segment === 'access') {
    return accounts.filter(a => a.roles.includes('GATE_OPERATOR'));
  }
  return accounts.filter(a => !a.admin && !a.roles.includes('ORGANIZER') && !a.roles.includes('GATE_OPERATOR'));
}

export function paginate<T>(items: readonly T[], page: number, pageSize: number): {
  rows: T[];
  page: number;
  totalPages: number;
  total: number;
} {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    rows: items.slice(start, start + pageSize),
    page: safePage,
    totalPages,
    total,
  };
}

export interface ReadableAudit {
  id: string;
  label: string;
  category: 'Organización' | 'Cuentas' | 'Seguridad' | 'Permisos';
  actorLabel: string;
  targetLabel: string;
  at: string;
}

const ACTION_MAP: Record<string, { label: string; category: ReadableAudit['category'] }> = {
  createOrganization: { label: 'Creación de organización', category: 'Organización' },
  renameOrganization: { label: 'Renombrado de organización', category: 'Organización' },
  suspendOrganization: { label: 'Suspensión de organización', category: 'Organización' },
  resumeOrganization: { label: 'Reactivación de organización', category: 'Organización' },
  suspendAccount: { label: 'Suspensión de cuenta', category: 'Cuentas' },
  resumeAccount: { label: 'Reactivación de cuenta', category: 'Cuentas' },
  revokeSessions: { label: 'Revocación de sesiones activas', category: 'Seguridad' },
  resetTemporaryPassword: { label: 'Generación de contraseña provisional', category: 'Seguridad' },
  updateManagedAccount: { label: 'Edición administrativa de cuenta', category: 'Cuentas' },
  deleteManagedAccount: { label: 'Baja segura de cuenta', category: 'Cuentas' },
  deleteOrganization: { label: 'Eliminación de organización', category: 'Organización' },
  addOwner: { label: 'Asignación de propietario', category: 'Permisos' },
  removeOwner: { label: 'Retiro de propietario', category: 'Permisos' },
  grantAdmin: { label: 'Concesión de Administrador Plus', category: 'Permisos' },
  revokeAdmin: { label: 'Retiro de Administrador Plus', category: 'Permisos' },
};

export function describeAuditEntry(
  entry: AdminAuditEntry,
  accounts: readonly AdminAccount[],
  organizations: readonly AdminOrganization[],
): ReadableAudit {
  const accountById = new Map(accounts.map(a => [a.id, `${a.name} (${a.email})`]));
  const orgById = new Map(organizations.map(o => [o.id, o.name]));

  const parts = entry.action.split(':');
  const baseAction = parts[0] ?? entry.action;

  let label = ACTION_MAP[baseAction]?.label ?? 'Operación administrativa';
  let category: ReadableAudit['category'] = ACTION_MAP[baseAction]?.category ?? 'Seguridad';

  if (baseAction === 'createManagedAccount') {
    const roleLabel = parts[1] === 'ORGANIZER' ? 'Organizador Studio' : parts[1] === 'GATE_OPERATOR' ? 'Operador Access' : 'Cuenta';
    const orgName = parts[2] ? orgById.get(parts[2]) : undefined;
    label = orgName ? `Alta directa (${roleLabel}) en ${orgName}` : `Alta directa (${roleLabel})`;
    category = 'Cuentas';
  } else if ((baseAction === 'addOwner' || baseAction === 'removeOwner') && parts[1]) {
    const orgName = orgById.get(parts[1]);
    if (orgName) label = `${label} · ${orgName}`;
  }

  const actorLabel = accountById.get(entry.actor) ?? 'Administrador autorizado';
  const targetLabel = accountById.get(entry.target) ?? orgById.get(entry.target) ?? 'Recurso del sistema';

  return {
    id: entry.id,
    label,
    category,
    actorLabel,
    targetLabel,
    at: entry.at,
  };
}

export function verificationStatusLabel(account: AdminAccount): { text: string; tone: 'active' | 'warn' | 'neutral' } {
  if (account.verified) return { text: 'Correo verificado', tone: 'active' };
  if (/(?:\.example|@aforo\.example)$/i.test(account.email)) {
    return {
      text: account.administrativelyActivated ? 'Activada adm. · Sin buzón real' : 'Identificador académico sin buzón',
      tone: 'warn',
    };
  }
  if (account.administrativelyActivated) return { text: 'Activada adm. (sin verificar)', tone: 'warn' };
  return { text: 'Sin verificar', tone: 'neutral' };
}

export function operatorOperationalStatus(account: AdminAccount): { text: string; tone: 'active' | 'warn' | 'suspended' } {
  if (account.suspended) return { text: 'Suspendida', tone: 'suspended' };
  const count = account.assignments?.length ?? 0;
  if (count > 0) return { text: 'Activo con asignaciones', tone: 'active' };
  return { text: 'Activo sin asignaciones', tone: 'warn' };
}

export interface AdminHealthIndicators {
  buyersTotal: number;
  buyersVerified: number;
  unassignedOperators: number;
  pendingPasswordAccounts: number;
  suspendedAccounts: number;
  suspendedOrganizations: number;
}

export function computeAdminHealthIndicators(
  accounts: readonly AdminAccount[],
  organizations: readonly AdminOrganization[],
): AdminHealthIndicators {
  const buyers = filterAccountsBySegment(accounts, 'buyers');
  const operators = filterAccountsBySegment(accounts, 'access');
  return {
    buyersTotal: buyers.length,
    buyersVerified: buyers.filter(a => a.verified).length,
    unassignedOperators: operators.filter(a => !a.suspended && (a.assignments?.length ?? 0) === 0).length,
    pendingPasswordAccounts: accounts.filter(a => !a.suspended && Boolean(a.mustChangePassword)).length,
    suspendedAccounts: accounts.filter(a => a.suspended).length,
    suspendedOrganizations: organizations.filter(o => o.suspended).length,
  };
}

function sanitizeCsvCell(value: string): string {
  const normalized = String(value ?? '').replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(normalized) ? `'${normalized}` : normalized;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildAuditCsv(entries: readonly ReadableAudit[]): string {
  const header = ['ID', 'Categoría', 'Acción', 'Actor autorizado', 'Recurso afectado', 'Fecha ISO', 'Fecha local (es-PE)'];
  const lines = [header.map(sanitizeCsvCell).join(',')];
  for (const item of entries) {
    const localDate = formatFullDate(item.at);
    lines.push([
      item.id,
      item.category,
      item.label,
      item.actorLabel,
      item.targetLabel,
      item.at,
      localDate,
    ].map(sanitizeCsvCell).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

export function formatCompactDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short' }).format(date);
}

export function formatFullDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
