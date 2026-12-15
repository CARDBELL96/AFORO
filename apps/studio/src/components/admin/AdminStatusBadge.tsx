import type { ReactNode } from 'react';

export type AdminBadgeTone = 'active' | 'suspended' | 'warn' | 'neutral' | 'info';

export interface AdminStatusBadgeProps {
  tone?: AdminBadgeTone;
  dot?: boolean;
  children: ReactNode;
  title?: string;
}

export function AdminStatusBadge({ tone = 'neutral', dot = false, children, title }: AdminStatusBadgeProps) {
  return (
    <span className={`admin-badge admin-badge--${tone}`} title={title}>
      {dot && <span className="admin-badge-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}
