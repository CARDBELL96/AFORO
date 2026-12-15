import { chromium } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';

const OUT = 'test-results/024-pending-4';

const TARGETS = [
  { artist: 'Armonía 10', flickr: ['Armonia 10', 'Armonía 10'], yt: ['Armonia 10 concierto', 'Armonía 10 en vivo'], gob: 'Armonía 10' },
  { artist: 'Chechito', flickr: ['Chechito cumbia', 'Los Complices de la Cumbia'], yt: ['Chechito cumbia concierto', 'Chechito en vivo'], gob: 'Chechito' },
  { artist: 'Pelo D’Ambrosio', flickr: ['Pelo D\'Ambrosio', 'Pelo D Ambrosio'], yt: ['Pelo D\'Ambrosio concierto', 'Pelo D Ambrosio en vivo'], gob: 'Pelo D\'Ambrosio' },
  { artist: 'Uchpa', flickr: ['Uchpa rock', 'Uchpa Peru', 'Fredy Ortiz'], yt: ['Uchpa concierto', 'Uchpa Fredy Ortiz en vivo'], gob: 'Uchpa' },
];

async function searchFlickrPlaywright(page, query, licenseParam) {
  const url = `https://www.flickr.com/search/?text=${encodeURIComponent(query)}${licenseParam ? `&license=${licenseParam}` : ''}`;
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(2500);
    return await page.evaluate(() => {
      const links = [...document.querySelectorAll('a[href*="/photos/"]')];
      const out = [];
      const seen = new Set();
      for (const a of links) {
        const href = a.getAttribute('href') || '';
        const m = href.match(/^\/photos\/([^/]+)\/(\d{7,14})/);
        if (!m) continue;
        const full = `https://www.flickr.com/photos/${m[1]}/${m[2]}/`;
        if (seen.has(full)) continue;
        seen.add(full);
        const title = a.getAttribute('aria-label') || a.getAttribute('title') || a.textContent?.trim() || '';
        out.push({ owner: m[1], id: m[2], url: full, title: title.slice(0, 120) });
        if (out.length >= 12) break;
      }
      return out;
    });
  } catch (e) {
    return [{ error: e.message }];
  }
}

async function searchYouTubeCC(page, query) {
  // sp=EgIwAQ%253D%253D filters YouTube strictly to Creative Commons licensed videos!
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIwAQ%253D%253D`;
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(2500);
    return await page.evaluate(() => {
      const renderers = [...document.querySelectorAll('ytd-video-renderer')];
      return renderers.slice(0, 8).map(el => {
        const a = el.querySelector('a#video-title');
        const ch = el.querySelector('ytd-channel-name a');
        const href = a?.getAttribute('href') || '';
        const vid = (href.match(/v=([A-Za-z0-9_-]{11})/) || [])[1] || '';
        const badges = [...el.querySelectorAll('ytd-badge-supported-renderer')].map(b => b.textContent?.trim()).filter(Boolean);
        return {
          videoId: vid,
          title: a?.getAttribute('title') || a?.textContent?.trim() || '',
          channel: ch?.textContent?.trim() || '',
          url: vid ? `https://www.youtube.com/watch?v=${vid}` : '',
          thumb: vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : '',
          badges,
        };
      }).filter(x => x.videoId);
    });
  } catch (e) {
    return [{ error: e.message }];
  }
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    locale: 'es-PE',
  });
  const page = await context.newPage();

  const report = {};
  try {
    for (const t of TARGETS) {
      console.log(`\n================ ${t.artist} ================`);
      const flickrCC = [];
      const flickrAll = [];
      for (const q of t.flickr) {
        // 4,5,7,9,10 = CC BY, CC BY-SA, PD/No known restrictions, CC0, PDM
        const cc = await searchFlickrPlaywright(page, q, '4%2C5%2C7%2C9%2C10');
        console.log(`  Flickr CC (BY/BY-SA/PD/CC0) "${q}": ${cc.length} hits`);
        for (const h of cc.slice(0, 6)) console.log('    [FL-CC]', JSON.stringify(h));
        flickrCC.push({ q, hits: cc });

        // Also check CC BY-NC / BY-ND (1,2,3,6) just to see if any non-commercial CC exist
        const ccNc = await searchFlickrPlaywright(page, q, '1%2C2%2C3%2C6');
        console.log(`  Flickr CC-NC/ND "${q}": ${ccNc.length} hits`);
        for (const h of ccNc.slice(0, 4)) console.log('    [FL-CCNC]', JSON.stringify(h));
        flickrAll.push({ q, ccNc });
      }

      const ytCC = [];
      for (const q of t.yt) {
        const hits = await searchYouTubeCC(page, q);
        console.log(`  YouTube Creative Commons "${q}": ${hits.length} hits`);
        for (const h of hits.slice(0, 5)) console.log(`    [YT-CC] ${h.videoId} | ${h.channel} | ${h.title.slice(0, 70)} | badges=${h.badges.join(',')}`);
        ytCC.push({ q, hits });
      }

      report[t.artist] = { flickrCC, flickrAll, ytCC };
    }
  } finally {
    await browser.close();
  }

  await writeFile(`${OUT}/deep-search.json`, JSON.stringify(report, null, 2));
  console.log(`\nSaved ${OUT}/deep-search.json`);
}

main().catch(e => { console.error(e); process.exitCode = 1; });
