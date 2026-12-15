import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const UA = 'AFORO-Academic-Catalog/2.0 (https://aforo-web-coral.vercel.app; UNSCH IS-488)';
const OUT = 'test-results/024-curated';
const THUMBS = `${OUT}/thumbs`;
const SHEETS = `${OUT}/sheets`;
const ALLOWED_LICENSE = /^(CC BY|CC BY-SA|CC0|Public domain)/i;

function stripHtml(html) { return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function fetchJson(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (r.status === 429) { await sleep(2000 * (i + 1)); continue; }
      if (!r.ok) return null;
      return await r.json();
    } catch { await sleep(1000 * (i + 1)); }
  }
  return null;
}

async function getFileInfos(fileTitles) {
  if (!fileTitles.length) return [];
  const out = [];
  for (let i = 0; i < fileTitles.length; i += 20) {
    const chunk = fileTitles.slice(i, i + 20);
    const url = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(chunk.join('|'))}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1280&format=json`;
    const data = await fetchJson(url);
    for (const p of Object.values(data?.query?.pages || {})) {
      if (p.missing !== undefined) continue;
      const info = p.imageinfo?.[0];
      if (!info || info.mime !== 'image/jpeg') continue;
      if ((info.width || 0) < 500 || (info.height || 0) < 350) continue;
      const meta = info.extmetadata || {};
      const license = stripHtml(meta.LicenseShortName?.value || '');
      if (!ALLOWED_LICENSE.test(license)) continue;
      const author = stripHtml(meta.Artist?.value || meta.Credit?.value || 'Wikimedia Commons') || 'Wikimedia Commons';
      const desc = stripHtml(meta.ImageDescription?.value || '').slice(0, 200);
      const licenseUrl = meta.LicenseUrl?.value || 'https://creativecommons.org/licenses/by-sa/4.0/';
      const fileTitle = p.title.replace(/^File:/, '');
      out.push({
        file: fileTitle,
        source: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(fileTitle.replace(/ /g, '_')),
        thumbUrl: info.thumburl || info.url,
        smallThumbUrl: (info.thumburl || info.url).replace(/\/\d+px-/, '/480px-'),
        width: info.width,
        height: info.height,
        author: author.slice(0, 120),
        license,
        licenseUrl,
        desc,
      });
    }
    await sleep(200);
  }
  return out;
}

async function searchExactFiles(phrase) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch=${encodeURIComponent(phrase)}&srlimit=10&format=json`;
  const data = await fetchJson(url);
  return (data?.query?.search || []).map(x => x.title);
}

