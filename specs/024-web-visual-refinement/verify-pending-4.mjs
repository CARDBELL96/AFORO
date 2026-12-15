import { chromium } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';

const OUT = 'test-results/024-pending-4';

const FLICKR_CANDIDATES = [
  { artist: 'Pelo D’Ambrosio', url: 'https://www.flickr.com/photos/destacados_peru/5659341380/' },
  { artist: 'Uchpa', url: 'https://www.flickr.com/photos/143301808@N07/45812715922/' },
  { artist: 'Uchpa', url: 'https://www.flickr.com/photos/143301808@N07/45137683894/' },
  { artist: 'Uchpa', url: 'https://www.flickr.com/photos/143301808@N07/45862060171/' },
  { artist: 'Chechito', url: 'https://www.flickr.com/photos/gonzak/2946086462/' },
];

const YT_CANDIDATES = [
  // Armonía 10
  { artist: 'Armonía 10', id: 'EDng5nFQ8Bc' },
  { artist: 'Armonía 10', id: '5Fnp4il9eX4' },
  { artist: 'Armonía 10', id: 'mHhtFgCgHog' },
  { artist: 'Armonía 10', id: 'WWeGesQ-pwg' },
  { artist: 'Armonía 10', id: 'jtKDKCWJj1A' },
  { artist: 'Armonía 10', id: 'k1aEi8WH6ZM' },
  { artist: 'Armonía 10', id: 'G6NEnq4Gw4A' },
  // Pelo D'Ambrosio
  { artist: 'Pelo D’Ambrosio', id: '3bwrdQ9CGsE' },
  { artist: 'Pelo D’Ambrosio', id: '55BG1bZcgUM' },
  { artist: 'Pelo D’Ambrosio', id: 'iUwKlQvlvKY' },
  { artist: 'Pelo D’Ambrosio', id: 'qhMfwFEJ2zI' },
  // Uchpa
  { artist: 'Uchpa', id: 'j1rgPk2hXbU' },
  { artist: 'Uchpa', id: 'a6VMfxvRzKk' },
];

const EXTRA_CHECHITO_YT_QUERIES = [
  'Chechito y los Complices',
  'Chechito Salio el sol',
  'Chechito Pienso en ti',
  'Chechito orquesta',
  'Chechito concierto',
];

async function verifyFlickrPage(page, item) {
  try {
    await page.goto(item.url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(2500);
    const data = await page.evaluate(() => {
      const title = document.querySelector('h1.photo-title, .photo-title')?.textContent?.trim() || document.title;
      const owner = document.querySelector('a.owner-name')?.textContent?.trim() || '';
      const desc = document.querySelector('.photo-desc')?.textContent?.trim()?.slice(0, 200) || '';
      const licLink = document.querySelector('a.photo-license-url, a[href*="creativecommons.org"]');
      const licText = licLink?.textContent?.trim() || document.querySelector('.photo-license-info')?.textContent?.trim() || 'Unknown';
      const licUrl = licLink?.getAttribute('href') || '';
      const img = document.querySelector('img.main-photo') || document.querySelector('meta[property="og:image"]');
      const imgUrl = img?.getAttribute('src') || img?.getAttribute('content') || '';
      return { title, owner, desc, licText, licUrl, imgUrl };
    });
    return { ...item, ...data };
  } catch (e) {
    return { ...item, error: e.message };
  }
}

async function verifyYouTubeCC(page, item) {
  const url = `https://www.youtube.com/watch?v=${item.id}`;
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(2500);
    // Extract exact license metadata from ytInitialData / page text
    const data = await page.evaluate(() => {
      const html = document.documentElement.innerHTML;
      const isCC = /Creative Commons Attribution license|Licencia de atribuci[oó]n de Creative Commons|creativecommons\.org\/licenses\/by/i.test(html);
      const title = document.querySelector('meta[property="og:title"]')?.getAttribute('content') || document.title;
      const authorMatch = html.match(/"ownerChannelName":"([^"]+)"/);
      const channel = authorMatch ? authorMatch[1] : '';
      return { isCC, title, channel };
    });
    // Check best available thumbnail resolution (maxresdefault -> sddefault -> hqdefault)
    let bestThumb = null;
    for (const variant of ['maxresdefault', 'sddefault', 'hqdefault']) {
      const tUrl = `https://i.ytimg.com/vi/${item.id}/${variant}.jpg`;
      try {
        const r = await fetch(tUrl);
        if (r.ok) {
          const buf = Buffer.from(await r.arrayBuffer());
          if (buf.length > 8000) {
            bestThumb = { url: tUrl, variant, bytes: buf.length, b64: buf.toString('base64') };
            break;
          }
        }
      } catch {}
    }
    return { ...item, url, ...data, bestThumb };
  } catch (e) {
    return { ...item, url, error: e.message };
  }
}

