import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { EditorialOverlay, PublishedCatalogItem } from './discover';

export const SOCIAL_SLUG_PATTERN = /^[a-zA-Z0-9_-]{1,120}$/;
export const STATIC_PHOTO_ALLOWLIST = /^\/img\/(?:events\/photography|national-024)\/[a-zA-Z0-9._-]+\.(?:webp|jpe?g|png)$/;
const UUID_PATTERN = /^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$/;

export interface EventSocialMeta {
  id: string;
  slug: string;
  title: string;
  pageTitle: string;
  artist: string;
  description: string;
  category: string;
  categoryLabel: string;
  startsOn: string;
  dateLabel: string;
  time: string;
  city: string;
  venue: string;
  minPricePen: number | null;
  soldOut: boolean;
  demo: boolean;
  version: string;
  imageAlt: string;
  coverSource:
    | { kind: 'static'; path: string }
    | { kind: 'media'; mediaId: string }
    | { kind: 'none' };
}

const CATEGORY_LABELS: Record<string, string> = {
  'rock-indie': 'Rock & Indie',
  'cumbia-chicha': 'Cumbia & Chicha',
  folclore: 'Folclore & Andina',
  urbana: 'Urbana',
  electronica: 'Electrónica',
  festivales: 'Festivales',
  cultura: 'Cultura',
  fiestas: 'Fiestas & Tropical',
  'metal-punk': 'Metal & Punk',
  'jazz-acustica': 'Jazz & Acústica',
};

const MONTHS_ES = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

export function formatEventDateEs(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 'Próximamente';
  const [y, m, d] = isoDate.split('-').map(Number);
  const monthName = MONTHS_ES[(m ?? 1) - 1] ?? '';
  return `${String(d).padStart(2, '0')} ${monthName} ${y}`;
}

let cachedOverlays: ReadonlyMap<string, EditorialOverlay> | undefined;

export function loadEditorialOverlays(baseDir?: string): ReadonlyMap<string, EditorialOverlay> {
  if (!baseDir && cachedOverlays) return cachedOverlays;
  const map = new Map<string, EditorialOverlay>();
  const candidates = [
    baseDir ? resolve(baseDir, 'editorial-media.json') : '',
    resolve(__dirname, '../../../../dist/editorial-media.json'),
    resolve(process.cwd(), 'dist/editorial-media.json'),
    resolve(process.cwd(), 'backend/dist/editorial-media.json'),
  ].filter(Boolean);

  for (const file of candidates) {
    if (!existsSync(file)) continue;
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8')) as Record<string, EditorialOverlay>;
      for (const [k, v] of Object.entries(parsed)) {
        if (v && typeof v === 'object') map.set(k, v);
      }
      break;
    } catch {
      // Continuar con siguiente candidato
    }
  }

  // Fallback directo en desarrollo local si todavía no se corrió export-demo
  if (map.size === 0) {
    const devNational = [
      resolve(process.cwd(), '../frontend/src/data/national-media.json'),
      resolve(process.cwd(), 'frontend/src/data/national-media.json'),
    ];
    for (const file of devNational) {
      if (!existsSync(file)) continue;
      try {
        const parsed = JSON.parse(readFileSync(file, 'utf8')) as Record<string, { src?: string; alt?: string; displayTitle?: string; displayArtist?: string } | true>;
        for (const [k, v] of Object.entries(parsed)) {
          if (v && v !== true && typeof v === 'object') {
            map.set(k, {
              displayTitle: v.displayTitle,
              displayArtist: v.displayArtist,
              photoSrc: typeof v.src === 'string' ? v.src : undefined,
              alt: v.alt,
            });
          }
        }
        break;
      } catch {
        // Ignorar
      }
    }
  }

  if (!baseDir) cachedOverlays = map;
  return map;
}

