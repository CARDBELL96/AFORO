import type { LucideIcon } from 'lucide-react';

export type StudioIconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type StudioIconTone = 'default' | 'coral' | 'lime' | 'muted' | 'success' | 'warn' | 'danger' | 'info';

const SIZE_MAP: Record<StudioIconSize, number> = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 20,
  xl: 24,
};

export interface StudioIconProps {
  icon: LucideIcon;
  size?: StudioIconSize;
  tone?: StudioIconTone;
  strokeWidth?: number;
  label?: string;
  className?: string;
}

/**
 * Envoltorio semántico unificado sobre lucide-react para AFORO Studio y Administrador Plus.
 * Estandariza tamaño, grosor de trazo, alineación y accesibilidad (aria-hidden cuando es decorativo).
 */
export function StudioIcon({
  icon: IconComponent,
  size = 'md',
  tone = 'default',
  strokeWidth = 1.85,
  label,
  className = '',
}: StudioIconProps) {
  const decorative = !label;
  return (
    <IconComponent
      size={SIZE_MAP[size]}
      strokeWidth={strokeWidth}
      className={`studio-icon tone-${tone}${className ? ' ' + className : ''}`}
      aria-hidden={decorative ? true : undefined}
      aria-label={label}
      role={decorative ? undefined : 'img'}
    />
  );
}
