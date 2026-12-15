import { writeFile, mkdir } from 'node:fs/promises';

const UA = 'AFORO-Academic-Catalog/2.0 (https://aforo-web-coral.vercel.app; UNSCH IS-488)';

async function fetchJson(url, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal });
    if (!r.ok) return { _err: r.status };
    return await r.json();
  } catch (e) {
    return { _err: e.message };
  } finally {
    clearTimeout(t);
  }
}

async function fetchText(url, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }, signal: ctrl.signal });
    if (!r.ok) return { _err: r.status };
    return await r.text();
  } catch (e) {
    return { _err: e.message };
  } finally {
    clearTimeout(t);
  }
}

async function queryOpenverse(q) {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=20`;
  const d = await fetchJson(url);
  if (d._err) return { error: d._err, results: [] };
  return {
    count: d.result_count || 0,
    results: (d.results || []).map(x => ({
      title: x.title || '',
      creator: x.creator || '',
      source: x.source,
      license: `${x.license || ''} ${x.license_version || ''}`.trim(),
      license_url: x.license_url || '',
      landing: x.foreign_landing_url || '',
      url: x.url || '',
      w: x.width,
      h: x.height,
    })),
  };
}

// Query Flickr public search page for CC-licensed photos (license=1,2,3,4,5,6,9,10 = all CC + PD)
// Note: Flickr public search HTML contains modelExport JSON with photo IDs, titles, owners, licenses, and sizes!
async function queryFlickrCC(q) {
  // l=cc (4,5,6,9,10 -> CC BY, CC BY-SA, CC0, PD; or l=commderiv / l=cc)
  // Flickr license codes: 4=CC BY, 5=CC BY-SA, 7=No known copyright, 9=CC0, 10=PDM, 1=BY-NC-SA, 2=BY-NC, 3=BY-NC-ND, 6=BY-ND
  const url = `https://www.flickr.com/search/?text=${encodeURIComponent(q)}&license=4%2C5%2C7%2C9%2C10%2C2%2C1%2C6`;
  const html = await fetchText(url);
  if (typeof html !== 'string') return { error: html._err, results: [] };
  const matches = [];
  const rx = /"id":"(\d{8,14})"[^}]*?"title":"([^"]{1,140})"[^}]*?"license":(\d+)/g;
  let m;
  const seen = new Set();
  while ((m = rx.exec(html)) && matches.length < 15) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    matches.push({ id: m[1], title: m[2], licenseCode: Number(m[3]), url: `https://www.flickr.com/photo.gne?id=${m[1]}` });
  }
  return { count: matches.length, results: matches };
}

// Also search Flickr specifically for ALL Peruvian Ministry of Culture / Gran Teatro Nacional / Gob.pe photos
async function queryFlickrDirect(q) {
  // Flickr public feeds (tags) - returns JSON without API key!
  const url = `https://www.flickr.com/services/feeds/photos_public.gne?tags=${encodeURIComponent(q)}&format=json&nojsoncallback=1`;
  const d = await fetchJson(url);
  if (d._err) return { error: d._err, results: [] };
  return {
    count: (d.items || []).length,
    results: (d.items || []).slice(0, 10).map(it => ({
      title: it.title,
      author: it.author,
      link: it.link,
      media: it.media?.m,
      tags: it.tags,
    })),
  };
}

async function main() {
  await mkdir('test-results/024-pending-4', { recursive: true });
  const targets = [
    { artist: 'Armonía 10', openverse: ['Armonia 10', 'Armonía 10'], flickr: ['Armonia 10', 'Armonía 10'], tags: 'armonia10' },
    { artist: 'Chechito', openverse: ['Chechito cumbia', 'Chechito Peru', 'Los Complices de la Cumbia'], flickr: ['Chechito cumbia', 'Chechito'], tags: 'chechito' },
    { artist: 'Pelo D’Ambrosio', openverse: ['Pelo D Ambrosio', 'Pelo D\'Ambrosio', 'Pata Amarilla'], flickr: ['Pelo D\'Ambrosio', 'Pelo D Ambrosio'], tags: 'pelodambrosio' },
    { artist: 'Uchpa', openverse: ['Uchpa rock', 'Uchpa Peru', 'Fredy Ortiz Uchpa'], flickr: ['Uchpa', 'Fredy Ortiz Uchpa'], tags: 'uchpa' },
  ];

  const report = {};
  for (const t of targets) {
    console.log(`\n========== ${t.artist} ==========`);
    const ov = [];
    for (const q of t.openverse) {
      const r = await queryOpenverse(q);
      console.log(`  Openverse "${q}": count=${r.count ?? 'ERR:' + r.error}`);
      for (const item of r.results.slice(0, 8)) {
        console.log(`    [OV] ${item.source} | ${item.license} | ${item.title.slice(0, 65)} | ${item.landing}`);
      }
      ov.push({ q, ...r });
    }
    const fl = [];
    for (const q of t.flickr) {
      const r = await queryFlickrCC(q);
      console.log(`  Flickr CC "${q}": count=${r.count ?? 'ERR:' + r.error}`);
      for (const item of r.results.slice(0, 8)) {
        console.log(`    [FL-CC] lic=${item.licenseCode} | ${item.title.slice(0, 65)} | ${item.url}`);
      }
      fl.push({ q, ...r });
    }
    const flTag = await queryFlickrDirect(t.tags);
    console.log(`  Flickr Feed tag "${t.tags}": count=${flTag.count ?? 'ERR:' + flTag.error}`);
    for (const item of flTag.results.slice(0, 5)) {
      console.log(`    [FL-TAG] ${item.title} | ${item.link}`);
    }
    report[t.artist] = { openverse: ov, flickrCC: fl, flickrFeed: flTag };
  }

  await writeFile('test-results/024-pending-4/search-results.json', JSON.stringify(report, null, 2));
  console.log('\nSaved test-results/024-pending-4/search-results.json');
}

main().catch(e => { console.error(e); process.exitCode = 1; });