async function getCommonsCat(catTitle, limit = 40) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&list=categorymembers&cmtitle=${encodeURIComponent(catTitle)}&cmtype=file&cmlimit=${limit}&format=json`;
  const data = await fetchJson(url);
  return (data?.query?.categorymembers || []).map(m => m.title);
}

async function downloadSmallThumb(item) {
  const key = createHash('sha1').update(item.source).digest('hex').slice(0, 14);
  const path = `${THUMBS}/${key}.jpg`;
  if (existsSync(path)) {
    const b = await readFile(path);
    if (b.length > 2000 && b[0] === 0xff && b[1] === 0xd8) return { key, path, b64: b.toString('base64') };
  }
  const urls = [item.smallThumbUrl || item.thumbUrl, item.thumbUrl];
  for (const u of urls) {
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(u, { headers: { 'User-Agent': UA } });
        if (r.status === 429 || r.status === 503) { await sleep(2000 * (i + 1)); continue; }
        if (!r.ok) break;
        const b = Buffer.from(await r.arrayBuffer());
        if (b.length > 2000 && b[0] === 0xff && b[1] === 0xd8) {
          await writeFile(path, b);
          return { key, path, b64: b.toString('base64') };
        }
      } catch { await sleep(1000 * (i + 1)); }
    }
  }
  return null;
}

function escapeHtml(s) {
  return String(s || '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

async function renderSheet(page, sheetName, title, items) {
  const cards = items.map(it => `
    <div class="cell">
      <div class="imgbox"><img src="data:image/jpeg;base64,${it.b64}"></div>
      <div class="lbl"><strong>${escapeHtml(it.code)}</strong> · ${escapeHtml(it.group)}<br>
      <span>${escapeHtml(it.file.slice(0, 56))}</span><br>
      <em>${escapeHtml(it.license)} · ${it.width}×${it.height}</em></div>
    </div>`).join('');

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;padding:16px;background:#111;color:#fff;font-family:system-ui,sans-serif;width:1600px;box-sizing:border-box}
    h2{margin:0 0 12px;font-size:20px;color:#fbbf24}
    .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
    .cell{background:#1c1f26;border:1px solid #333;border-radius:8px;overflow:hidden}
    .imgbox{height:220px;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden}
    .imgbox img{width:100%;height:100%;object-fit:cover}
    .lbl{padding:8px;font-size:11px;line-height:1.35;word-break:break-word}
    .lbl strong{color:#38bdf8;font-size:13px}
    .lbl em{color:#9ca3af;font-style:normal}
  </style></head><body><h2>${escapeHtml(title)}</h2><div class="grid">${cards}</div></body></html>`;

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.setContent(html, { waitUntil: 'load' });
  const height = await page.evaluate(() => document.body.scrollHeight);
  await page.setViewportSize({ width: 1600, height });
  await page.screenshot({ path: `${SHEETS}/${sheetName}.png`, fullPage: true });
}

