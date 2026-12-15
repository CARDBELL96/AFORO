import { writeFile, mkdir } from 'node:fs/promises';

const UA = 'AFORO-Academic-Catalog/2.0 (https://aforo-web-coral.vercel.app; UNSCH IS-488)';
const OUT_DIR = 'test-results/024-curated';

const ALLOWED_LICENSE = /^(CC BY|CC BY-SA|CC0|Public domain)/i;
const REJECT_EXT = /\.(svg|gif|ogg|ogv|webm|pdf|tif|tiff|djvu)$/i;

function stripHtml(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}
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

// Lookup exact Wikipedia articles & Wikidata entity for each of the 22 real artists
const ARTISTS = [
  { name: 'Agua Marina', es: 'Agua Marina (banda)', en: 'Agua Marina (band)', cats: ['Category:Agua Marina'] },
  { name: 'Arctic Monkeys', es: 'Arctic Monkeys', en: 'Arctic Monkeys', cats: ['Category:Arctic Monkeys in concert', 'Category:Arctic Monkeys'] },
  { name: 'Armonía 10', es: 'Armonía 10', en: 'Armonía 10', cats: ['Category:Armonía 10'] },
  { name: 'Chechito', es: 'Chechito', en: null, cats: ['Category:Chechito'] },
  { name: 'Cigarettes After Sex', es: 'Cigarettes After Sex', en: 'Cigarettes After Sex', cats: ['Category:Cigarettes After Sex'] },
  { name: 'Coldplay', es: 'Coldplay', en: 'Coldplay', cats: ['Category:Coldplay in concert', 'Category:Coldplay'] },
  { name: 'Corazón Serrano', es: 'Corazón Serrano', en: 'Corazón Serrano', cats: ['Category:Corazón Serrano'] },
  { name: 'Damaris', es: 'Damaris (cantante)', en: 'Damaris (singer)', cats: ['Category:Damaris (singer)', 'Category:Damaris Mallma'] },
  { name: 'Gorillaz', es: 'Gorillaz', en: 'Gorillaz', cats: ['Category:Gorillaz in concert', 'Category:Gorillaz'] },
  { name: 'Grupo 5', es: 'Grupo 5', en: 'Grupo 5', cats: ['Category:Grupo 5', 'Category:Christian Yaipén'] },
  { name: 'Libido', es: 'Libido (banda)', en: 'Libido (band)', cats: ['Category:Libido (band)', 'Category:Libido (Peruvian band)'] },
  { name: 'Los Mirlos', es: 'Los Mirlos', en: 'Los Mirlos', cats: ['Category:Los Mirlos'] },
  { name: 'Los Shapis', es: 'Los Shapis', en: 'Los Shapis', cats: ['Category:Los Shapis'] },
  { name: 'Manuelcha Prado', es: 'Manuelcha Prado', en: 'Manuelcha Prado', cats: ['Category:Manuelcha Prado'] },
  { name: 'Mar de Copas', es: 'Mar de Copas', en: 'Mar de Copas', cats: ['Category:Mar de Copas'] },
  { name: 'Pelo D’Ambrosio', es: "Pelo d'Ambrosio", en: "Pelo d'Ambrosio", cats: ["Category:Pelo d'Ambrosio"] },
  { name: 'Radiohead', es: 'Radiohead', en: 'Radiohead', cats: ['Category:Radiohead in concert', 'Category:Radiohead'] },
  { name: 'Tame Impala', es: 'Tame Impala', en: 'Tame Impala', cats: ['Category:Tame Impala in concert', 'Category:Tame Impala'] },
  { name: 'The 1975', es: 'The 1975', en: 'The 1975', cats: ['Category:The 1975 in concert', 'Category:The 1975'] },
  { name: 'The Strokes', es: 'The Strokes', en: 'The Strokes', cats: ['Category:The Strokes in concert', 'Category:The Strokes'] },
  { name: 'Uchpa', es: 'Uchpa', en: 'Uchpa', cats: ['Category:Uchpa'] },
  { name: 'William Luna', es: 'William Luna', en: 'William Luna', cats: ['Category:William Luna'] },
];

