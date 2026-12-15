import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const templateHtml = readFileSync(join(here, 'template.html'), 'utf8');
const notFoundHtml = readFileSync(join(here, '404.html'), 'utf8');
const runtimeConfig = JSON.parse(readFileSync(join(here, 'config.json'), 'utf8'));
const editorialOverlays = existsSync(join(here, 'editorial-media.json'))
  ? JSON.parse(readFileSync(join(here, 'editorial-media.json'), 'utf8'))
  : {};
const ogManifest = existsSync(join(here, 'og-manifest.json'))
  ? JSON.parse(readFileSync(join(here, 'og-manifest.json'), 'utf8'))
  : {};

const SLUG_RE = /^[a-zA-Z0-9_-]{1,120}$/;
const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

let publishedCache = { items: null, until: 0 };

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function cleanText(value, maxLen) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function formatEventDateEs(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 'Próximamente';
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${MONTHS_ES[(m ?? 1) - 1] ?? ''} ${y}`;
}

function stripExistingSocialTags(html) {
  return html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<link\s+rel="canonical"[^>]*>/gi, '')
    .replace(/<meta\s+(?:name|property)="(?:description|robots|og:[^"]+|twitter:[^"]+)"[^>]*>/gi, '');
}

function buildFallbackMeta(event, requestedSlug) {
  const titleKey = 'title:' + String(event.title ?? '').trim().toLowerCase();
  const overlay =
    editorialOverlays[event.id] ||
    (event.originalSlug ? editorialOverlays[event.originalSlug] : undefined) ||
    editorialOverlays[event.slug] ||
    editorialOverlays[requestedSlug] ||
    editorialOverlays[titleKey];
  const canonicalSlug = overlay?.isOriginal && overlay.slug ? overlay.slug : event.slug;
  const title = cleanText(overlay?.displayTitle || event.title || 'Evento en AFORO', 110);
  const city = cleanText(event.venue?.city || event.territory?.province || 'Perú', 60);
  const venue = cleanText(event.venue?.name || 'Recinto confirmado en AFORO', 80);
  const startsOn = cleanText(event.startsOn || '', 20);
  const dateLabel = formatEventDateEs(startsOn);
  const sectors = Array.isArray(event.sectors) ? event.sectors : [];
  const activePrices = sectors.filter((s) => s.available > 0).map((s) => Math.max(0, s.priceCents / 100));
  const prices = activePrices.length ? activePrices : sectors.map((s) => Math.max(0, s.priceCents / 100));
  const minPricePen = prices.length ? Math.min(...prices) : null;
  const soldOut = sectors.length > 0 && sectors.every((s) => s.available <= 0);

  const rawDesc = cleanText(overlay?.description || event.description || '', 220);
  const priceTag =
    minPricePen !== null
      ? minPricePen === 0
        ? ' Ingreso gratuito.'
        : ` Entradas desde S/ ${Math.round(minPricePen)}.`
      : '';
  const description = cleanText(
    rawDesc
      ? `${dateLabel} · ${venue}, ${city}.${priceTag} ${rawDesc}`
      : `Vive ${title} en ${city}. ${dateLabel} · ${venue}.${priceTag} Descubre el evento y consigue tus entradas en AFORO.`,
    210,
  );
  const version = createHash('sha256')
    .update(JSON.stringify({ v: 'og35-1', title, description, startsOn, city, venue, soldOut, images: event.images }))
    .digest('base64url')
    .slice(0, 12);

  return {
    slug: canonicalSlug,
    requestedSlug,
    pageTitle: `${title} | AFORO`,
    description,
    version,
    imageAlt: cleanText(overlay?.alt || `${title} en ${city} · ${dateLabel} · AFORO`, 160),
  };
}

async function resolveFromPublished(apiOrigin, slug) {
  const now = Date.now();
  let items = publishedCache.items;
  if (!items || publishedCache.until <= now) {
    const r = await fetch(`${apiOrigin}/api/v1/catalog/published`, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
      headers: { Accept: 'application/json' },
    });
    if (!r.ok) {
      await r.body?.cancel();
      return null;
    }
    items = await r.json();
    publishedCache = { items, until: now + 30_000 };
  }
  const direct = items.find((item) => item.slug === slug || item.originalSlug === slug);
  if (direct) return buildFallbackMeta(direct, slug);

  const bySlugOverlay = editorialOverlays[slug];
  if (bySlugOverlay?.displayTitle) {
    const targetTitle = bySlugOverlay.displayTitle.trim().toLowerCase();
    const matched = items.find((item) => String(item.title ?? '').trim().toLowerCase() === targetTitle);
    if (matched) return buildFallbackMeta(matched, slug);
  }
  return undefined;
}

export function injectEventSocialHead(baseHtml, meta, siteOrigin, useApiOgImage) {
  const urlSlug = meta.requestedSlug || meta.slug;
  const canonicalUrl = `${siteOrigin}/eventos/${encodeURIComponent(urlSlug)}`;
  const staticEntry = ogManifest[urlSlug] || ogManifest[meta.slug];
  const imageUrl =
    useApiOgImage
      ? `${siteOrigin}/api/v1/catalog/og-image?slug=${encodeURIComponent(meta.slug)}&v=${encodeURIComponent(meta.version)}`
      : staticEntry
        ? `${siteOrigin}/og/eventos/${encodeURIComponent(urlSlug)}.jpg?v=${encodeURIComponent(meta.version)}`
        : `${siteOrigin}/og-web.jpg`;

  const tags = [
    `<title>${escapeHtml(meta.pageTitle)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="robots" content="noindex, follow" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:site_name" content="AFORO" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.pageTitle)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:image" content="${escapeHtml(imageUrl)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeHtml(meta.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.pageTitle)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(imageUrl)}" />`,
  ].join('\n    ');

  const cleaned = stripExistingSocialTags(baseHtml);
  return cleaned.replace('</head>', `    ${tags}\n  </head>`);
}

export default async function handler(req, res) {
  const url = new URL(req.url || '/', 'https://aforo.tech');
  const slug = (url.searchParams.get('slug') || '').trim();
  const siteOrigin = runtimeConfig.siteOrigin || 'https://aforo.tech';
  const apiOrigin = runtimeConfig.apiOrigin;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  if (!SLUG_RE.test(slug)) {
    res.statusCode = 404;
    res.setHeader('Cache-Control', 'no-store');
    res.end(notFoundHtml);
    return;
  }

  try {
    // 1. Intentar endpoint dedicado /api/v1/catalog/meta (disponible cuando API Core 035 esté publicado)
    const response = await fetch(`${apiOrigin}/api/v1/catalog/meta?slug=${encodeURIComponent(slug)}`, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(4500),
      headers: { Accept: 'application/json' },
    });

    if (response.ok) {
      const meta = await response.json();
      const html = injectEventSocialHead(templateHtml, { ...meta, requestedSlug: slug }, siteOrigin, true);
      res.statusCode = 200;
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      res.end(html);
      return;
    }

    await response.body?.cancel();

    // 2. Fallback compatible con API Core 034: resolver contra /api/v1/catalog/published real
    const fallbackMeta = await resolveFromPublished(apiOrigin, slug);
    if (fallbackMeta === undefined) {
      res.statusCode = 404;
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
      res.end(notFoundHtml);
      return;
    }
    if (fallbackMeta === null) {
      res.statusCode = 200;
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      res.end(templateHtml);
      return;
    }

    const html = injectEventSocialHead(templateHtml, fallbackMeta, siteOrigin, false);
    res.statusCode = 200;
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.end(html);
  } catch {
    res.statusCode = 200;
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.end(templateHtml);
  }
}
