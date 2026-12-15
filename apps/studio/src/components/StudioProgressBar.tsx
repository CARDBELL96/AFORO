export interface StudioProgressBarProps {
  active: boolean;
  tone?: 'coral' | 'lime';
  label?: string;
}

export function StudioProgressBar({
  active,
  tone = 'coral',
  label = 'Cargando sección',
}: StudioProgressBarProps) {
  return (
    <div
      className={`studio-progress-track tone-${tone}${active ? ' is-active' : ''}`}
      role="progressbar"
      aria-hidden={!active}
      aria-label={label}
      aria-busy={active}
    >
      <span className="studio-progress-fill" />
    </div>
  );
}
