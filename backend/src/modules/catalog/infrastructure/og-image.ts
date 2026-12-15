import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { STATIC_PHOTO_ALLOWLIST, type EventSocialMeta } from '../application/social-meta';

const WIDTH = 1200;
const HEIGHT = 630;
const MAX_SOURCE_BYTES = 4 * 1024 * 1024;
const OG_CACHE_MAX = 180;
const ogCache = new Map<string, Buffer>();

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['AFORO'];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word.slice(0, maxChars);
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s+\S*$/, '').slice(0, maxChars - 1) + '…';
  }
  return lines;
}

function resolveStaticRoot(): string | undefined {
  const candidates = [
    process.env.AFORO_PUBLIC_IMG_ROOT,
    resolve(process.cwd(), '../apps/web/public'),
    resolve(process.cwd(), 'apps/web/public'),
    '/app/apps/web/public',
    resolve(process.cwd(), '../frontend/public'),
    resolve(process.cwd(), 'frontend/public'),
    '/app/frontend/public',
  ].filter((p): p is string => Boolean(p));
  for (const dir of candidates) {
    if (existsSync(join(dir, 'img'))) return dir;
  }
  return undefined;
}

async function loadCoverBuffer(
  meta: EventSocialMeta,
  readStudioMedia?: (id: string) => Promise<{ type: string; content: Buffer }>,
): Promise<Buffer | undefined> {
  if (meta.coverSource.kind === 'media' && readStudioMedia) {
    try {
      const media = await readStudioMedia(meta.coverSource.mediaId);
      if (media.content.length > 0 && media.content.length <= MAX_SOURCE_BYTES) {
        return media.content;
      }
    } catch {
      return undefined;
    }
  }

  if (meta.coverSource.kind === 'static') {
    const rel = meta.coverSource.path;
    if (!STATIC_PHOTO_ALLOWLIST.test(rel) || rel.includes('..')) return undefined;
    const root = resolveStaticRoot();
    if (root) {
      const full = resolve(root, '.' + rel);
      if (full.startsWith(resolve(root, 'img')) && existsSync(full)) {
        try {
          const buf = await readFile(full);
          if (buf.length > 0 && buf.length <= MAX_SOURCE_BYTES) return buf;
        } catch {
          // Intentar fallback autorizado
        }
      }
    }

    // Fallback seguro estrictamente limitado al origen HTTPS propio de AFORO Web (sin SSRF)
    const webOrigin = process.env.AFORO_WEB_ORIGIN?.trim();
    if (webOrigin) {
      try {
        const parsed = new URL(webOrigin);
        if (parsed.protocol === 'https:' && parsed.origin === webOrigin) {
          const target = new URL(rel, parsed.origin);
          if (target.origin === parsed.origin && STATIC_PHOTO_ALLOWLIST.test(target.pathname)) {
            const response = await fetch(target.toString(), {
              method: 'GET',
              redirect: 'error',
              signal: AbortSignal.timeout(4000),
              headers: { Accept: 'image/webp,image/jpeg,image/png' },
            });
            if (response.ok) {
              const arr = await response.arrayBuffer();
              if (arr.byteLength > 0 && arr.byteLength <= MAX_SOURCE_BYTES) {
                return Buffer.from(arr);
              }
            } else {
              await response.body?.cancel();
            }
          }
        }
      } catch {
        return undefined;
      }
    }
  }

  return undefined;
}

