import { Server, Settings, ShieldCheck } from 'lucide-react';
import { AdminStatusBadge, type AdminBadgeTone } from './AdminStatusBadge';
import type { AdminIntegrationsStatus } from '../../pages/admin-helpers';

export interface AdminSettingsSectionProps {
  name: string;
  email?: string;
  integrations?: AdminIntegrationsStatus;
  onProfile: () => void;
  onSwitchAccount: () => void;
  onExit: () => void;
  integrationBadge: (status?: string) => { text: string; tone: AdminBadgeTone };
}

export default function AdminSettingsSection({
  name,
  email,
  integrations,
  onProfile,
  onSwitchAccount,
  onExit,
  integrationBadge,
}: AdminSettingsSectionProps) {
  return (
    <div className="admin-split admin-split--equal admin-section-enter">
      <section className="admin-panel">
        <div className="admin-panel-head">
          <div>
            <h2><ShieldCheck size={16} aria-hidden="true" /> Sesión de Administrador Plus</h2>
            <p>Estás operando con privilegios globales sobre organizaciones y cuentas.</p>
          </div>
        </div>
        <div className="admin-settings-list">
          <div className="admin-settings-row">
            <div className="admin-settings-copy">
              <strong>Mi perfil</strong>
              <span>{name}{email ? ` · ${email}` : ''}</span>
            </div>
            <div className="admin-settings-control">
              <AdminStatusBadge tone="active" dot>Administrador Plus</AdminStatusBadge>
            </div>
          </div>
          <div className="admin-settings-row">
            <div className="admin-settings-copy">
              <strong>Perfil y contraseña</strong>
              <span>Actualiza tu nombre, teléfono, fotografía o contraseña personal.</span>
            </div>
            <div className="admin-settings-control">
              <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={onProfile}>
                Abrir mi perfil
              </button>
            </div>
          </div>
          <div className="admin-settings-row">
            <div className="admin-settings-copy">
              <strong>Seguridad y sesiones</strong>
              <span>Cambia a otra cuenta autorizada o cierra la sesión actual.</span>
            </div>
            <div className="admin-settings-control">
              <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={onSwitchAccount}>
                Cambiar cuenta
              </button>
              <button type="button" className="admin-btn admin-btn--danger admin-btn--sm" onClick={onExit}>
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-head">
          <div>
            <h2><Settings size={16} aria-hidden="true" /> Configuración de plataforma</h2>
            <p>Políticas vigentes y salvaguardas activas en API Core.</p>
          </div>
        </div>
        <div className="admin-settings-list">
          <div className="admin-settings-row">
            <div className="admin-settings-copy">
              <strong>Entorno de ejecución</strong>
              <span>
                {integrations?.policies.environment === 'production'
                  ? 'Despliegue productivo académico controlado; las operaciones demostrativas no representan venta oficial.'
                  : 'Entorno de desarrollo / validación local; las operaciones demostrativas no representan venta oficial.'}
              </span>
            </div>
            <div className="admin-settings-control">
              <AdminStatusBadge tone={integrations?.policies.environment === 'production' ? 'info' : 'warn'}>
                {integrations?.policies.environment === 'production' ? 'Producción' : 'Modo académico'}
              </AdminStatusBadge>
            </div>
          </div>
          <div className="admin-settings-row">
            <div className="admin-settings-copy">
              <strong>Políticas administrativas</strong>
              <span>Los compradores sin verificar no pueden acceder a Studio, Access ni Administrador Plus, y las contraseñas temporales caducan a las 24 h con cambio obligatorio.</span>
            </div>
            <div className="admin-settings-control">
              <AdminStatusBadge tone="active" dot>Activo</AdminStatusBadge>
            </div>
          </div>
          <div className="admin-settings-row">
            <div className="admin-settings-copy">
              <strong>Protección del último Administrador Plus</strong>
              <span>El backend impide suspender o revocar al último administrador global activo o al último propietario de una organización.</span>
            </div>
            <div className="admin-settings-control">
              <AdminStatusBadge tone="active" dot>Aplicada</AdminStatusBadge>
            </div>
          </div>
        </div>
      </section>

      <section className="admin-panel" style={{ gridColumn: '1 / -1' }}>
        <div className="admin-panel-head">
          <div>
            <h2><Server size={16} aria-hidden="true" /> Estado real de integraciones</h2>
            <p>Estado reportado por API Core en tiempo de ejecución sin exponer credenciales ni secretos.</p>
          </div>
        </div>
        <div className="admin-settings-list">
          {([
            {
              key: 'database',
              title: 'Persistencia transaccional',
              item: integrations?.database,
              fallback: 'Estado no reportado por el servidor en esta sesión.',
            },
            {
              key: 'cache',
              title: 'Caché auxiliar y temporizadores (Redis)',
              item: integrations?.cache,
              fallback: 'Estado no reportado por el servidor en esta sesión.',
            },
            {
              key: 'mail',
              title: 'Correo transaccional e invitaciones',
              item: integrations?.mail,
              fallback: 'Estado no reportado por el servidor en esta sesión.',
            },
            {
              key: 'payments',
              title: 'Pasarela de pagos',
              item: integrations?.payments,
              fallback: 'Estado no reportado por el servidor en esta sesión.',
            },
            {
              key: 'intelligence',
              title: 'AFORO Intelligence (asistencia IA)',
              item: integrations?.intelligence,
              fallback: 'Estado no reportado por el servidor en esta sesión.',
            },
          ] as const).map(row => {
            const badge = integrationBadge(row.item?.status);
            return (
              <div className="admin-settings-row" key={row.key}>
                <div className="admin-settings-copy">
                  <strong>{row.title}</strong>
                  <span>{row.item?.label ?? row.fallback}</span>
                </div>
                <div className="admin-settings-control">
                  <AdminStatusBadge tone={badge.tone} dot={badge.tone === 'active'}>
                    {badge.text}
                  </AdminStatusBadge>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
