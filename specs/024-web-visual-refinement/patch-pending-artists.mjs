import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const PHASE = 'specs/024-web-visual-refinement';
const FOLDER = 'frontend/public/img/national-024';
const SRC_DIR = 'test-results/024-pending-4';

// Visually inspected & license-verified (CC BY 3.0) assets for 3 of the 4 pending artists
const NEW_VERIFIED_ARTISTS = {
  'Armonía 10': [
    {
      assetKey: 'curated-armonia10-y06',
      localFile: `${SRC_DIR}/Y06.jpg`,
      // sddefault is 640x480 with 60px black letterbox bars top & bottom -> crop cleanly to 640x360 (16:9)
      crop: { x: 0, y: 60, w: 640, h: 360 },
      source: 'https://www.youtube.com/watch?v=k1aEi8WH6ZM',
      author: 'Transparencia Informativa (YouTube)',
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      status: 'Fotografía del concierto verificada',
      pos: '50% 30%',
      note: 'Inspeccionada visualmente (Y06): Armonía 10 en concierto en vivo en Huacho con sus camisas a cuadros características, vocalistas en micrófonos y orquesta en escena (fotograma YouTube CC BY 3.0, sin barras negras).',
    },
  ],
  'Pelo D’Ambrosio': [
    {
      assetKey: 'curated-pelodambrosio-y10',
      localFile: `${SRC_DIR}/Y10.jpg`,
      source: 'https://www.youtube.com/watch?v=iUwKlQvlvKY',
      author: 'Daniel Gutierrez (YouTube)',
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      status: 'Fotografía del concierto verificada',
      pos: '50% 55%',
      note: 'Inspeccionada visualmente (Y10): Pelo D’Ambrosio tocando guitarra blanca en concierto en vivo junto a su banda (fotograma HD 1280×720, YouTube CC BY 3.0).',
    },
    {
      assetKey: 'curated-pelodambrosio-y08',
      localFile: `${SRC_DIR}/Y08.jpg`,
      source: 'https://www.youtube.com/watch?v=3bwrdQ9CGsE',
      author: 'Jorge Betalleluz (YouTube)',
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      status: 'Fotografía del concierto verificada',
      pos: '50% 48%',
      note: 'Inspeccionada visualmente (Y08): Serenata a Huancayo 2017, concierto nocturno en vivo de Pelo D’Ambrosio ante multitud (fotograma HD 1280×720, YouTube CC BY 3.0).',
    },
    {
      assetKey: 'curated-pelodambrosio-y09',
      localFile: `${SRC_DIR}/Y09.jpg`,
      source: 'https://www.youtube.com/watch?v=55BG1bZcgUM',
      author: 'Joseph Ord (YouTube)',
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      status: 'Fotografía del concierto verificada',
      pos: '50% 48%',
      note: 'Inspeccionada visualmente (Y09): Concierto nocturno en vivo de Pelo D’Ambrosio en Lurín 2015 con banda y público (fotograma HD 1280×720, YouTube CC BY 3.0).',
    },
  ],
  'Uchpa': [
    {
      assetKey: 'curated-uchpa-y12',
      localFile: `${SRC_DIR}/Y12.jpg`,
      source: 'https://www.youtube.com/watch?v=j1rgPk2hXbU',
      author: 'Historias de Rock Nacional (YouTube)',
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      status: 'Fotografía del concierto verificada',
      pos: '50% 38%',
      note: 'Inspeccionada visualmente (Y12): Uchpa en vivo en Lima Vive Rock 2014 con Danzante de Tijeras en el escenario ante multitud nocturna (fotograma HD 1280×720, YouTube CC BY 3.0).',
    },
    {
      assetKey: 'curated-uchpa-y13',
      localFile: `${SRC_DIR}/Y13.jpg`,
      source: 'https://www.youtube.com/watch?v=a6VMfxvRzKk',
      author: 'gronchoticarecords (YouTube)',
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      status: 'Fotografía del concierto verificada',
      pos: '50% 42%',
      note: 'Inspeccionada visualmente (Y13): Uchpa tocando en vivo sobre escenario al aire libre con danzantes y público alzando las manos (fotograma HD 1280×720, YouTube CC BY 3.0).',
    },
  ],
};

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function main() {
  const manifest = JSON.parse(await readFile('frontend/src/data/national-media.json', 'utf8'));
  const matriz = JSON.parse(await readFile(`${PHASE}/evidencias/matriz-fotografica.json`, 'utf8'));
  assert.equal(matriz.length, 200);

  // 1. Convert ONLY the 6 newly approved images to WebP (480w and 1280w/native)
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const converted = new Map();

  try {
    for (const list of Object.values(NEW_VERIFIED_ARTISTS)) {
      for (const item of list) {
        const bytes = await readFile(item.localFile);
        const encodings = await page.evaluate(async ({ raw, crop }) => {
          const bin = atob(raw);
          const arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          const bitmap = await createImageBitmap(new Blob([arr], { type: 'image/jpeg' }));
          const sx = crop ? crop.x : 0;
          const sy = crop ? crop.y : 0;
          const sw = crop ? crop.w : bitmap.width;
          const sh = crop ? crop.h : bitmap.height;
          const widths = [...new Set([Math.min(480, sw), Math.min(1280, sw)])];
          return widths.map(width => {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = Math.round(sh * width / sw);
            canvas.getContext('2d').drawImage(bitmap, sx, sy, sw, sh, 0, 0, width, canvas.height);
            return { width, height: canvas.height, data: canvas.toDataURL('image/webp', 0.86).split(',')[1] };
          });
        }, { raw: bytes.toString('base64'), crop: item.crop || null });

        const variants = [];
        for (const { width, height, data } of encodings) {
          const fname = `${item.assetKey}-${width}.webp`;
          const output = Buffer.from(data, 'base64');
          assert.equal(output.subarray(8, 12).toString(), 'WEBP');
          await writeFile(`${FOLDER}/${fname}`, output);
          variants.push({
            width,
            height,
            src: `/img/national-024/${fname}`,
            bytes: output.length,
            sha256: createHash('sha256').update(output).digest('hex'),
          });
        }
        converted.set(item.assetKey, {
          variants,
          src: variants.at(-1).src,
          srcSet: variants.map(v => `${v.src} ${v.width}w`).join(', '),
          item,
        });
        console.log(`Converted ${item.assetKey}: ${variants.map(v => `${v.width}x${v.height} (${v.bytes}B)`).join(', ')}`);
      }
    }
  } finally {
    await browser.close();
  }

  // 2. Patch ONLY pending events belonging to Armonía 10, Pelo D’Ambrosio, Uchpa (preserve all 179 existing!)
  const seq = new Map();
  let patchedCount = 0;

  for (const row of matriz) {
    if (row.validationStatus !== 'Pendiente de material autorizado') continue;
    if (NEW_VERIFIED_ARTISTS[row.artist]) {
      const pool = NEW_VERIFIED_ARTISTS[row.artist];
      const idx = seq.get(row.artist) || 0;
      seq.set(row.artist, idx + 1);
      const picked = pool[idx % pool.length];
      const asset = converted.get(picked.assetKey);
      const credit = {
        author: picked.author,
        source: picked.source,
        license: picked.license,
        licenseUrl: picked.licenseUrl,
        details: `/img/national-024/creditos.html#${row.id}`,
        changes: picked.crop
          ? 'Extracción de fotograma CC BY, recorte de franjas negras, redimensionado y conversión a WebP local.'
          : 'Extracción de fotograma HD CC BY, redimensionado y conversión a WebP local.',
      };
      const alt = `${row.artist} · Fotografía verificada de concierto en vivo (evento académico DEMO)`;

      manifest[row.id] = {
        src: asset.src,
        srcSet: asset.srcSet,
        position: picked.pos,
        kind: 'artist',
        alt,
        credit,
      };

      row.kind = 'artist';
      row.validationStatus = picked.status;
      row.visualInspection = picked.note;
      row.author = credit.author;
      row.source = credit.source;
      row.license = credit.license;
      row.licenseUrl = credit.licenseUrl;
      row.details = credit.details;
      row.changes = credit.changes;
      row.position = picked.pos;
      row.variants = asset.variants;
      row.quality = `${picked.status}; inspección visual y verificación de licencia CC BY 3.0 en fuente original`;
      patchedCount++;
    } else if (row.artist === 'Chechito') {
      const updatedReason = 'Sin fotografía ni fotograma con licencia libre verificable tras búsqueda ampliada en Wikipedia, Wikimedia Commons, Openverse, Flickr y YouTube Creative Commons. Candidatas promocionales/prensa sin autorización libre registradas en informe sin incorporar al producto.';
      manifest[row.id].reason = updatedReason;
      row.visualInspection = updatedReason;
    }
  }

  // Recount statuses cleanly
  const statusCounts = {
    'Fotografía del artista verificada': 0,
    'Fotografía del concierto verificada': 0,
    'Fotografía referencial del espectáculo': 0,
    'Pendiente de material autorizado': 0,
  };
  for (const r of matriz) {
    statusCounts[r.validationStatus] = (statusCounts[r.validationStatus] || 0) + 1;
  }

  // 3. Save national-media.json, matriz-fotografica.json, audit-medios.json
  await writeFile('frontend/src/data/national-media.json', JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(`${PHASE}/evidencias/matriz-fotografica.json`, JSON.stringify(matriz, null, 2) + '\n');
  await writeFile(`${PHASE}/evidencias/audit-medios.json`, JSON.stringify({
    publicationCount: matriz.length,
    uniqueVerifiedWebpAssets: 103 + converted.size,
    validationStatus: statusCounts,
    types: {
      illustration: 0,
      aiGenerated: 0,
      artist: matriz.filter(r => r.kind === 'artist').length,
      environment: matriz.filter(r => r.kind === 'environment').length,
      pending: matriz.filter(r => r.kind === 'pending').length,
    },
    pendingArtists: ['Chechito'],
    pendingEventsCount: statusCounts['Pendiente de material autorizado'],
    visuallyInspected: true,
    productOwnerReviewRequired: true,
  }, null, 2) + '\n');

  // 4. Regenerate creditos.html and galeria-200-portadas.html
  const creditItems = matriz
    .filter(r => manifest[r.id])
    .map(r => {
      const m = manifest[r.id];
      if (m.pending) {
        return `<li id="${escapeHtml(r.id)}"><strong>${escapeHtml(r.title)}</strong> (${escapeHtml(r.artist)}) — <em>Pendiente de material autorizado</em>. ${escapeHtml(m.reason)}</li>`;
      }
      return `<li id="${escapeHtml(r.id)}"><strong>${escapeHtml(r.title)}</strong> (${escapeHtml(r.artist)}) — ${escapeHtml(r.validationStatus)} · ${escapeHtml(m.credit.author)} · <a href="${escapeHtml(m.credit.source)}">Fuente original</a> · <a href="${escapeHtml(m.credit.licenseUrl)}">${escapeHtml(m.credit.license)}</a>. ${escapeHtml(r.visualInspection)}</li>`;
    });

  await writeFile(
    `${FOLDER}/creditos.html`,
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Créditos fotográficos verificados · AFORO</title></head><body><main><h1>Créditos del catálogo fotográfico curado y verificado (200 eventos)</h1><p>Todas las fotografías aprobadas (195/200) fueron verificadas documental y visualmente con licencias libres comprobadas para simulaciones académicas DEMO sin afiliación ni venta oficial. Los 5 eventos de Chechito permanecen explícitamente como pendientes de material autorizado.</p><ul>\n${creditItems.join('\n')}\n</ul></main></body></html>\n`
  );

  const cards = matriz.map((r, idx) => {
    const imgSrc = r.cover
      ? `../../../frontend/public${r.cover}`
      : (r.variants?.[0]?.src ? `../../../frontend/public${r.variants[0].src}` : '');
    const st = r.validationStatus;
    const cls = st === 'Fotografía del artista verificada' ? 'st-artist'
      : st === 'Fotografía del concierto verificada' ? 'st-concert'
      : st === 'Fotografía referencial del espectáculo' ? 'st-ref'
      : 'st-pending';
    const thumbHtml = imgSrc
      ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(r.title)}" loading="lazy" style="object-position:${escapeHtml(r.position || '50% 40%')}">`
      : `<div class="pending-box"><span>PENDIENTE DE MATERIAL AUTORIZADO</span><small>${escapeHtml(r.artist)}</small></div>`;
    const sourceHtml = r.source
      ? `<a href="${escapeHtml(r.source)}" target="_blank" rel="noreferrer">Fuente original (${escapeHtml(r.license)})</a>`
      : `<span>Sin fuente autorizada libre</span>`;

    return `<article class="card" data-status="${escapeHtml(st)}">
      <div class="thumb">${thumbHtml}</div>
      <div class="meta">
        <span class="badge ${cls}">#${idx + 1} · ${escapeHtml(st)}</span>
        <h3>${escapeHtml(r.title)}</h3>
        <p class="artist"><strong>${escapeHtml(r.artist)}</strong> · <em>${escapeHtml(r.category)}</em> · <code>${escapeHtml(r.id)}</code></p>
        <p class="note">${escapeHtml(r.visualInspection || '')}</p>
        <p class="credit">${escapeHtml(r.author)} · ${sourceHtml}</p>
      </div>
    </article>`;
  });

  const galleryHtml = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>AFORO · Galería de revisión visual curada (200 portadas)</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#0d0e12;color:#f3f4f6;margin:0;padding:24px}
    header{max-width:1520px;margin:0 auto 20px;border-bottom:1px solid #262934;padding-bottom:16px}
    h1{margin:0 0 8px;font-size:1.55rem}
    .sub{margin:0 0 14px;color:#94a3b8;font-size:.9rem}
    .stats{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px}
    .pill{border:1px solid #334155;background:#161822;color:#e2e8f0;padding:6px 12px;border-radius:999px;font-size:.82rem;cursor:pointer}
    .pill.active{background:#2563eb;border-color:#3b82f6;color:#fff}
    .grid{max-width:1520px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(265px,1fr));gap:16px}
    .card{background:#161822;border:1px solid #262934;border-radius:10px;overflow:hidden;display:flex;flex-direction:column}
    .card.hidden{display:none}
    .thumb{aspect-ratio:16/10;background:#0a0b0e;overflow:hidden}
    .thumb img{width:100%;height:100%;object-fit:cover;display:block}
    .pending-box{width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:repeating-linear-gradient(45deg,#18181b,#18181b 10px,#232329 10px,#232329 20px);color:#fbbf24;text-align:center;padding:12px;box-sizing:border-box}
    .pending-box span{font-size:.74rem;font-weight:700;letter-spacing:.05em}
    .pending-box small{color:#cbd5e1;font-size:.82rem}
    .meta{padding:11px 13px;display:flex;flex-direction:column;gap:5px}
    .badge{display:inline-block;width:fit-content;font-size:.68rem;font-weight:700;padding:3px 8px;border-radius:999px;text-transform:uppercase;letter-spacing:.03em}
    .st-artist{background:#14532d;color:#bbf7d0}
    .st-concert{background:#065f46;color:#a7f3d0}
    .st-ref{background:#1e3a8a;color:#bfdbfe}
    .st-pending{background:#78350f;color:#fde68a}
    h3{margin:2px 0 0;font-size:.92rem;line-height:1.28}
    .artist{margin:0;font-size:.78rem;color:#cbd5e1}
    .artist code{font-size:.7rem;color:#64748b}
    .note{margin:0;font-size:.73rem;color:#a1a1aa;line-height:1.35}
    .credit{margin:2px 0 0;font-size:.72rem;color:#94a3b8}
    .credit a{color:#93c5fd;text-decoration:none}
  </style>
</head>
<body>
  <header>
    <h1>AFORO · Galería de revisión visual de las 200 portadas (Curaduría verificada)</h1>
    <p class="sub">Simulaciones académicas DEMO · 195 fotografías reales verificadas · 5 casos de Chechito pendientes de autorización libre · Cero ilustraciones · Pendiente de aprobación del Product Owner.</p>
    <div class="stats">
      <button class="pill active" onclick="filterCards('ALL', this)">Todos (${matriz.length})</button>
      <button class="pill" onclick="filterCards('Fotografía del concierto verificada', this)">Concierto verificado (${statusCounts['Fotografía del concierto verificada']})</button>
      <button class="pill" onclick="filterCards('Fotografía del artista verificada', this)">Artista verificado (${statusCounts['Fotografía del artista verificada']})</button>
      <button class="pill" onclick="filterCards('Fotografía referencial del espectáculo', this)">Referencial del espectáculo (${statusCounts['Fotografía referencial del espectáculo']})</button>
      <button class="pill" onclick="filterCards('Pendiente de material autorizado', this)">Pendiente de material autorizado (${statusCounts['Pendiente de material autorizado']})</button>
    </div>
  </header>
  <section class="grid" id="grid">
    ${cards.join('\n')}
  </section>
  <script>
    function filterCards(status, btn) {
      document.querySelectorAll('.pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.card').forEach(c => {
        c.classList.toggle('hidden', status !== 'ALL' && c.dataset.status !== status);
      });
    }
  </script>
</body>
</html>\n`;

  await writeFile(`${PHASE}/evidencias/galeria-200-portadas.html`, galleryHtml);
  console.log(`PATCHED ${patchedCount} events. Final statusCounts:`, statusCounts);
}

main().catch(e => { console.error(e); process.exitCode = 1; });