async function searchYouTubeCC(page, query) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIwAQ%253D%253D`;
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(2000);
    return await page.evaluate(() => {
      return [...document.querySelectorAll('ytd-video-renderer')].slice(0, 6).map(el => {
        const a = el.querySelector('a#video-title');
        const ch = el.querySelector('ytd-channel-name a');
        const vid = (a?.getAttribute('href')?.match(/v=([A-Za-z0-9_-]{11})/) || [])[1] || '';
        return { id: vid, title: a?.getAttribute('title') || a?.textContent?.trim() || '', channel: ch?.textContent?.trim() || '' };
      }).filter(x => x.id);
    });
  } catch {
    return [];
  }
}

function escapeHtml(s) {
  return String(s || '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    locale: 'es-PE',
  });
  const page = await context.newPage();

  const verifiedFlickr = [];
  const verifiedYT = [];
  const sheetCells = [];

  try {
    console.log('=== 1. VERIFYING FLICKR CANDIDATES ON SOURCE PAGES ===');
    let idx = 1;
    for (const item of FLICKR_CANDIDATES) {
      const res = await verifyFlickrPage(page, item);
      console.log(`  [F${idx}] ${res.artist} | ${res.title} | owner=${res.owner} | lic=${res.licText} (${res.licUrl}) | img=${res.imgUrl}`);
      let b64 = null;
      if (res.imgUrl) {
        const fullUrl = res.imgUrl.startsWith('//') ? 'https:' + res.imgUrl : res.imgUrl;
        res.imgUrl = fullUrl;
        try {
          const r = await fetch(fullUrl);
          if (r.ok) b64 = Buffer.from(await r.arrayBuffer()).toString('base64');
        } catch {}
      }
      const code = `F${String(idx++).padStart(2, '0')}`;
      verifiedFlickr.push({ code, ...res });
      if (b64) {
        sheetCells.push({
          code,
          artist: res.artist,
          source: 'Flickr',
          title: res.title,
          license: `${res.licText} (${res.licUrl ? 'CC' : 'NO-CC'})`,
          b64,
        });
      }
    }

    console.log('\n=== 2. EXTRA YOUTUBE CC SEARCH FOR CHECHITO ===');
    const chechitoIds = new Set();
    for (const q of EXTRA_CHECHITO_YT_QUERIES) {
      const hits = await searchYouTubeCC(page, q);
      console.log(`  YT-CC "${q}":`, hits.map(h => `${h.id} (${h.title.slice(0, 50)})`));
      for (const h of hits) {
        if (/chechito|c[oó]mplices/i.test(h.title) && !/mix chechito.*imparables|chechito mata/i.test(h.title + ' ' + h.channel)) {
          chechitoIds.add(h.id);
        }
      }
    }
    for (const id of chechitoIds) {
      YT_CANDIDATES.push({ artist: 'Chechito', id });
    }

    console.log('\n=== 3. VERIFYING YOUTUBE CC LICENSES ON VIDEO PAGES ===');
    let yIdx = 1;
    for (const item of YT_CANDIDATES) {
      const res = await verifyYouTubeCC(page, item);
      const code = `Y${String(yIdx++).padStart(2, '0')}`;
      console.log(`  [${code}] ${res.artist} | isCC=${res.isCC} | thumb=${res.bestThumb?.variant || 'none'} | ${res.channel} | ${res.title}`);
      const { bestThumb, ...clean } = res;
      verifiedYT.push({ code, ...clean, thumbUrl: bestThumb?.url || null, thumbVariant: bestThumb?.variant || null });
      if (res.isCC && bestThumb?.b64) {
        sheetCells.push({
          code,
          artist: res.artist,
          source: `YouTube CC BY (${res.channel})`,
          title: res.title,
          license: `CC BY 3.0 · ${bestThumb.variant}`,
          b64: bestThumb.b64,
        });
      }
    }

    // Render visual inspection sheet
    if (sheetCells.length > 0) {
      const cards = sheetCells.map(c => `
        <div class="cell">
          <div class="imgbox"><img src="data:image/jpeg;base64,${c.b64}"></div>
          <div class="lbl"><strong>${escapeHtml(c.code)}</strong> · ${escapeHtml(c.artist)}<br>
          <span>${escapeHtml(c.title.slice(0, 65))}</span><br>
          <em>${escapeHtml(c.source)} · ${escapeHtml(c.license)}</em></div>
        </div>`).join('');
      const html = `<!doctype html><html><head><meta charset="utf-8"><style>
        body{margin:0;padding:16px;background:#111;color:#fff;font-family:system-ui,sans-serif;width:1600px;box-sizing:border-box}
        h2{margin:0 0 12px;font-size:20px;color:#fbbf24}
        .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
        .cell{background:#1c1f26;border:1px solid #333;border-radius:8px;overflow:hidden}
        .imgbox{height:220px;background:#000;overflow:hidden}
        .imgbox img{width:100%;height:100%;object-fit:cover}
        .lbl{padding:8px;font-size:11px;line-height:1.35}
        .lbl strong{color:#38bdf8;font-size:13px}
        .lbl em{color:#9ca3af;font-style:normal}
      </style></head><body><h2>INSPECCIÓN VISUAL — 4 Artistas Pendientes (Flickr & YouTube CC BY verificados)</h2><div class="grid">${cards}</div></body></html>`;
      await page.setViewportSize({ width: 1600, height: 900 });
      await page.setContent(html, { waitUntil: 'load' });
      const h = await page.evaluate(() => document.body.scrollHeight);
      await page.setViewportSize({ width: 1600, height: h });
      await page.screenshot({ path: `${OUT}/pending-4-inspection.png`, fullPage: true });
      console.log(`Generated ${OUT}/pending-4-inspection.png with ${sheetCells.length} candidates.`);
    }
  } finally {
    await browser.close();
  }

  await writeFile(`${OUT}/verified-candidates.json`, JSON.stringify({ verifiedFlickr, verifiedYT }, null, 2));
}

main().catch(e => { console.error(e); process.exitCode = 1; });
