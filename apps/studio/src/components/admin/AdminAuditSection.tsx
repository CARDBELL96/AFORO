import { Activity, Download } from 'lucide-react';
import { AdminFilterBar } from './AdminFilterBar';
import { AdminStatusBadge, type AdminBadgeTone } from './AdminStatusBadge';
import { AdminEmptyState, AdminPagination, AdminTableRegion } from './AdminTable';
import { formatFullDate, type ReadableAudit } from '../../pages/admin-helpers';

export interface AdminAuditSectionProps {
  query: string;
  category: string;
  onQueryChange: (next: string) => void;
  onCategoryChange: (next: string) => void;
  onResetFilters: () => void;
  filteredCount: number;
  paged: {
    rows: ReadableAudit[];
    page: number;
    totalPages: number;
    total: number;
  };
  onPageChange: (next: number) => void;
  onExportCsv: () => void;
  onOpenDetail: (id: string) => void;
  categoryTone: (category: ReadableAudit['category']) => AdminBadgeTone;
}

export default function AdminAuditSection({
  query,
  category,
  onQueryChange,
  onCategoryChange,
  onResetFilters,
  filteredCount,
  paged,
  onPageChange,
  onExportCsv,
  onOpenDetail,
  categoryTone,
}: AdminAuditSectionProps) {
  return (
    <section className="admin-panel admin-section-enter">
      <div className="admin-panel-head">
        <div>
          <h2><Activity size={16} aria-hidden="true" /> Registro de auditoría global</h2>
          <p>Eventos administrativos traducidos a lenguaje comprensible con actor y recurso afectado.</p>
        </div>
        <div className="admin-panel-head-actions">
          <button
            type="button"
            className="admin-btn admin-btn--secondary admin-btn--sm"
            disabled={filteredCount === 0}
            onClick={onExportCsv}
          >
            <Download size={14} aria-hidden="true" /> Exportar CSV ({filteredCount})
          </button>
        </div>
      </div>

      <AdminFilterBar
        query={query}
        onQueryChange={onQueryChange}
        placeholder="Buscar por acción, actor o recurso…"
        searchLabel="Buscar en auditoría global"
        hasActiveFilters={Boolean(query.trim()) || category !== 'all'}
        onResetFilters={onResetFilters}
      >
        <select
          className="admin-select"
          aria-label="Filtrar auditoría por categoría"
          value={category}
          onChange={e => onCategoryChange(e.target.value)}
        >
          <option value="all">Todas las categorías</option>
          <option value="Organización">Organización</option>
          <option value="Cuentas">Cuentas</option>
          <option value="Seguridad">Seguridad</option>
          <option value="Permisos">Permisos</option>
        </select>
      </AdminFilterBar>

      {paged.rows.length ? (
        <AdminTableRegion label="Registro de auditoría global">
          <table className="admin-table admin-table--responsive">
            <colgroup>
              <col className="col-category" />
              <col style={{ width: '27%' }} />
              <col style={{ width: '20%' }} />
              <col />
              <col className="col-date" />
            </colgroup>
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
              {paged.rows.map(item => {
                const actorName = item.actorLabel.split(' (')[0];
                return (
                  <tr key={item.id}>
                    <td data-label="Categoría">
                      <AdminStatusBadge tone={categoryTone(item.category)}>{item.category}</AdminStatusBadge>
                    </td>
                    <td data-label="Acción realizada">
                      <button
                        type="button"
                        className="admin-detail-link admin-cell-clamp"
                        title={item.label}
                        onClick={() => onOpenDetail(item.id)}
                      >
                        {item.label}
                      </button>
                    </td>
                    <td data-label="Actor autorizado">
                      <span className="admin-cell-wrap" title={item.actorLabel}>{actorName}</span>
                    </td>
                    <td data-label="Recurso afectado">
                      <span className="admin-cell-clamp" title={item.targetLabel}>{item.targetLabel}</span>
                    </td>
                    <td data-label="Fecha y hora">
                      <span className="admin-cell-date" title={item.at}>{formatFullDate(item.at)}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </AdminTableRegion>
      ) : (
        <AdminEmptyState
          title="No hay registros que coincidan"
          description="Prueba limpiando el buscador o cambiando la categoría."
        />
      )}

      <AdminPagination
        page={paged.page}
        totalPages={paged.totalPages}
        total={paged.total}
        onPageChange={onPageChange}
      />
    </section>
  );
}
