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
  sharedCover?: boolean;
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
  sharedCover,
}: PhotoProps) {
  const photography = image?.photography;
  const portrait = mode === 'poster';
  const svg = image ? (portrait ? image.poster : image.photo) : src ?? '';
  const primary = photography
    ? (variant === 'hero' ? photography.hero ?? photography.src : portrait ? photography.portrait : photography.src)
    : image?.responsive?.src ?? svg;
  const backup = photography || image?.responsive ? svg : image ? (portrait ? image.photo : image.poster) : '';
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
    : stage==='primary' ? image?.responsive?.srcSet : undefined;

  if (image?.pendingPhoto || stage === 'failed' || !currentSrc) {
    return (
      <div className={`photo photo--fallback ${className}`} role="img" aria-label={resolvedAlt}>
        <PulseGlyph size={64} />
      </div>
    );
  }

  return (
    <img
      className={`photo ${photographic ? 'photo--photographic' : ''} ${duotone && !photographic ? 'photo--duotone' : ''} ${className}`}
      data-cover-source={sharedCover ? '' : undefined}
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
  if (!photo) {
    if (image.pendingPhoto) {
      return <p className={`photo-credit ${className}`}>Material fotográfico autorizado pendiente · <a href="/img/national-024/creditos.html">Estado de curaduría ↗</a></p>;
    }
    return image.illustration ? <p className={`photo-credit ${className}`}>
      Ilustración de ambientación · <a href="/img/national-024/creditos.html">Créditos visuales ↗</a>
    </p> : null;
  }
  return (
    <p className={`photo-credit ${className}`}>
      {photo.kind === 'environment' ? 'Fotografía referencial del espectáculo · No representa a un artista específico' : 'Fotografía documental de archivo verificada'}
      {' · '}<a href={photo.credit.details}>Créditos de la fotografía ↗</a>
    </p>
  );
}

export function PhotoContext({ image }: { image: EventImage }) {
  return image.photography?.kind === 'environment'
    ? <p className="photo-context">Fotografía referencial del espectáculo</p>
    : image.pendingPhoto ? <p className="photo-context">Fotografía autorizada pendiente</p>
    : image.illustration ? <p className="photo-context">Ilustración de ambientación</p> : null;
}