async function main() {
  await mkdir(THUMBS, { recursive: true });
  await mkdir(SHEETS, { recursive: true });

  const research = JSON.parse(await readFile(`${OUT}/documentary-research.json`, 'utf8'));

  // 1. Supplement Peruvian artists with exact quoted checks
  const extraArtistFiles = {
    'Grupo 5': ['File:Christian_Yaipén_en_Cuando_pienses_en_volver.jpg', ...(await searchExactFiles('"Grupo 5" Peru')), ...(await searchExactFiles('"Christian Yaipén"'))],
    'Uchpa': [...(await searchExactFiles('"Uchpa"')), ...(await searchExactFiles('"Fredy Ortiz"'))],
    'Pelo D’Ambrosio': [...(await searchExactFiles('"Pelo d\'Ambrosio"')), ...(await searchExactFiles('"Pelo D\'Ambrosio"')), ...(await searchExactFiles('"Sergio d\'Ambrosio"'))],
    'Chechito': [...(await searchExactFiles('"Chechito"'))],
    'Armonía 10': [...(await searchExactFiles('"Armonía 10"'))],
    'William Luna': [...(await searchExactFiles('"William Luna"'))],
    'Manuelcha Prado': [...(await searchExactFiles('"Manuelcha Prado"'))],
  };

  console.log('=== SUPPLEMENTAL EXACT SEARCH FOR PERUVIAN ARTISTS ===');
  for (const [artist, titles] of Object.entries(extraArtistFiles)) {
    const uniq = [...new Set(titles)];
    const infos = await getFileInfos(uniq);
    const existing = new Set((research.artistReport[artist]?.candidates || []).map(x => x.source));
    for (const info of infos) {
      if (!existing.has(info.source)) {
        research.artistReport[artist].candidates.push(info);
        existing.add(info.source);
      }
    }
    console.log(`  ${artist.padEnd(20)} -> total candidates: ${research.artistReport[artist].candidates.length} (${research.artistReport[artist].candidates.map(x => x.file).join(' | ').slice(0, 140)})`);
  }

  // 2. Supplement urbana & electronica categories if needed
  const extraGenreCats = {
    urbana: ['Category:Hip hop festivals', 'Category:Rappers in concert', 'Category:Concerts of hip hop music'],
    electronica: ['Category:EDM festivals', 'Category:DJs at work', 'Category:Electronic music performers in concert'],
    fiestas: ['Category:Salsa bands', 'Category:Cumbia concerts', 'Category:Latin American music concerts'],
  };
  for (const [genre, cats] of Object.entries(extraGenreCats)) {
    const files = new Set();
    for (const c of cats) {
      for (const m of await getCommonsCat(c, 35)) files.add(m);
    }
    const infos = await getFileInfos([...files].slice(0, 60));
    const landscape = infos.filter(x => x.width >= 800 && x.width / x.height >= 1.15 && x.width / x.height <= 2.3);
    const existing = new Set(research.genreReport[genre].candidates.map(x => x.source));
    for (const info of landscape) {
      if (!existing.has(info.source)) {
        research.genreReport[genre].candidates.push(info);
        existing.add(info.source);
      }
    }
    console.log(`  Genre ${genre}: now ${research.genreReport[genre].candidates.length} landscape candidates`);
  }

  // 3. Pick top candidates for visual inspection:
  // Artists: up to 5 per artist
  const catalog = [];
  let idx = 1;
  for (const [artist, data] of Object.entries(research.artistReport)) {
    const picks = (data.candidates || []).slice(0, 5);
    for (const item of picks) {
      const dl = await downloadSmallThumb(item);
      if (!dl) continue;
      catalog.push({
        code: `A${String(idx++).padStart(3, '0')}`,
        type: 'artist',
        group: artist,
        ...item,
        thumbKey: dl.key,
        b64: dl.b64,
      });
    }
  }
  console.log(`Downloaded ${catalog.length} artist candidate thumbnails.`);

  // Genres: up to 24 per genre (for 91 collective events, we can inspect ~140 concert photos cleanly!)
  let gIdx = 1;
  const genreItems = [];
  for (const [genre, data] of Object.entries(research.genreReport)) {
    const picks = (data.candidates || []).slice(0, 26);
    let count = 0;
    for (const item of picks) {
      if (count >= 24) break;
      const dl = await downloadSmallThumb(item);
      if (!dl) continue;
      genreItems.push({
        code: `G${String(gIdx++).padStart(3, '0')}`,
        type: 'genre',
        group: genre,
        ...item,
        thumbKey: dl.key,
        b64: dl.b64,
      });
      count++;
    }
    console.log(`Downloaded ${count} thumbnails for genre ${genre}.`);
  }

  // 4. Render contact sheets (16 images per sheet)
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const sheetFiles = [];
  try {
    for (let i = 0; i < catalog.length; i += 16) {
      const chunk = catalog.slice(i, i + 16);
      const name = `artists-${Math.floor(i / 16) + 1}`;
      await renderSheet(page, name, `ARTISTAS REALES — Plancha ${Math.floor(i / 16) + 1} (${chunk[0].code}–${chunk.at(-1).code})`, chunk);
      sheetFiles.push(`${SHEETS}/${name}.png`);
    }
    for (let i = 0; i < genreItems.length; i += 16) {
      const chunk = genreItems.slice(i, i + 16);
      const name = `genres-${Math.floor(i / 16) + 1}`;
      await renderSheet(page, name, `CONCIERTOS COLECTIVOS — Plancha ${Math.floor(i / 16) + 1} (${chunk[0].code}–${chunk.at(-1).code})`, chunk);
      sheetFiles.push(`${SHEETS}/${name}.png`);
    }
  } finally {
    await browser.close();
  }

  // Save catalog metadata without b64
  const cleanCatalog = [...catalog, ...genreItems].map(({ b64, ...rest }) => rest);
  await writeFile(`${OUT}/inspection-catalog.json`, JSON.stringify({ sheetFiles, candidates: cleanCatalog }, null, 2));
  console.log(`Generated ${sheetFiles.length} contact sheets:`, sheetFiles);
}

main().catch(err => { console.error(err); process.exitCode = 1; });
