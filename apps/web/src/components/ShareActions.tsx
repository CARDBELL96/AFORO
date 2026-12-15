import { useState } from 'react';
import { Icon } from './Icon';
import { formatDateShort } from '../lib/format';

export interface ShareActionsProps {
  slug: string;
  title: string;
  city?: string;
  startsAt?: string;
  compact?: boolean;
}

function buildShareUrl(slug: string): string {
  const configured = import.meta.env?.VITE_AFORO_SITE_ORIGIN;
  const origin =
    typeof configured === 'string' && configured.startsWith('https://')
      ? configured
      : typeof window !== 'undefined'
        ? window.location.origin
        : 'https://aforo.tech';
  return `${origin}/eventos/${encodeURIComponent(slug)}`;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Usar fallback clásico
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function ShareActions({ slug, title, city, startsAt, compact = false }: ShareActionsProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'shared' | 'error'>('idle');
  const url = buildShareUrl(slug);
  const datePart = startsAt ? ` · ${formatDateShort(startsAt)}` : '';
  const cityPart = city ? ` en ${city}` : '';
  const shareText = `${title}${cityPart}${datePart} — Descubre el evento en aforo`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${url}`)}`;
  const supportsWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async () => {
    const ok = await copyTextWithFallback(url);
    setStatus(ok ? 'copied' : 'error');
    window.setTimeout(() => setStatus('idle'), 2600);
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title: `${title} | AFORO`, text: shareText, url });
      setStatus('shared');
      window.setTimeout(() => setStatus('idle'), 2200);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      await handleCopy();
    }
  };

  return (
    <div className={`share-actions ${compact ? 'share-actions--compact' : ''}`} role="group" aria-label="Compartir evento">
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn--ghost share-actions__btn share-actions__btn--wa"
        aria-label={`Compartir ${title} por WhatsApp`}
      >
        <Icon name="share" size={16} />
        <span>WhatsApp</span>
      </a>

      {supportsWebShare && (
        <button
          type="button"
          className="btn btn--ghost share-actions__btn"
          onClick={() => void handleNativeShare()}
          aria-label={`Compartir ${title} con otras aplicaciones`}
        >
          <Icon name="arrow-up" size={16} />
          <span>{status === 'shared' ? 'Compartido' : 'Compartir'}</span>
        </button>
      )}

      <button
        type="button"
        className="btn btn--ghost share-actions__btn"
        onClick={() => void handleCopy()}
        aria-label={`Copiar enlace de ${title}`}
      >
        <Icon name={status === 'copied' ? 'check' : 'link'} size={16} />
        <span>{status === 'copied' ? 'Enlace copiado' : 'Copiar enlace'}</span>
      </button>

      <span className="sr-only" role="status" aria-live="polite">
        {status === 'copied'
          ? 'Enlace copiado al portapapeles'
          : status === 'shared'
            ? 'Evento compartido'
            : status === 'error'
              ? 'No se pudo copiar el enlace automáticamente'
              : ''}
      </span>
    </div>
  );
}
