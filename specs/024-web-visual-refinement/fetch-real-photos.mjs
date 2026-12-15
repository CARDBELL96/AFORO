import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const UA = 'AFORO-Academic-Catalog/1.0 (https://aforo-web-coral.vercel.app; UNSCH IS-488)';
const PHASE = 'specs/024-web-visual-refinement';
const FOLDER = 'frontend/public/img/national-024';
const CACHE_DIR = 'test-results/024-sources-real';

const REJECT_TITLE = /\b(logo|poster|diagram|map|flag|coat[_ ]of[_ ]arms|drawing|illustration|vector|svg|album|cover|screenshot|signature|chart|graph|setup|prep|empty|building|exterior|ticket|flyer|brochure|plaque|statue|monument|grave|tomb|book|cd|vinyl|disc|autograph|caricature|cartoon|comic|icon|badge|emblem|seal|banner|leaflet|program|programme|schedule|collage)\b/i;

const ALLOWED_LICENSE = /^(CC BY|CC BY-SA|CC0|Public domain)/i;

const GENRE_QUERIES = {
  'cumbia-chicha': [
    'cumbia concierto',
    'cumbia live band',
    'chicha peru musica vivo',
    'latin band concert stage',
    'tropical music concert live',
    'orquesta cumbia concierto',
  ],
  'urbana': [
    'hip hop concert live stage',
    'rap concert performance',
    'urban music festival live',
    'rapper live microphone stage',
    'reggaeton concert stage',
    'freestyle rap battle stage',
  ],
  'electronica': [
    'electronic music festival stage',
    'DJ live set concert lights',
    'EDM festival night crowd',
    'synthesizer live performance',
    'techno club DJ lights',
    'rave concert laser lights',
  ],
  'metal-punk': [
    'heavy metal concert live',
    'punk rock concert stage',
    'metal band live guitar',
    'hard rock concert live',
    'thrash metal live performance',
  ],
  'festivales': [
    'music festival crowd night',
    'outdoor music festival stage',
    'concert festival lights crowd',
    'summer music festival live',
    'rock festival stage night',
  ],
  'rock-indie': [
    'indie rock band live concert',
    'alternative rock concert stage',
    'rock band live guitar lights',
    'indie concert live performance',
    'rock en espanol concierto',
  ],
  'folclore': [
    'Andean music concert live',
    'musica andina concierto',
    'charango live concert',
    'Peruvian folk music festival',
    'folklore concert stage Peru',
    'latin folk music live stage',
    'acoustic folk band concert',
  ],
  'jazz-acustica': [
    'jazz concert live saxophone',
    'jazz band live stage',
    'acoustic guitar concert live',
    'jazz festival live performance',
  ],
  'fiestas': [
    'salsa concert live band',
    'salsa orchestra live stage',
    'Latin percussion concert live',
    'music party concert crowd lights',
    'live brass band concert',
  ],
};

const ARTIST_QUERIES = {
  'Agua Marina': ['Agua Marina cumbia', 'Agua Marina Peru'],
  'Arctic Monkeys': ['Arctic Monkeys live', 'Arctic Monkeys concert'],
  'Armonía 10': ['Armonia 10', 'Armonía 10 cumbia'],
  'Chechito': ['Chechito cumbia'],
  'Cigarettes After Sex': ['Cigarettes After Sex live', 'Cigarettes After Sex concert'],
  'Coldplay': ['Coldplay live concert', 'Coldplay stage'],
  'Corazón Serrano': ['Corazon Serrano', 'Corazón Serrano'],
  'Damaris': ['Damaris Peru singer', 'Damaris concierto'],
  'Gorillaz': ['Gorillaz live', 'Gorillaz concert'],
  'Grupo 5': ['Grupo 5 Peru', 'Christian Yaipen', 'Grupo 5 cumbia'],
  'Libido': ['Libido banda Peru', 'Libido rock Peru'],
  'Los Mirlos': ['Los Mirlos', 'Los Mirlos live'],
  'Los Shapis': ['Los Shapis', 'Chapulin el Dulce'],
  'Manuelcha Prado': ['Manuelcha Prado'],
  'Mar de Copas': ['Mar de Copas', 'Mar de Copas Peru'],
  'Pelo D’Ambrosio': ['Pelo D Ambrosio', 'Pelo DAmbrosio'],
  'Radiohead': ['Radiohead live', 'Radiohead concert'],
  'Tame Impala': ['Tame Impala live', 'Tame Impala concert'],
  'The 1975': ['The 1975 live', 'The 1975 concert'],
  'The Strokes': ['The Strokes live', 'The Strokes concert'],
  'Uchpa': ['Uchpa banda', 'Fredy Ortiz Uchpa'],
  'William Luna': ['William Luna', 'William Luna Peru'],
};

