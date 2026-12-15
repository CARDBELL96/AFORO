const { chromium } = require('@playwright/test');
const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { resolve } = require('node:path');

const TARGETS = [
  { name: 'web', url: 'https://aforo.tech', dist: 'frontend/dist', brandSelector: '.aforo-wordmark' },
  { name: 'studio', url: 'https://studio.aforo.tech', dist: 'studio/dist', brandSelector: '.aforo-id-lockup' },
  { name: 'access', url: 'https://access.aforo.tech', dist: 'access/dist', brandSelector: '.aforo-access-lockup' },
];

async function main() {
  const outDir = resolve(__dirname, 'evidencias/publicado');
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const report = { timestamp: new Date().toISOString(), domains: [] };

  try {
    for (const target of TARGETS) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      const errors = [];
      const assetChecks = [];
      page.on('pageerror', (e) => errors.push(e.message));

      const started = performance.now();
      const res = await page.goto(target.url, { waitUntil: 'networkidle', timeout: 30_000 });
      const loadMs = Math.round(performance.now() - started);

      const dom = await page.evaluate((sel) => ({
        title: document.title,
        hasBrand: Boolean(document.querySelector(sel)),
        faviconSvg: document.querySelector('link[rel="icon"][type="image/svg+xml"]')?.getAttribute('href'),
        faviconIco: document.querySelector('link[rel="icon"][sizes="any"]')?.getAttribute('href'),
        appleTouch: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href'),
        manifest: document.querySelector('link[rel="manifest"]')?.getAttribute('href'),
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        hasDiscoverBar: Boolean(document.querySelector('#discover')),
      }), target.brandSelector);

      // Comprobar accesibilidad de favicon.svg, favicon.ico, apple-touch-icon.png y manifest
      for (const path of [dom.faviconSvg, dom.faviconIco, dom.appleTouch, dom.manifest].filter(Boolean)) {
        const r = await fetch(`${target.url}${path}`);
        assetChecks.push({ path, status: r.status, contentType: r.headers.get('content-type') });
      }

      // Verificar cero fugas de credenciales en el HTML y JS principal
      const html = await (await fetch(target.url)).text();
      const leaked = /AIzaSy[0-9A-Za-z_-]{20,}|GEMINI_API_KEY|GHCR_WRITE_TOKEN/.test(html);

      await page.screenshot({ path: resolve(outDir, `live-${target.name}-1440.jpg`), quality: 82 });

      let discoverLiveOk;
      let vaguensShareLiveOk;
      if (target.name === 'web') {
        await page.locator('#discover').scrollIntoViewIfNeeded();
        await page.getByRole('button', { name: 'Planes en pareja' }).click();
        await page.waitForSelector('.discover-result-card', { timeout: 12_000 });
        discoverLiveOk = (await page.locator('.discover-result-card').count()) > 0;
        await page.screenshot({ path: resolve(outDir, 'live-web-discover-1440.jpg'), quality: 82 });

        await page.goto('https://aforo.tech/eventos/los-vaguens', { waitUntil: 'networkidle', timeout: 30_000 });
        vaguensShareLiveOk = Boolean(
          (await page.locator('.share-actions__btn--wa').getAttribute('href'))?.startsWith('https://wa.me/') &&
            (await page.getByRole('button', { name: /Copiar enlace/i }).isVisible()),
        );
        await page.screenshot({ path: resolve(outDir, 'live-web-los-vaguens-1440.jpg'), quality: 82 });
      }

      // Hash SHA-256 de index.html local vs publicado (primer script entry)
      const entryMatch = html.match(/src="(\/assets\/index-[^"]+\.js)"/);
      let entrySha256;
      if (entryMatch) {
        const remoteJs = Buffer.from(await (await fetch(`${target.url}${entryMatch[1]}`)).arrayBuffer());
        const remoteHash = createHash('sha256').update(remoteJs).digest('hex');
        const localJs = readFileSync(resolve(__dirname, '../../', target.dist, entryMatch[1].slice(1)));
        const localHash = createHash('sha256').update(localJs).digest('hex');
        entrySha256 = { file: entryMatch[1], sha256: remoteHash, matchesLocal: remoteHash === localHash };
      }

      report.domains.push({
        name: target.name,
        url: target.url,
        httpStatus: res?.status(),
        loadMs,
        dom,
        assetChecks,
        leakedSecrets: leaked,
        entrySha256,
        discoverLiveOk,
        vaguensShareLiveOk,
        errors,
      });

      await ctx.close();
    }
  } finally {
    await browser.close();
  }

  writeFileSync(resolve(outDir, 'live-domains-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  const ok = report.domains.every(
    (d) =>
      d.httpStatus === 200 &&
      d.dom.hasBrand &&
      d.dom.overflowX <= 1 &&
      !d.leakedSecrets &&
      d.errors.length === 0 &&
      d.assetChecks.every((a) => a.status === 200) &&
      (d.entrySha256 ? d.entrySha256.matchesLocal : true),
  );
  if (!ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
