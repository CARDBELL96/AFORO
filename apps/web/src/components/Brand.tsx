import { Link } from '../router';

export type BrandTone = 'brand' | 'dark' | 'light';

/** Isotipo oficial aforo: cinco ondas sonoras musicales con soporte de carga animada. */
export function PulseGlyph({
  className = '',
  size = 28,
  loading = false,
  tone = 'brand',
}: {
  className?: string;
  size?: number;
  loading?: boolean;
  tone?: BrandTone;
}) {
  const height = Math.round(size * 0.78);
  return (
    <svg
      className={`aforo-mark ${loading ? 'is-loading' : ''} ${className}`.trim()}
      data-brand-tone={tone}
      data-loading={loading ? 'true' : undefined}
      width={size}
      height={height}
      viewBox="0 0 46 36"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="aforo-mark__bar aforo-mark__bar--1" x="2" y="11" width="5" height="14" rx="2.5" fill="currentColor" />
      <rect className="aforo-mark__bar aforo-mark__bar--2" x="11" y="5" width="5" height="26" rx="2.5" fill="currentColor" />
      <rect className="aforo-mark__bar aforo-mark__bar--3" x="20.5" y="1" width="5" height="34" rx="2.5" fill="currentColor" />
      <rect className="aforo-mark__bar aforo-mark__bar--4" x="30" y="6" width="5" height="24" rx="2.5" fill="currentColor" />
      <rect className="aforo-mark__bar aforo-mark__bar--5" x="39" y="12" width="5" height="12" rx="2.5" fill="currentColor" />
    </svg>
  );
}

/** Isotipo oficial aforo discover: brújula musical para compradores. */
export function DiscoverMark({
  className = '',
  size = 22,
  loading = false,
}: {
  className?: string;
  size?: number;
  loading?: boolean;
}) {
  return (
    <svg
      className={`aforo-discover-mark ${loading ? 'is-loading' : ''} ${className}`.trim()}
      data-loading={loading ? 'true' : undefined}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="16" cy="16" r="13" stroke="currentColor" strokeWidth="2.4" />
      <path
        className="aforo-discover-mark__needle"
        d="M21.4 10.6L18.2 18.2L10.6 21.4L13.8 13.8L21.4 10.6Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <circle cx="16" cy="16" r="1.6" fill="currentColor" />
    </svg>
  );
}

/** Separador horizontal de sección con isotipo de ondas sonoras. */
export function PulseDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`pulse-divider ${className}`} aria-hidden="true">
      <span className="pulse-divider__line" />
      <PulseGlyph className="pulse-divider__glyph" size={32} />
      <span className="pulse-divider__line" />
    </div>
  );
}

export function Wordmark({
  className = '',
  tone = 'brand',
}: {
  className?: string;
  tone?: BrandTone;
}) {
  return (
    <span className={`wordmark aforo-wordmark ${className}`.trim()} data-brand-tone={tone}>
      afor<span className="wordmark__o">o</span>
    </span>
  );
}

export function Brand({
  loading = false,
  tone = 'brand',
  layout = 'horizontal',
}: {
  loading?: boolean;
  tone?: BrandTone;
  layout?: 'horizontal' | 'mark';
}) {
  return (
    <Link to="/" className="brand aforo-brand" data-brand-tone={tone} aria-label="aforo — Inicio">
      <PulseGlyph className="brand__glyph" size={28} loading={loading} tone={tone} />
      {layout === 'horizontal' && (
        <>
          <Wordmark tone={tone} />
          <span className="brand__country">PE</span>
        </>
      )}
    </Link>
  );
}