function cleanText(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function findPublishedEventBySlug(
  published: PublishedCatalogItem[],
  slug: string,
  overlays: ReadonlyMap<string, EditorialOverlay>,
): { event: PublishedCatalogItem; canonicalSlug: string } | undefined {
  const direct = published.find((item) => item.slug === slug || item.originalSlug === slug);
  if (direct) {
    const titleKey = 'title:' + String(direct.title ?? '').trim().toLowerCase();
    const ov = overlays.get(direct.id) ?? overlays.get(direct.slug) ?? overlays.get(titleKey);
    const canonicalSlug = ov?.isOriginal && ov.slug ? ov.slug : direct.slug;
    return { event: direct, canonicalSlug };
  }
  const bySlugOverlay = overlays.get(slug);
  if (bySlugOverlay?.displayTitle) {
    const targetTitle = bySlugOverlay.displayTitle.trim().toLowerCase();
    const matched = published.find((item) => String(item.title ?? '').trim().toLowerCase() === targetTitle);
    if (matched) return { event: matched, canonicalSlug: slug };
  }
  return undefined;
}

export function buildEventSocialMeta(
  event: PublishedCatalogItem,
  overlays: ReadonlyMap<string, EditorialOverlay>,
  canonicalSlugOverride?: string,
): EventSocialMeta {
  const titleKey = 'title:' + String(event.title ?? '').trim().toLowerCase();
  const overlay =
    overlays.get(event.id) ??
    (event.originalSlug ? overlays.get(event.originalSlug) : undefined) ??
    overlays.get(event.slug) ??
    (canonicalSlugOverride ? overlays.get(canonicalSlugOverride) : undefined) ??
    overlays.get(titleKey);
  const resolvedSlug = canonicalSlugOverride || (overlay?.isOriginal && overlay.slug ? overlay.slug : event.slug);

  const title = cleanText(overlay?.displayTitle || event.title || 'Evento en AFORO', 110);
  const artist = cleanText(overlay?.displayArtist || event.artist || '', 90);
  const city = cleanText(event.venue?.city || event.territory?.province || 'Perú', 60);
  const venue = cleanText(event.venue?.name || 'Recinto confirmado en AFORO', 80);
  const startsOn = cleanText(event.startsOn || '', 20);
  const dateLabel = formatEventDateEs(startsOn);
  const time = typeof event.time === 'string' && /^\d{2}:\d{2}$/.test(event.time) ? event.time : '';
  const category = cleanText(event.category || 'festivales', 40);
  const categoryLabel = CATEGORY_LABELS[category] ?? 'En vivo';

  const activePrices = event.sectors
    .filter((s) => s.available > 0)
    .map((s) => Math.max(0, s.priceCents / 100));
  const fallbackPrices = event.sectors.map((s) => Math.max(0, s.priceCents / 100));
  const prices = activePrices.length ? activePrices : fallbackPrices;
  const minPricePen = prices.length ? Math.min(...prices) : null;
  const soldOut = event.sectors.length > 0 && event.sectors.every((s) => s.available <= 0);

  const rawDesc = cleanText(overlay?.description || event.description || '', 220);
  const summaryPrefix = `${dateLabel} · ${venue}, ${city}.`;
  const priceTag =
    minPricePen !== null
      ? minPricePen === 0
        ? ' Ingreso gratuito.'
        : ` Entradas desde S/ ${Math.round(minPricePen)}.`
      : '';
  const description = cleanText(
    rawDesc
      ? `${summaryPrefix}${priceTag} ${rawDesc}`
      : `Vive ${title} en ${city}. ${summaryPrefix}${priceTag} Descubre el evento y consigue tus entradas en AFORO.`,
    210,
  );

  // Resolución segura de portada (anti-SSRF: solo allowlist relativa local o UUID en catalog_media)
  const images = (event.images && typeof event.images === 'object' ? event.images : {}) as {
    cover?: unknown;
    banner?: unknown;
  };
  let coverSource: EventSocialMeta['coverSource'] = { kind: 'none' };
  if (overlay?.photoSrc && STATIC_PHOTO_ALLOWLIST.test(overlay.photoSrc)) {
    coverSource = { kind: 'static', path: overlay.photoSrc };
  } else {
    const mediaCandidate =
      typeof images.banner === 'string' && UUID_PATTERN.test(images.banner)
        ? images.banner
        : typeof images.cover === 'string' && UUID_PATTERN.test(images.cover)
          ? images.cover
          : undefined;
    if (mediaCandidate) {
      coverSource = { kind: 'media', mediaId: mediaCandidate };
    }
  }

  // Hash de versión para invalidación de caché social cuando cambie portada, nombre, descripción, fecha o estado
  const versionInput = JSON.stringify({
    v: 'og35-1',
    title,
    artist,
    description,
    startsOn,
    time,
    city,
    venue,
    soldOut,
    coverSource,
  });
  const version = createHash('sha256').update(versionInput).digest('base64url').slice(0, 12);

  return {
    id: event.id,
    slug: resolvedSlug,
    title,
    pageTitle: `${title} | AFORO`,
    artist,
    description,
    category,
    categoryLabel,
    startsOn,
    dateLabel,
    time,
    city,
    venue,
    minPricePen,
    soldOut,
    demo: event.demo === true,
    version,
    imageAlt: cleanText(overlay?.alt || `${title} en ${city} · ${dateLabel} · AFORO`, 160),
    coverSource,
  };
}
