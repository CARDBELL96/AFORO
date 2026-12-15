import type { ReactNode } from 'react';
import { Search, X } from 'lucide-react';

export interface AdminFilterBarProps {
  query: string;
  onQueryChange: (next: string) => void;
  placeholder: string;
  searchLabel?: string;
  children?: ReactNode;
  actions?: ReactNode;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
}

export function AdminFilterBar({
  query,
  onQueryChange,
  placeholder,
  searchLabel = 'Buscar registros',
  children,
  actions,
  hasActiveFilters = false,
  onResetFilters,
}: AdminFilterBarProps) {
  return (
    <div className="admin-toolbar" role="search" aria-label={searchLabel}>
      <div className="admin-toolbar-filters">
        <div className="admin-search">
          <Search size={15} aria-hidden="true" />
          <input
            className="admin-input"
            type="search"
            aria-label={searchLabel}
            placeholder={placeholder}
            value={query}
            onChange={e => onQueryChange(e.target.value)}
          />
        </div>
        {children}
        {hasActiveFilters && onResetFilters && (
          <button
            type="button"
            className="admin-btn admin-btn--ghost admin-btn--sm"
            onClick={onResetFilters}
          >
            <X size={14} aria-hidden="true" /> Limpiar filtros
          </button>
        )}
      </div>
      {actions && <div className="admin-toolbar-actions">{actions}</div>}
    </div>
  );
}