function stripHtml(html) {
  if (!html) return '';
  return String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function searchCommons(query, limit = 30) {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${query} filetype:bitmap`,
    gsrlimit: String(limit),
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: '1280',
    format: 'json',
  });
  const url = `https://commons.wikimedia.org/w/api.php?${params}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!res.ok) {
        if (res.status === 429) { await sleep(2000 * (attempt + 1)); continue; }
        return [];
      }
      const data = await res.json();
      const pages = Object.values(data.query?.pages || {});
      const results = [];
      for (const page of pages) {
        const info = page.imageinfo?.[0];
        if (!info) continue;
        if (info.mime !== 'image/jpeg') continue;
        const w = info.width || 0;
        const h = info.height || 0;
        if (w < 800 || h < 450) continue;
        const ratio = w / h;
        if (ratio < 1.1 || ratio > 2.4) continue;
        const title = page.title || '';
        if (REJECT_TITLE.test(title)) continue;
        const meta = info.extmetadata || {};
        const license = stripHtml(meta.LicenseShortName?.value || '');
        if (!ALLOWED_LICENSE.test(license)) continue;
        const author = stripHtml(meta.Artist?.value || meta.Credit?.value || 'Wikimedia Commons') || 'Wikimedia Commons';
        const licenseUrl = meta.LicenseUrl?.value || 'https://creativecommons.org/licenses/by-sa/4.0/';
        const fileTitle = title.replace(/^File:/, '');
        const source = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(fileTitle.replace(/ /g, '_'));
        const downloadUrl = info.thumburl || info.url;
        if (!downloadUrl) continue;
        results.push({
          title: fileTitle,
          source,
          downloadUrl,
          author: author.slice(0, 120),
          license,
          licenseUrl,
          width: w,
          height: h,
        });
      }
      return results;
    } catch {
      await sleep(1000 * (attempt + 1));
    }
  }
  return [];
}

