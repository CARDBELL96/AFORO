import React from 'react';

export type StudioBrandVariant = 'studio' | 'plus' | 'intelligence';
export type StudioBrandTone = 'dark' | 'light';

export function AforoBrandMark({
  variant = 'studio',
  size = 28,
  loading = false,
  className = '',
}: {
  variant?: StudioBrandVariant;
  size?: number;
  loading?: boolean;
  className?: string;
}) {
  if (variant === 'plus') {
    return (
      <svg
        className={`aforo-id-mark aforo-id-mark--plus ${loading ? 'is-loading' : ''} ${className}`.trim()}
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <rect x="4" y="4" width="40" height="40" rx="12" stroke="currentColor" strokeWidth="3.5" />
        <path className="aforo-id-plus-cross" d="M24 14v20M14 24h20" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === 'intelligence') {
    return (
      <svg
        className={`aforo-id-mark aforo-id-mark--intelligence ${loading ? 'is-loading' : ''} ${className}`.trim()}
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <path
          className="aforo-id-spark"
          d="M18 3.5L21.6 14.4L32.5 18L21.6 21.6L18 32.5L14.4 21.6L3.5 18L14.4 14.4L18 3.5Z"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinejoin="round"
          fill="currentColor"
          fillOpacity="0.14"
        />
        <circle cx="18" cy="18" r="2.2" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg
      className={`aforo-id-mark aforo-id-mark--studio ${loading ? 'is-loading' : ''} ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 56 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="rotate(-14 28 24)">
        <rect className="aforo-id-bar b1" x="6" y="17" width="5" height="14" rx="2.5" fill="currentColor" />
        <rect className="aforo-id-bar b2" x="15" y="10" width="5" height="28" rx="2.5" fill="currentColor" />
        <rect className="aforo-id-bar b3" x="24" y="4" width="5" height="40" rx="2.5" fill="currentColor" />
        <rect className="aforo-id-bar b4" x="33" y="11" width="5" height="26" rx="2.5" fill="currentColor" />
        <rect className="aforo-id-bar b5" x="42" y="18" width="5" height="12" rx="2.5" fill="#D8F36A" />
      </g>
    </svg>
  );
}

export function AforoBrandLockup({
  variant = 'studio',
  tone = 'dark',
  size = 28,
  loading = false,
  subtitle,
  className = '',
}: {
  variant?: StudioBrandVariant;
  tone?: StudioBrandTone;
  size?: number;
  loading?: boolean;
  subtitle?: string;
  className?: string;
}) {
  const label = variant === 'plus' ? 'PLUS' : variant === 'intelligence' ? 'intelligence' : 'STUDIO';
  return (
    <span className={`aforo-id-lockup aforo-id-lockup--${variant} ${className}`.trim()} data-brand-tone={tone}>
      <AforoBrandMark variant={variant} size={size} loading={loading} />
      <span className="aforo-id-words">
        <span className="aforo-id-wordmark">aforo</span>
        {variant === 'intelligence' ? (
          <span className="aforo-id-inline-sub">{label}</span>
        ) : (
          <span className="aforo-id-sub">{label}</span>
        )}
        {subtitle && <span className="aforo-id-caption">{subtitle}</span>}
      </span>
    </span>
  );
}