function buildOverlaySvg(meta: EventSocialMeta, hasPhoto: boolean): Buffer {
  const titleLines = wrapLines(meta.title, 28, 2);
  const titleSize = titleLines.length > 1 ? 56 : 64;
  const titleBaseY = titleLines.length > 1 ? 378 : 418;
  const artistLine = meta.artist && meta.artist.toLowerCase() !== meta.title.toLowerCase()
    ? meta.artist.slice(0, 56)
    : '';
  const metaLine = `${meta.dateLabel}${meta.time ? ' · ' + meta.time : ''}  •  ${meta.city}`;
  const venueLine = meta.venue.slice(0, 58);
  const priceBadge = meta.soldOut
    ? 'AGOTADO'
    : meta.minPricePen !== null
      ? meta.minPricePen === 0
        ? 'INGRESO GRATUITO'
        : `DESDE S/ ${Math.round(meta.minPricePen)}`
      : 'EN AFORO';

  const bgFallback = hasPhoto
    ? ''
    : `<rect width="1200" height="630" fill="url(#fallbackBg)"/>
       <circle cx="980" cy="140" r="280" fill="#FF5538" fill-opacity="0.16"/>
       <circle cx="240" cy="540" r="240" fill="#D8F36A" fill-opacity="0.09"/>`;

  const svg = `<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="fallbackBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#17191F"/>
        <stop offset="100%" stop-color="#101114"/>
      </linearGradient>
      <linearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#101114" stop-opacity="0.32"/>
        <stop offset="42%" stop-color="#101114" stop-opacity="0.54"/>
        <stop offset="100%" stop-color="#101114" stop-opacity="0.95"/>
      </linearGradient>
      <linearGradient id="sideScrim" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#101114" stop-opacity="0.88"/>
        <stop offset="65%" stop-color="#101114" stop-opacity="0.40"/>
        <stop offset="100%" stop-color="#101114" stop-opacity="0.12"/>
      </linearGradient>
    </defs>
    ${bgFallback}
    <rect width="1200" height="630" fill="url(#scrim)"/>
    <rect width="1200" height="630" fill="url(#sideScrim)"/>
    <rect x="0" y="0" width="1200" height="6" fill="#FF5538"/>

    <!-- Marca AFORO (isotipo 5 ondas + wordmark minúsculas) -->
    <g transform="translate(64, 52)">
      <rect x="0" y="12" width="5" height="20" rx="2.5" fill="#FF5538"/>
      <rect x="9" y="5" width="5" height="34" rx="2.5" fill="#FF5538"/>
      <rect x="18" y="0" width="5" height="44" rx="2.5" fill="#FF5538"/>
      <rect x="27" y="7" width="5" height="30" rx="2.5" fill="#FF5538"/>
      <rect x="36" y="14" width="5" height="16" rx="2.5" fill="#FF5538"/>
      <text x="54" y="34" fill="#F4F0E8" font-family="DejaVu Sans, Arial, sans-serif" font-size="34" font-weight="700" letter-spacing="-0.5">aforo</text>
    </g>

    <!-- Pill categoría + estado -->
    <g transform="translate(64, 128)">
      <rect x="0" y="0" width="${Math.min(280, Math.max(130, meta.categoryLabel.length * 12 + 44))}" height="38" rx="19" fill="#101114" fill-opacity="0.72" stroke="#FF5538" stroke-opacity="0.8" stroke-width="1.5"/>
      <text x="20" y="25" fill="#F4F0E8" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="700">${escapeXml(meta.categoryLabel.toUpperCase())}</text>
    </g>

    <g transform="translate(918, 52)">
      <rect x="0" y="0" width="218" height="42" rx="21" fill="#D8F36A"/>
      <text x="109" y="27" text-anchor="middle" fill="#101114" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="700">${escapeXml(priceBadge)}</text>
    </g>

    <!-- Título del evento -->
    ${titleLines
      .map(
        (line, idx) =>
          `<text x="64" y="${titleBaseY + idx * (titleSize + 10)}" fill="#F4F0E8" font-family="DejaVu Sans, Arial, sans-serif" font-size="${titleSize}" font-weight="700">${escapeXml(line)}</text>`,
      )
      .join('')}

    ${
      artistLine
        ? `<text x="64" y="${titleBaseY + titleLines.length * (titleSize + 10) + 2}" fill="#FF6B4E" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="700">${escapeXml(artistLine)}</text>`
        : ''
    }

    <!-- Línea inferior de fecha, ciudad y recinto -->
    <line x1="64" y1="532" x2="1136" y2="532" stroke="#F4F0E8" stroke-opacity="0.22" stroke-width="1"/>
    <text x="64" y="574" fill="#D8F36A" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="700">${escapeXml(metaLine)}</text>
    <text x="64" y="604" fill="#CFCAC0" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="400">${escapeXml(venueLine)}</text>
    <text x="1136" y="592" text-anchor="end" fill="#F4F0E8" fill-opacity="0.86" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="700">aforo.tech</text>
  </svg>`;
  return Buffer.from(svg, 'utf8');
}

export async function renderEventOgImage(
  meta: EventSocialMeta,
  readStudioMedia?: (id: string) => Promise<{ type: string; content: Buffer }>,
): Promise<Buffer> {
  const cacheKey = `${meta.slug}:${meta.version}`;
  const existing = ogCache.get(cacheKey);
  if (existing) return existing;

  const cover = await loadCoverBuffer(meta, readStudioMedia);
  const overlay = buildOverlaySvg(meta, Boolean(cover));

  let output: Buffer;
  if (cover) {
    try {
      output = await sharp(cover, { limitInputPixels: 25_000_000 })
        .resize(WIDTH, HEIGHT, { fit: 'cover', position: 'attention' })
        .composite([{ input: overlay, top: 0, left: 0 }])
        .jpeg({ quality: 82, progressive: true, mozjpeg: true })
        .toBuffer();
    } catch {
      output = await sharp(buildOverlaySvg(meta, false))
        .resize(WIDTH, HEIGHT)
        .jpeg({ quality: 84, progressive: true })
        .toBuffer();
    }
  } else {
    output = await sharp(overlay)
      .resize(WIDTH, HEIGHT)
      .jpeg({ quality: 84, progressive: true })
      .toBuffer();
  }

  if (ogCache.size >= OG_CACHE_MAX) {
    const oldest = ogCache.keys().next().value;
    if (oldest !== undefined) ogCache.delete(oldest);
  }
  ogCache.set(cacheKey, output);
  return output;
}

export function clearOgImageCache() {
  ogCache.clear();
}