async function downloadPhoto(item, cacheKey) {
  const cachePath = `${CACHE_DIR}/${cacheKey}.jpg`;
  if (existsSync(cachePath)) {
    const buf = await readFile(cachePath);
    if (buf.length > 5000 && buf[0] === 0xff && buf[1] === 0xd8) return buf;
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(item.downloadUrl, { headers: { 'User-Agent': UA } });
      if (res.status === 429 || res.status === 503) {
        await sleep(2500 * (attempt + 1));
        continue;
      }
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 5000 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
      await writeFile(cachePath, buf);
      return buf;
    } catch {
      await sleep(1500 * (attempt + 1));
    }
  }
  return null;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function main() {
  await mkdir(FOLDER, { recursive: true });
  await mkdir(CACHE_DIR, { recursive: true });

  const matriz = JSON.parse(await readFile(`${PHASE}/evidencias/matriz-fotografica.json`, 'utf8'));
  const manifest = JSON.parse(await readFile('frontend/src/data/national-media.json', 'utf8'));

  assert.equal(matriz.length, 200, 'Expected 200 events in matriz-fotografica.json');

  // Track used sources across DIFFERENT artists to guarantee 0 repeats across artists
  const usedSourcesGlobal = new Set();
  for (const row of matriz) {
    if (row.kind !== 'illustration' && row.source) {
      usedSourcesGlobal.add(row.source);
    }
  }

  const illRows = matriz.filter(r => r.kind === 'illustration');
  console.log(`Found ${illRows.length} illustration events to replace with real photographs.`);

  // 1. Search real artists first
  const realArtistRows = illRows.filter(r => !r.artist.includes(' · '));
  const realArtists = [...new Set(realArtistRows.map(r => r.artist))];
  const artistPools = new Map();

  for (const artist of realArtists) {
    const queries = ARTIST_QUERIES[artist] || [`${artist} live`, `${artist} concert`];
    const pool = [];
    const seen = new Set();
    for (const q of queries) {
      const items = await searchCommons(q, 20);
      for (const it of items) {
        if (seen.has(it.source) || usedSourcesGlobal.has(it.source)) continue;
        seen.add(it.source);
        pool.push(it);
      }
      await sleep(250);
    }
    artistPools.set(artist, pool);
    console.log(`Artist "${artist}": ${pool.length} candidate photos`);
  }

  // 2. Build genre pools for synthetic projects & real artists without Commons photos
  const genrePools = new Map();
  for (const [genre, queries] of Object.entries(GENRE_QUERIES)) {
    const pool = [];
    const seen = new Set();
    for (const q of queries) {
      const items = await searchCommons(q, 35);
      for (const it of items) {
        if (seen.has(it.source) || usedSourcesGlobal.has(it.source)) continue;
        seen.add(it.source);
        pool.push(it);
      }
      await sleep(250);
    }
    genrePools.set(genre, pool);
    console.log(`Genre "${genre}": ${pool.length} candidate photos`);
  }

  // 3. Assign unique real photos to each of the 173 events
  const assignments = new Map(); // eventId -> { item, kind, description }
  const artistAssignedPhoto = new Map(); // artist -> item (for same-artist fallback if fewer photos than events)
  const pending = [];

  // Pass 1: Real artists
  for (const row of realArtistRows) {
    const pool = artistPools.get(row.artist) || [];
    let picked = null;
    while (pool.length > 0) {
      const cand = pool.shift();
      if (!usedSourcesGlobal.has(cand.source)) {
        picked = cand;
        usedSourcesGlobal.add(cand.source);
        break;
      }
    }
    if (picked) {
      if (!artistAssignedPhoto.has(row.artist)) artistAssignedPhoto.set(row.artist, picked);
      assignments.set(row.id, {
        item: picked,
        kind: 'artist',
        description: `${row.artist} · Archivo de una presentación anterior`,
      });
    } else if (artistAssignedPhoto.has(row.artist)) {
      // Same artist reuse (allowed: never repeated across DIFFERENT artists)
      const sameArtistItem = artistAssignedPhoto.get(row.artist);
      assignments.set(row.id, {
        item: sameArtistItem,
        kind: 'artist',
        description: `${row.artist} · Archivo de una presentación anterior`,
      });
    } else {
      // Fallback to genre-matched real concert photo
      const gpool = genrePools.get(row.category) || [];
      let gpicked = null;
      while (gpool.length > 0) {
        const cand = gpool.shift();
        if (!usedSourcesGlobal.has(cand.source)) {
          gpicked = cand;
          usedSourcesGlobal.add(cand.source);
          break;
        }
      }
      if (gpicked) {
        artistAssignedPhoto.set(row.artist, gpicked);
        assignments.set(row.id, {
          item: gpicked,
          kind: 'environment',
          description: `Fotografía referencial de concierto · ${row.category}`,
        });
      } else {
        pending.push(row);
      }
    }
  }

  // Pass 2: Synthetic regional projects
  const synthRows = illRows.filter(r => r.artist.includes(' · '));
  for (const row of synthRows) {
    const gpool = genrePools.get(row.category) || [];
    let picked = null;
    while (gpool.length > 0) {
      const cand = gpool.shift();
      if (!usedSourcesGlobal.has(cand.source)) {
        picked = cand;
        usedSourcesGlobal.add(cand.source);
        break;
      }
    }
    if (!picked) {
      // Try festival / general concert pool if genre pool exhausted
      for (const fallbackGenre of ['festivales', 'rock-indie', 'fiestas', 'electronica']) {
        const fpool = genrePools.get(fallbackGenre) || [];
        while (fpool.length > 0) {
          const cand = fpool.shift();
          if (!usedSourcesGlobal.has(cand.source)) {
            picked = cand;
            usedSourcesGlobal.add(cand.source);
            break;
          }
        }
        if (picked) break;
      }
    }
    if (picked) {
      assignments.set(row.id, {
        item: picked,
        kind: 'environment',
        description: `Fotografía referencial de concierto · ${row.category}`,
      });
    } else {
      pending.push(row);
    }
  }

  console.log(`Assigned ${assignments.size}/${illRows.length} events. Pending: ${pending.length}`);

  // 4. Download & convert to WebP via Playwright
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const failedDownloads = [];

  try {
    let processed = 0;
    for (const row of illRows) {
      const assigned = assignments.get(row.id);
      if (!assigned) continue;
      const cacheKey = createHash('sha1').update(assigned.item.source).digest('hex').slice(0, 16);
      let bytes = await downloadPhoto(assigned.item, cacheKey);

      // If download failed, try another candidate from the genre pool
      if (!bytes) {
        const gpool = genrePools.get(row.category) || genrePools.get('festivales') || [];
        while (gpool.length > 0 && !bytes) {
          const alt = gpool.shift();
          if (usedSourcesGlobal.has(alt.source)) continue;
          const altKey = createHash('sha1').update(alt.source).digest('hex').slice(0, 16);
          const altBytes = await downloadPhoto(alt, altKey);
          if (altBytes) {
            usedSourcesGlobal.add(alt.source);
            assigned.item = alt;
            assigned.kind = 'environment';
            assigned.description = `Fotografía referencial de concierto · ${row.category}`;
            bytes = altBytes;
          }
        }
      }

      if (!bytes) {
        failedDownloads.push(row.id);
        continue;
      }

      const encodings = await page.evaluate(async raw => {
        const bin = atob(raw);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        const bitmap = await createImageBitmap(new Blob([arr], { type: 'image/jpeg' }));
        const widths = [...new Set([Math.min(480, bitmap.width), Math.min(1280, bitmap.width)])];
        return widths.map(width => {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = Math.round(bitmap.height * width / bitmap.width);
          canvas.getContext('2d').drawImage(bitmap, 0, 0, width, canvas.height);
          return { width, height: canvas.height, data: canvas.toDataURL('image/webp', 0.84).split(',')[1] };
        });
      }, bytes.toString('base64'));

      const variants = [];
      for (const { width, height, data } of encodings) {
        const name = `${row.id}-${width}.webp`;
        const output = Buffer.from(data, 'base64');
        assert.equal(output.subarray(8, 12).toString(), 'WEBP', `Invalid WEBP for ${row.id}`);
        await writeFile(`${FOLDER}/${name}`, output);
        variants.push({
          width,
          height,
          src: `/img/national-024/${name}`,
          bytes: output.length,
          sha256: createHash('sha256').update(output).digest('hex'),
        });
      }

      const credit = {
        author: assigned.item.author,
        source: assigned.item.source,
        license: assigned.item.license,
        licenseUrl: assigned.item.licenseUrl,
        details: `/img/national-024/creditos.html#${row.id}`,
        changes: 'Redimensionado y conversión a WebP local. Recorte visual adaptable en la interfaz.',
      };
      const src = variants.at(-1).src;
      const srcSet = variants.map(v => `${v.src} ${v.width}w`).join(', ');
      const position = '50% 38%';

      manifest[row.id] = {
        src,
        srcSet,
        position,
        kind: assigned.kind,
        alt: assigned.description,
        credit,
      };

      // Update row in matriz
      row.kind = assigned.kind;
      row.author = credit.author;
      row.source = credit.source;
      row.license = credit.license;
      row.licenseUrl = credit.licenseUrl;
      row.details = credit.details;
      row.changes = credit.changes;
      row.position = position;
      row.variants = variants;
      row.quality = assigned.kind === 'artist'
        ? 'Fotografía documental de presentación en vivo (Wikimedia Commons); variantes WebP verificadas'
        : 'Fotografía real referencial de concierto del mismo género (Wikimedia Commons); variantes WebP verificadas';

      processed++;
      if (processed % 25 === 0 || processed === illRows.length) {
        console.log(`Converted ${processed}/${illRows.length} real photos to WebP...`);
      }
    }
  } finally {
    await browser.close();
  }

  // 5. Write national-media.json, matriz-fotografica.json, creditos.html, audit-medios.json, and galeria-200-portadas.html
  await writeFile('frontend/src/data/national-media.json', JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(`${PHASE}/evidencias/matriz-fotografica.json`, JSON.stringify(matriz, null, 2) + '\n');

  const types = { illustration: 0, environment: 0, artist: 0 };
  for (const r of matriz) {
    types[r.kind] = (types[r.kind] || 0) + 1;
  }
  await writeFile(`${PHASE}/evidencias/audit-medios.json`, JSON.stringify({
    publicationCount: matriz.length,
    types,
    failedDownloads,
    pending: pending.map(p => p.id),
    decoded: matriz.length - failedDownloads.length - pending.length,
  }, null, 2) + '\n');

  const creditItems = matriz
    .filter(r => manifest[r.id])
    .map(r => {
      const m = manifest[r.id];
      return `<li id="${escapeHtml(r.id)}"><strong>${escapeHtml(r.title)}</strong> (${escapeHtml(r.artist)}) — ${escapeHtml(m.alt)} · ${escapeHtml(m.credit.author)} · <a href="${escapeHtml(m.credit.source)}">Fuente</a> · <a href="${escapeHtml(m.credit.licenseUrl)}">${escapeHtml(m.credit.license)}</a>. ${escapeHtml(m.credit.changes)}</li>`;
    });

  await writeFile(
    `${FOLDER}/creditos.html`,
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Créditos fotográficos · AFORO</title></head><body><main><h1>Créditos del catálogo fotográfico académico (200 eventos)</h1><p>Fotografías reales de presentaciones musicales y conciertos con licencia libre para simulaciones académicas sin afiliación ni venta oficial.</p><ul>\n${creditItems.join('\n')}\n</ul></main></body></html>\n`
  );

  // Build visual review HTML gallery of all 200 covers
  const cards = matriz.map((r, idx) => {
    const imgSrc = r.cover
      ? `../../../frontend/public${r.cover}`
      : `../../../frontend/public${r.variants?.[0]?.src || ''}`;
    const badge = r.kind === 'artist' ? 'Artista en vivo' : r.kind === 'environment' ? 'Concierto referencial' : 'ILUSTRACIÓN';
    const badgeClass = r.kind === 'artist' ? 'artist' : r.kind === 'environment' ? 'env' : 'ill';
    return `<article class="card">
      <div class="thumb"><img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(r.title)}" loading="lazy"></div>
      <div class="meta">
        <span class="badge ${badgeClass}">#${idx + 1} · ${badge}</span>
        <h3>${escapeHtml(r.title)}</h3>
        <p class="artist">${escapeHtml(r.artist)} · <em>${escapeHtml(r.category)}</em></p>
        <p class="credit">${escapeHtml(r.author)} · <a href="${escapeHtml(r.source)}" target="_blank" rel="noreferrer">${escapeHtml(r.license)}</a></p>
      </div>
    </article>`;
  });

  const galleryHtml = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>AFORO · Galería de revisión visual (200 portadas reales)</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#0d0e12;color:#f3f4f6;margin:0;padding:24px}
    header{max-width:1440px;margin:0 auto 24px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:12px;border-bottom:1px solid #262934;padding-bottom:16px}
    h1{margin:0;font-size:1.5rem}
    .stats{display:flex;gap:12px;font-size:.9rem;color:#cbd5e1}
    .grid{max-width:1440px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}
    .card{background:#161822;border:1px solid #262934;border-radius:10px;overflow:hidden;display:flex;flex-direction:column}
    .thumb{aspect-ratio:16/10;background:#0a0b0e;overflow:hidden}
    .thumb img{width:100%;height:100%;object-fit:cover;display:block}
    .meta{padding:10px 12px;display:flex;flex-direction:column;gap:4px}
    .badge{display:inline-block;width:fit-content;font-size:.7rem;font-weight:600;padding:2px 7px;border-radius:999px;text-transform:uppercase;letter-spacing:.04em}
    .badge.artist{background:#14532d;color:#bbf7d0}
    .badge.env{background:#1e3a8a;color:#bfdbfe}
    .badge.ill{background:#7f1d1d;color:#fecaca}
    h3{margin:2px 0 0;font-size:.92rem;line-height:1.25}
    .artist{margin:0;font-size:.78rem;color:#cbd5e1}
    .credit{margin:2px 0 0;font-size:.72rem;color:#94a3b8}
    .credit a{color:#93c5fd;text-decoration:none}
  </style>
</head>
<body>
  <header>
    <h1>AFORO · Galería de revisión visual de las 200 portadas</h1>
    <div class="stats">
      <span>Total: <strong>${matriz.length}</strong></span>
      <span>Artista en vivo: <strong>${types.artist}</strong></span>
      <span>Concierto referencial: <strong>${types.environment}</strong></span>
      <span>Ilustraciones: <strong>${types.illustration}</strong></span>
    </div>
  </header>
  <section class="grid">
    ${cards.join('\n')}
  </section>
</body>
</html>\n`;

  await writeFile(`${PHASE}/evidencias/galeria-200-portadas.html`, galleryHtml);

  console.log('DONE:', { types, failedDownloads: failedDownloads.length, pending: pending.length });
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
