import type { ReactNode } from 'react';
import { SearchX, ChevronLeft, ChevronRight } from 'lucide-react';

export interface AdminTableRegionProps {
  label: string;
  className?: string;
  children: ReactNode;
}

export function AdminTableRegion({ label, className = '', children }: AdminTableRegionProps) {
  return (
    <div
      className={`admin-table-wrap${className ? ` ${className}` : ''}`}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      {children}
    </div>
  );
}

export interface AdminEmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function AdminEmptyState({ title, description, action }: AdminEmptyStateProps) {
  return (
    <div className="admin-empty" role="status">
      <SearchX size={22} aria-hidden/><strong>{title}</strong>
      <span>{description}</span>
      {action}
    </div>
  );
}

export interface AdminPaginationProps {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (next: number) => void;
}

export function AdminPagination({ page, totalPages, total, onPageChange }: AdminPaginationProps) {
  return (
    <div className="admin-pagination">
      <span className="admin-pagination-meta">
        {total === 0
          ? '0 registros'
          : `Página ${page} de ${totalPages} · ${total} ${total === 1 ? 'registro' : 'registros'}`}
      </span>
      <div className="admin-row-actions">
        <button
          type="button"
          className="admin-btn admin-btn--secondary admin-btn--sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft size={14} aria-hidden="true" /> Anterior
        </button>
        <button
          type="button"
          className="admin-btn admin-btn--secondary admin-btn--sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Siguiente <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
