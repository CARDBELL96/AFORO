import { chromium } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';

const OUT = 'test-results/024-pending-4';

const CONFIRMED_ITEMS = [
  // Flickr CC BY-SA 2.0
  {
    code: 'F01', artist: 'Pelo D’Ambrosio', type: 'flickr',
    source: 'https://www.flickr.com/photos/destacados_peru/5659341380/',
    author: 'destacadosdelaño (Flickr)',
    license: 'CC BY-SA 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/',
    title: "PELO D'AMBROSIO - HUANCAYO",
    imgUrl: 'https://live.staticflickr.com/5063/5659341380_1037e42b26_b.jpg',
    fallbackImgUrl: 'https://live.staticflickr.com/5063/5659341380_1037e42b26.jpg',
  },
  // YouTube CC BY 3.0 — Armonía 10
  { code: 'Y01', artist: 'Armonía 10', type: 'yt-cc', id: 'EDng5nFQ8Bc', author: 'JC Producciones', title: 'Armonía 10 en vivo 52 Aniversario Lima', variant: 'maxresdefault' },
  { code: 'Y02', artist: 'Armonía 10', type: 'yt-cc', id: '5Fnp4il9eX4', author: 'JC Producciones', title: 'Armonía 10 Cantinera Concierto en vivo', variant: 'maxresdefault' },
  { code: 'Y03', artist: 'Armonía 10', type: 'yt-cc', id: 'mHhtFgCgHog', author: 'MrDanymusic', title: 'Armonía 10 - Hoy quiero olvidarme de ti', variant: 'hqdefault' },
  { code: 'Y04', artist: 'Armonía 10', type: 'yt-cc', id: 'WWeGesQ-pwg', author: 'MrDanymusic', title: 'Armonía 10 - Mi corazoncito', variant: 'hqdefault' },
  { code: 'Y05', artist: 'Armonía 10', type: 'yt-cc', id: 'jtKDKCWJj1A', author: 'Kumbia Sound', title: 'Armonía 10 - Me emborracho por tu amor (en vivo)', variant: 'sddefault' },
  { code: 'Y06', artist: 'Armonía 10', type: 'yt-cc', id: 'k1aEi8WH6ZM', author: 'Transparencia Informativa', title: 'Armonía 10 cierra las calles en Huacho', variant: 'sddefault' },
  { code: 'Y07', artist: 'Armonía 10', type: 'yt-cc', id: 'G6NEnq4Gw4A', author: 'whatdafaqshows', title: 'Armonía 10 - Homenaje a Makuko en vivo', variant: 'sddefault' },
  // YouTube CC BY 3.0 — Pelo D'Ambrosio
  { code: 'Y08', artist: 'Pelo D’Ambrosio', type: 'yt-cc', id: '3bwrdQ9CGsE', author: 'Jorge Betalleluz', title: "Serenata a Huancayo 2017, Pelo D'Ambrosio", variant: 'maxresdefault' },
  { code: 'Y09', artist: 'Pelo D’Ambrosio', type: 'yt-cc', id: '55BG1bZcgUM', author: 'Joseph Ord', title: "Pelo D'Ambrosio en Lurín 2015", variant: 'maxresdefault' },
  { code: 'Y10', artist: 'Pelo D’Ambrosio', type: 'yt-cc', id: 'iUwKlQvlvKY', author: 'Daniel Gutierrez', title: "Pelo D'Ambrosio - He sentido amor (en vivo)", variant: 'maxresdefault' },
  // YouTube CC BY 3.0 — Uchpa
  { code: 'Y12', artist: 'Uchpa', type: 'yt-cc', id: 'j1rgPk2hXbU', author: 'Historias de Rock Nacional', title: 'Uchpa @ Lima Vive Rock 2014', variant: 'maxresdefault' },
  { code: 'Y13', artist: 'Uchpa', type: 'yt-cc', id: 'a6VMfxvRzKk', author: 'gronchoticarecords', title: 'Uchpa - Corazón Contento', variant: 'maxresdefault' },
];

// Additional broad YouTube CC search for Chechito
const CHECHITO_YT_QUERIES = [
  'Chechito 2024',
  'Chechito 2025',
  'Chechito chicha',
  'Chechito',
  'Sergio Romero Chechito',
  'Los Complices de la Cumbia',
];

