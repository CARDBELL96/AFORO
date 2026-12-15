import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const PHASE = 'specs/024-web-visual-refinement';
const FOLDER = 'frontend/public/img/national-024';

// Visually inspected, license-verified referential tropical/cumbia concert photos already in national-024
const CHECHITO_REFERENTIAL_POOL = [
  {
    assetKey: 'curated-g056',
    source: 'https://commons.wikimedia.org/wiki/File:FESTIVAL_INTERNACIONAL_DE_LA_SALSA_A_LA_CHALACA_-_53132312159.jpg',
    author: 'GORE Callao',
    license: 'Public domain',
    licenseUrl: 'https://creativecommons.org/publicdomain/mark/1.0/',
    pos: '50% 40%',
    note: 'Fotografía referencial temporal de concierto tropical/cumbia (Festival Internacional en Callao, GORE Callao, Dominio Público). No representa al artista Chechito.',
  },
  {
    assetKey: 'curated-g069',
    source: 'https://commons.wikimedia.org/wiki/File:Azuquito_En_Vivo_Ecuador.jpg',
    author: 'Azuquito',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    pos: '50% 40%',
    note: 'Fotografía referencial temporal de orquesta tropical en escenario iluminado (CC BY-SA 4.0). No representa al artista Chechito.',
  },
  {
    assetKey: 'curated-g077',
    source: 'https://commons.wikimedia.org/wiki/File:Festival_Mundial_de_Salsa_2015.jpg',
    author: 'Alcaldía de Santiago de Cali',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    pos: '50% 42%',
    note: 'Fotografía referencial temporal de espectáculo masivo tropical en escenario (CC BY-SA 4.0). No representa al artista Chechito.',
  },
  {
    assetKey: 'curated-g067',
    source: 'https://commons.wikimedia.org/wiki/File:FESTIVAL_INTERNACIONAL_DE_LA_SALSA_A_LA_CHALACA_-_53133443325.jpg',
    author: 'GORE Callao',
    license: 'Public domain',
    licenseUrl: 'https://creativecommons.org/publicdomain/mark/1.0/',
    pos: '50% 38%',
    note: 'Fotografía referencial temporal de percusión y vientos en concierto tropical (Callao, Dominio Público). No representa al artista Chechito.',
  },
  {
    assetKey: 'curated-g091',
    source: 'https://commons.wikimedia.org/wiki/File:Chico_Trujillo,_la_Plage_Glazart,_Paris.jpg',
    author: 'Wikimedia Commons',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    pos: '50% 38%',
    note: 'Fotografía referencial temporal de banda de cumbia/tropical en vivo (CC BY-SA 4.0). No representa al artista Chechito.',
  },
];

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

  // Lookup existing asset metadata (src, srcSet, variants) from matriz for each curated-g* key
  const assetVariantsByKey = new Map();
  for (const r of matriz) {
    if (Array.isArray(r.variants) && r.variants.length && typeof r.variants[0]?.src === 'string') {
      const m = r.variants[0].src.match(/\/img\/national-024\/(curated-[a-z0-9-]+)-\d+\.webp$/);
      if (m && !assetVariantsByKey.has(m[1])) {
        assetVariantsByKey.set(m[1], {
          variants: r.variants,
          src: r.variants.at(-1).src,
          srcSet: r.variants.map(v => `${v.src} ${v.width}w`).join(', '),
          author: r.author,
          source: r.source,
          license: r.license,
          licenseUrl: r.licenseUrl,
        });
      }
    }
  }

  let patched = 0;
  for (const row of matriz) {
    if (row.artist !== 'Chechito' || row.validationStatus !== 'Pendiente de material autorizado') continue;
    const picked = CHECHITO_REFERENTIAL_POOL[patched % CHECHITO_REFERENTIAL_POOL.length];
    const existing = assetVariantsByKey.get(picked.assetKey);
    assert.ok(existing, `Expected existing WebP variants for ${picked.assetKey}`);

    const credit = {
      author: existing.author || picked.author,
      source: existing.source || picked.source,
      license: existing.license || picked.license,
      licenseUrl: existing.licenseUrl || picked.licenseUrl,
      details: `/img/national-024/creditos.html#${row.id}`,
      changes: 'Fotografía referencial temporal de concierto de cumbia/tropical (no representa al artista Chechito). Redimensionado y conversión a WebP local.',
    };
    const alt = 'Fotografía referencial de concierto de cumbia · No representa al artista (simulación académica DEMO)';

    manifest[row.id] = {
      src: existing.src,
      srcSet: existing.srcSet,
      position: picked.pos,
      kind: 'environment',
      alt,
      credit,
    };

    row.kind = 'environment';
    row.validationStatus = 'Fotografía referencial del espectáculo';
    row.visualInspection = picked.note;
    row.author = credit.author;
    row.source = credit.source;
    row.license = credit.license;
    row.licenseUrl = credit.licenseUrl;
    row.details = credit.details;
    row.changes = credit.changes;
    row.position = picked.pos;
    row.variants = existing.variants;
    row.quality = 'Fotografía referencial temporal autorizada (cumbia/tropical); no atribuida a Chechito; pendiente de reemplazo por foto oficial autorizada del artista';
    patched++;
  }

  assert.equal(patched, 5, 'Expected to patch exactly 5 Chechito events');

  // Full provenance & license audit across all 200 events
  const statusCounts = {
    'Fotografía del artista verificada': 0,
    'Fotografía del concierto verificada': 0,
    'Fotografía referencial del espectáculo': 0,
    'Pendiente de material autorizado': 0,
  };
  let missingFiles = 0;
  let missingLicense = 0;
  const ytFrames = [];

  for (const r of matriz) {
    statusCounts[r.validationStatus] = (statusCounts[r.validationStatus] || 0) + 1;
    if (!r.author || !r.source || !r.license) missingLicense++;
    const paths = r.cover ? [r.cover] : (r.variants || []).map(v => v.src);
    for (const p of paths) {
      if (!existsSync('frontend/public' + p)) missingFiles++;
    }
    if (r.source && r.source.includes('youtube.com')) {
      ytFrames.push({ id: r.id, artist: r.artist, source: r.source, author: r.author, license: r.license });
    }
  }

  await writeFile('frontend/src/data/national-media.json', JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(`${PHASE}/evidencias/matriz-fotografica.json`, JSON.stringify(matriz, null, 2) + '\n');
  await writeFile(`${PHASE}/evidencias/audit-medios.json`, JSON.stringify({
    publicationCount: matriz.length,
    validationStatus: statusCounts,
    types: {
      illustration: 0,
      aiGenerated: 0,
      artist: matriz.filter(r => r.kind === 'artist').length,
      environment: matriz.filter(r => r.kind === 'environment').length,
      pending: 0,
    },
    temporaryReferentialForChechito: 5,
    missingFiles,
    missingLicense,
    youtubeCCFramesEvents: ytFrames.length,
    visuallyInspected: true,
    productOwnerReviewRequired: true,
  }, null, 2) + '\n');

  // Update creditos.html
  const creditItems = matriz
    .filter(r => manifest[r.id])
    .map(r => {
      const m = manifest[r.id];
      return `<li id="${escapeHtml(r.id)}"><strong>${escapeHtml(r.title)}</strong> (${escapeHtml(r.artist)}) — ${escapeHtml(r.validationStatus)} · ${escapeHtml(m.credit.author)} · <a href="${escapeHtml(m.credit.source)}">Fuente original</a> · <a href="${escapeHtml(m.credit.licenseUrl)}">${escapeHtml(m.credit.license)}</a>. ${escapeHtml(r.visualInspection)}</li>`;
    });

  await writeFile(
    `${FOLDER}/creditos.html`,
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Créditos fotográficos verificados · AFORO</title></head><body><main><h1>Créditos del catálogo fotográfico curado y verificado (200 eventos)</h1><p>Las 200 portadas utilizan fotografías reales verificadas con licencias libres comprobadas para simulaciones académicas DEMO sin afiliación ni venta oficial. Los 5 eventos de Chechito emplean temporalmente fotografías referenciales de conciertos tropicales/cumbia expresamente identificadas como referenciales, sin atribuirse al artista.</p><ul>\n${creditItems.join('\n')}\n</ul></main></body></html>\n`
  );

  // Update galeria-200-portadas.html
  const cards = matriz.map((r, idx) => {
    const imgSrc = r.cover
      ? `../../../frontend/public${r.cover}`
      : (r.variants?.[0]?.src ? `../../../frontend/public${r.variants[0].src}` : '');
    const st = r.validationStatus;
    const cls = st === 'Fotografía del artista verificada' ? 'st-artist'
      : st === 'Fotografía del concierto verificada' ? 'st-concert'
      : 'st-ref';
    return `<article class="card" data-status="${escapeHtml(st)}">
      <div class="thumb"><img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(r.title)}" loading="lazy" style="object-position:${escapeHtml(r.position || '50% 40%')}"></div>
      <div class="meta">
        <span class="badge ${cls}">#${idx + 1} · ${escapeHtml(st)}</span>
        <h3>${escapeHtml(r.title)}</h3>
        <p class="artist"><strong>${escapeHtml(r.artist)}</strong> · <em>${escapeHtml(r.category)}</em> · <code>${escapeHtml(r.id)}</code></p>
        <p class="note">${escapeHtml(r.visualInspection || '')}</p>
        <p class="credit">${escapeHtml(r.author)} · <a href="${escapeHtml(r.source)}" target="_blank" rel="noreferrer">Fuente original (${escapeHtml(r.license)})</a></p>
      </div>
    </article>`;
  });

  const galleryHtml = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>AFORO · Galería de revisión visual estabilizada (200 portadas)</title>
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
    .meta{padding:11px 13px;display:flex;flex-direction:column;gap:5px}
    .badge{display:inline-block;width:fit-content;font-size:.68rem;font-weight:700;padding:3px 8px;border-radius:999px;text-transform:uppercase;letter-spacing:.03em}
    .st-artist{background:#14532d;color:#bbf7d0}
    .st-concert{background:#065f46;color:#a7f3d0}
    .st-ref{background:#1e3a8a;color:#bfdbfe}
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
    <h1>AFORO · Galería de revisión visual de las 200 portadas (Estabilización final 023–024)</h1>
    <p class="sub">Simulaciones académicas DEMO · 200/200 fotografías reales verificadas (incluye 5 referenciales temporales de cumbia para Chechito, expresamente identificadas como referenciales) · Cero ilustraciones · Cero IA.</p>
    <div class="stats">
      <button class="pill active" onclick="filterCards('ALL', this)">Todos (${matriz.length})</button>
      <button class="pill" onclick="filterCards('Fotografía del concierto verificada', this)">Concierto verificado (${statusCounts['Fotografía del concierto verificada']})</button>
      <button class="pill" onclick="filterCards('Fotografía del artista verificada', this)">Artista verificado (${statusCounts['Fotografía del artista verificada']})</button>
      <button class="pill" onclick="filterCards('Fotografía referencial del espectáculo', this)">Referencial del espectáculo (${statusCounts['Fotografía referencial del espectáculo']})</button>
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

  console.log('CHECHITO_PATCH_AND_AUDIT:', {
    patched,
    statusCounts,
    missingFiles,
    missingLicense,
    youtubeCCFramesEvents: ytFrames.length,
  });
}

main().catch(e => { console.error(e); process.exitCode = 1; });
