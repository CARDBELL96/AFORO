import { useEffect, useState } from 'react';
import type { EventImage } from '../data/events';
import { PulseGlyph } from './Brand';

interface PhotoProps {
  src?: string;
  image?: EventImage;
  alt?: string;
  position?: string;
  className?: string;
  eager?: boolean;
  mode?: 'photo' | 'poster';
  duotone?: boolean;
  variant?: 'hero';
}

/**
 * Imagen resiliente con respaldo en cadena:
 * 1. Fotografía local verificada, cuando existe; variantes por formato.
 * 2. SVG F2 original como respaldo. Sin foto, conserva la cadena SVG anterior.
 * 3. Si también falla el respaldo, muestra el glifo y un texto alternativo honesto.
 */
export function Photo({
  src,
  image,
  alt = '',
  position,
  className = '',
  eager,
  mode = 'photo',
  duotone = false,
  variant,
}: PhotoProps) {
  const photography = image?.photography;
  const portrait = mode === 'poster';
  const svg = image ? (portrait ? image.poster : image.photo) : src ?? '';
  const primary = photography
    ? (variant === 'hero' ? photography.hero ?? photography.src : portrait ? photography.portrait : photography.src)
    : svg;
  const backup = photography ? svg : image ? (portrait ? image.photo : image.poster) : '';
  const resolvedPos = position ?? photography?.position ?? image?.position;

  const [stage, setStage] = useState<'primary' | 'backup' | 'failed'>('primary');

  useEffect(() => {
    setStage('primary');
  }, [primary, backup]);

  const currentSrc = stage === 'primary' ? primary : stage === 'backup' ? backup : '';
  const photographic = Boolean(photography && stage === 'primary');
  const resolvedAlt = photographic ? photography!.alt : image?.alt ?? alt;
  const srcSet = photographic
    ? variant === 'hero' ? photography!.heroSrcSet ?? photography!.srcSet : portrait ? photography!.portraitSrcSet : photography!.srcSet
    : undefined;

  if (stage === 'failed' || !currentSrc) {
    return (
      <div className={`photo photo--fallback ${className}`} role="img" aria-label={resolvedAlt}>
        <PulseGlyph size={64} />
      </div>
    );
  }

  return (
    <img
      className={`photo ${photographic ? 'photo--photographic' : ''} ${duotone && !photographic ? 'photo--duotone' : ''} ${className}`}
      src={currentSrc}
      srcSet={srcSet}
      sizes={srcSet ? (eager ? '(max-width: 760px) 100vw, 70vw' : '(max-width: 480px) 100vw, (max-width: 1000px) 50vw, 40vw') : undefined}
      alt={resolvedAlt}
      title={photographic ? `${photography!.credit.author} · ${photography!.credit.license} · Foto de archivo; sin venta oficial` : undefined}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
      style={{ objectPosition: resolvedPos }}
      onError={() => {
        if (stage === 'primary' && backup && backup !== primary) {
          setStage('backup');
        } else {
          setStage('failed');
        }
      }}
    />
  );
}

/** Atribución visible y enlace al registro completo, sin insinuar patrocinio. */
export function PhotoCredit({ image, className = '' }: { image: EventImage; className?: string }) {
  const photo = image.photography;
  if (!photo) return null;
  return (
    <p className={`photo-credit ${className}`}>
      {photo.kind === 'environment' ? 'Foto ambiental · No representa al artista' : 'Foto de archivo'}
      {' · '}<a href={photo.credit.details}>Créditos de la fotografía ↗</a>
    </p>
  );
}

export function PhotoContext({ image }: { image: EventImage }) {
  return image.photography?.kind === 'environment'
    ? <p className="photo-context">Foto ambiental · No representa al artista</p>
    : null;
}