function escapeHtml(s) {
  return String(s || '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

async function fetchBuf(url) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!r.ok) return null;
    const b = Buffer.from(await r.arrayBuffer());
    return b.length > 4000 ? b : null;
  } catch { return null; }
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    locale: 'es-PE',
  });
  const ytPage = await context.newPage();

  const extraChechito = [];
  try {
    console.log('=== BROAD YOUTUBE CC SEARCH FOR CHECHITO ===');
    const seen = new Set();
    for (const q of CHECHITO_YT_QUERIES) {
      const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIwAQ%253D%253D`;
      await ytPage.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await ytPage.waitForTimeout(2000);
      const hits = await ytPage.evaluate(() => {
        return [...document.querySelectorAll('ytd-video-renderer')].slice(0, 8).map(el => {
          const a = el.querySelector('a#video-title');
          const ch = el.querySelector('ytd-channel-name a');
          const vid = (a?.getAttribute('href')?.match(/v=([A-Za-z0-9_-]{11})/) || [])[1] || '';
          return { id: vid, title: a?.getAttribute('title') || a?.textContent?.trim() || '', channel: ch?.textContent?.trim() || '' };
        }).filter(x => x.id);
      });
      console.log(`  "${q}": ${hits.length} hits ->`, hits.slice(0, 4).map(h => `${h.id}: ${h.title.slice(0, 45)}`));
      for (const h of hits) {
        if (seen.has(h.id)) continue;
        if (/chechito|c[oó]mplices|sergio romero/i.test(h.title + ' ' + h.channel)) {
          seen.add(h.id);
          extraChechito.push(h);
        }
      }
    }

    // Verify CC license on any Chechito YT hit found
    let cIdx = 14;
    for (const h of extraChechito.slice(0, 8)) {
      await ytPage.goto(`https://www.youtube.com/watch?v=${h.id}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await ytPage.waitForTimeout(2000);
      const isCC = await ytPage.evaluate(() => /Creative Commons Attribution license|Licencia de atribuci[oó]n de Creative Commons|creativecommons\.org\/licenses\/by/i.test(document.documentElement.innerHTML));
      console.log(`  Verify Chechito ${h.id} | isCC=${isCC} | ${h.channel} | ${h.title}`);
      if (isCC) {
        for (const variant of ['maxresdefault', 'sddefault', 'hqdefault']) {
          const b = await fetchBuf(`https://i.ytimg.com/vi/${h.id}/${variant}.jpg`);
          if (b) {
            CONFIRMED_ITEMS.push({
              code: `Y${cIdx++}`,
              artist: 'Chechito',
              type: 'yt-cc',
              id: h.id,
              author: h.channel,
              title: h.title,
              variant,
            });
            break;
          }
        }
      }
    }

    // Download images & build visual inspection sheet on a clean about:blank page!
    const cells = [];
    for (const item of CONFIRMED_ITEMS) {
      let buf = null;
      let usedUrl = '';
      if (item.type === 'flickr') {
        buf = await fetchBuf(item.imgUrl);
        usedUrl = item.imgUrl;
        if (!buf && item.fallbackImgUrl) {
          buf = await fetchBuf(item.fallbackImgUrl);
          usedUrl = item.fallbackImgUrl;
        }
      } else {
        usedUrl = `https://i.ytimg.com/vi/${item.id}/${item.variant}.jpg`;
        buf = await fetchBuf(usedUrl);
        item.source = `https://www.youtube.com/watch?v=${item.id}`;
        item.license = 'CC BY 3.0 (YouTube Creative Commons)';
        item.licenseUrl = 'https://creativecommons.org/licenses/by/3.0/';
      }
      if (!buf) {
        console.log(`  SKIP ${item.code}: could not download ${usedUrl}`);
        continue;
      }
      item.imgUrl = usedUrl;
      await writeFile(`${OUT}/${item.code}.jpg`, buf);
      cells.push({ ...item, b64: buf.toString('base64') });
    }

    const sheetPage = await context.newPage(); // clean about:blank, no TrustedHTML CSP!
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
    </style></head><body><h2>INSPECCIÓN VISUAL — Candidatas CC verificadas (Armonía 10, Chechito, Pelo D'Ambrosio, Uchpa)</h2><div class="grid">${
      cells.map(c => `<div class="cell"><div class="imgbox"><img src="data:image/jpeg;base64,${c.b64}"></div><div class="lbl"><strong>${escapeHtml(c.code)}</strong> · ${escapeHtml(c.artist)}<br><span>${escapeHtml(c.title.slice(0, 68))}</span><br><em>${escapeHtml(c.author)} · ${escapeHtml(c.license)}</em></div></div>`).join('')
    }</div></body></html>`;
    await sheetPage.setViewportSize({ width: 1600, height: 900 });
    await sheetPage.setContent(html, { waitUntil: 'load' });
    const h = await sheetPage.evaluate(() => document.body.scrollHeight);
    await sheetPage.setViewportSize({ width: 1600, height: h });
    await sheetPage.screenshot({ path: `${OUT}/pending-4-inspection.png`, fullPage: true });
    console.log(`Generated ${OUT}/pending-4-inspection.png with ${cells.length} verified-license candidates.`);

    await writeFile(`${OUT}/confirmed-cc-pool.json`, JSON.stringify(cells.map(({ b64, ...r }) => r), null, 2));
  } finally {
    await browser.close();
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