async function getWikiImagesAndCommonsCat(lang, title) {
  if (!title) return { files: [], commonsCat: null, pageExists: false };
  const url = `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=images|pageprops|pageimages&imlimit=30&format=json&redirects=1`;
  const data = await fetchJson(url);
  const pages = Object.values(data?.query?.pages || {});
  const page = pages[0];
  if (!page || page.missing !== undefined) return { files: [], commonsCat: null, pageExists: false };
  const files = (page.images || [])
    .map(im => im.title.replace(/^(Archivo|File):/i, 'File:'))
    .filter(f => !REJECT_EXT.test(f) && !/commons-logo|wiki|flag|icon|edit|crystal|ambox|question|symbol|padlock|stub/i.test(f));
  let commonsCat = null;
  const qid = page.pageprops?.wikibase_item;
  if (qid) {
    const wd = await fetchJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}&props=claims&format=json`);
    const claims = wd?.entities?.[qid]?.claims || {};
    const p373 = claims.P373?.[0]?.mainsnak?.datavalue?.value;
    if (p373) commonsCat = 'Category:' + p373;
    const p18 = claims.P18?.[0]?.mainsnak?.datavalue?.value;
    if (p18 && !REJECT_EXT.test(p18)) files.unshift('File:' + p18);
  }
  return { files: [...new Set(files)], commonsCat, pageExists: true, resolvedTitle: page.title, qid };
}

async function getCommonsCategoryFiles(catTitle, limit = 25) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&list=categorymembers&cmtitle=${encodeURIComponent(catTitle)}&cmtype=file&cmlimit=${limit}&format=json`;
  const data = await fetchJson(url);
  return (data?.query?.categorymembers || [])
    .map(m => m.title)
    .filter(f => !REJECT_EXT.test(f));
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
      if ((info.width || 0) < 600 || (info.height || 0) < 400) continue;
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

const COLLECTIVE_CATEGORIES = {
  urbana: ['Category:Hip hop concerts', 'Category:Rap concerts', 'Category:Hip hop performances', 'Category:Reggaeton concerts'],
  electronica: ['Category:Electronic music festivals', 'Category:Electronic music concerts', 'Category:DJs in concert', 'Category:Techno festivals'],
  festivales: ['Category:Music festivals at night', 'Category:Outdoor music festivals', 'Category:Rock festivals', 'Category:Music festivals in Peru', 'Category:Music festivals in South America'],
  fiestas: ['Category:Salsa concerts', 'Category:Salsa music', 'Category:Cumbia', 'Category:Latin music concerts'],
  'metal-punk': ['Category:Heavy metal concerts', 'Category:Punk rock concerts', 'Category:Heavy metal festivals'],
  'jazz-acustica': ['Category:Jazz concerts', 'Category:Jazz festivals', 'Category:Acoustic guitarists in concert'],
};

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const artistReport = {};

  console.log('=== RESEARCHING 22 REAL ARTISTS VIA WIKIPEDIA / WIKIDATA / COMMONS CATEGORIES ===');
  for (const a of ARTISTS) {
    const esInfo = await getWikiImagesAndCommonsCat('es', a.es);
    const enInfo = await getWikiImagesAndCommonsCat('en', a.en);
    const cats = new Set([...a.cats]);
    if (esInfo.commonsCat) cats.add(esInfo.commonsCat);
    if (enInfo.commonsCat) cats.add(enInfo.commonsCat);

    const fileSet = new Set([...esInfo.files, ...enInfo.files]);
    for (const c of cats) {
      const members = await getCommonsCategoryFiles(c, 20);
      for (const m of members) fileSet.add(m);
      await sleep(150);
    }

    const infos = await getFileInfos([...fileSet].slice(0, 35));
    // Prefer landscape or near-landscape concert photos, sort by width
    infos.sort((x, y) => (y.width / y.height > 1.1 ? 1 : 0) - (x.width / x.height > 1.1 ? 1 : 0) || y.width - x.width);
    artistReport[a.name] = {
      esPage: esInfo.resolvedTitle || null,
      enPage: enInfo.resolvedTitle || null,
      qid: esInfo.qid || enInfo.qid || null,
      categoriesChecked: [...cats],
      candidatesCount: infos.length,
      candidates: infos.slice(0, 12),
    };
    console.log(`  ${a.name.padEnd(22)} | QID: ${(esInfo.qid || enInfo.qid || 'none').padEnd(10)} | cats: ${[...cats].join(', ')} | verified JPEG candidates: ${infos.length}`);
  }

  console.log('\n=== RESEARCHING 6 COLLECTIVE GENRES VIA COMMONS CONCERT CATEGORIES ===');
  const genreReport = {};
  for (const [genre, cats] of Object.entries(COLLECTIVE_CATEGORIES)) {
    const fileSet = new Set();
    for (const c of cats) {
      const members = await getCommonsCategoryFiles(c, 35);
      for (const m of members) fileSet.add(m);
      await sleep(150);
    }
    const infos = await getFileInfos([...fileSet].slice(0, 80));
    // Filter to landscape concert photos
    const landscape = infos.filter(x => x.width >= 800 && x.width / x.height >= 1.15 && x.width / x.height <= 2.3);
    genreReport[genre] = {
      categoriesChecked: cats,
      totalJpeg: infos.length,
      landscapeCount: landscape.length,
      candidates: landscape.slice(0, 32),
    };
    console.log(`  ${genre.padEnd(16)} | total JPEG: ${infos.length} | landscape candidates: ${landscape.length}`);
  }

  await writeFile(`${OUT_DIR}/documentary-research.json`, JSON.stringify({ artistReport, genreReport }, null, 2));
  console.log(`\nSaved ${OUT_DIR}/documentary-research.json`);
}

main().catch(err => { console.error(err); process.exitCode = 1; });
