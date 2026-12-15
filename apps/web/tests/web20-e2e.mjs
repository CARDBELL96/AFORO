import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('../../node_modules/playwright');
const jsQR = require('../node_modules/jsqr');

const base = (process.env.WEB_URL || 'http://127.0.0.1:4173').replace(/\/+$/, '');
const outDir = fileURLToPath(
  new URL('../../specs/022-aforo-web-2-0-integration-deploy/evidencias', import.meta.url),
);
await mkdir(outDir, { recursive: true });
const out = (name) => `${outDir}/${name}`;

async function readStripComputedStyles(locator) {
  return locator.evaluate((article) => {
    const trigger = article.querySelector('.w12-strip__trigger');
    const bar = article.querySelector('.w12-strip__bar');
    const idx = article.querySelector('.w12-strip__idx');
    const name = article.querySelector('.w12-strip__name');
    const sub = article.querySelector('.w12-strip__sub');
    const count = article.querySelector('.w12-strip__count');
    const chevron = article.querySelector('.w12-strip__chevron');
    const svg = article.querySelector('.w12-strip__chevron svg');
    const scrim = article.querySelector('.w12-strip__scrim');
    const img = article.querySelector('.w12-strip__bg img');

    const cs = (el) => window.getComputedStyle(el);
    const tCs = cs(trigger);
    const bCs = cs(bar);
    const iCs = cs(idx);
    const nCs = cs(name);
    const sCs = cs(sub);
    const cCs = cs(count);
    const chCs = cs(chevron);
    const scCs = cs(scrim);
    const imCs = cs(img);

    return {
      triggerMinHeight: tCs.minHeight,
      triggerHeight: Math.round(trigger.getBoundingClientRect().height),
      triggerBorderRadius: tCs.borderRadius,
      triggerTextAlign: tCs.textAlign,
      barMinHeight: bCs.minHeight,
      barPaddingTop: bCs.paddingTop,
      barPaddingBottom: bCs.paddingBottom,
      barGap: bCs.gap,
      barFlexDirection: bCs.flexDirection,
      barAlignItems: bCs.alignItems,
      barJustifyContent: bCs.justifyContent,
      idxFontFamily: iCs.fontFamily,
      idxFontSize: iCs.fontSize,
      idxLetterSpacing: iCs.letterSpacing,
      idxColor: iCs.color,
      nameFontFamily: nCs.fontFamily,
      nameFontSize: nCs.fontSize,
      nameFontWeight: nCs.fontWeight,
      nameLineHeight: nCs.lineHeight,
      nameLetterSpacing: nCs.letterSpacing,
      nameColor: nCs.color,
      subFontSize: sCs.fontSize,
      subColor: sCs.color,
      subMaxWidth: sCs.maxWidth,
      countFontFamily: cCs.fontFamily,
      countFontSize: cCs.fontSize,
      countPadding: `${cCs.paddingTop} ${cCs.paddingRight} ${cCs.paddingBottom} ${cCs.paddingLeft}`,
      countBorderRadius: cCs.borderRadius,
      countBg: cCs.backgroundColor,
      chevronWidth: chCs.width,
      chevronHeight: chCs.height,
      chevronRadius: chCs.borderRadius,
      svgWidth: svg?.getAttribute('width') ?? '',
      svgHeight: svg?.getAttribute('height') ?? '',
      scrimBg: scCs.backgroundImage,
      imgObjectFit: imCs.objectFit,
      imgFilter: imCs.filter,
    };
  });
}

function assertIdenticalStripStyles(featuredStyle, secondaryStyle, contextLabel, compareExactHeight) {
  const keys = [
    'triggerMinHeight',
    'triggerBorderRadius',
    'triggerTextAlign',
    'barMinHeight',
    'barPaddingTop',
    'barPaddingBottom',
    'barGap',
    'barFlexDirection',
    'barAlignItems',
    'barJustifyContent',
    'idxFontFamily',
    'idxFontSize',
    'idxLetterSpacing',
    'idxColor',
    'nameFontFamily',
    'nameFontSize',
    'nameFontWeight',
    'nameLineHeight',
    'nameLetterSpacing',
    'nameColor',
    'subFontSize',
    'subColor',
    'subMaxWidth',
    'countFontFamily',
    'countFontSize',
    'countPadding',
    'countBorderRadius',
    'countBg',
    'chevronWidth',
    'chevronHeight',
    'chevronRadius',
    'svgWidth',
    'svgHeight',
    'scrimBg',
    'imgObjectFit',
    'imgFilter',
  ];
  for (const key of keys) {
    assert.equal(
      secondaryStyle[key],
      featuredStyle[key],
      `Discrepancia en ${contextLabel} -> ${key}: destacada=${featuredStyle[key]} vs secundaria=${secondaryStyle[key]}`,
    );
  }
  if (compareExactHeight) {
    assert.ok(
      Math.abs(secondaryStyle.triggerHeight - featuredStyle.triggerHeight) <= 1,
      `Altura distinta en ${contextLabel}: destacada=${featuredStyle.triggerHeight}px vs secundaria=${secondaryStyle.triggerHeight}px`,
    );
  }
}

const browser = await chromium.launch();
const errors = [];
const metrics = {};

try {
  // 1. Diez ciclos completos del Hero + retorno a 0 + pausa/reanudar
  const clockCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const cPage = await clockCtx.newPage();
  cPage.on('pageerror', (err) => errors.push(`hero-pageerror: ${err.message}`));
  await cPage.clock.install();
  await cPage.goto(base);
  await cPage.locator('#hero-h').waitFor();
  await cPage.mouse.move(720, 420);

  const visitedTitles = [];
  for (let i = 0; i < 10; i++) {
    const idx = Number(await cPage.locator('.w12-hero').getAttribute('data-slide-index'));
    assert.equal(idx, i, `Esperaba slide ${i}, obtuvo ${idx}`);
    visitedTitles.push((await cPage.locator('#hero-h').textContent())?.trim());
    await cPage.clock.runFor(7050);
  }
  assert.equal(Number(await cPage.locator('.w12-hero').getAttribute('data-slide-index')), 0);
  await cPage.getByRole('button', { name: /Pausar reproducción automática/i }).click();
  await cPage.clock.runFor(14500);
  assert.equal(Number(await cPage.locator('.w12-hero').getAttribute('data-slide-index')), 0);
  await cPage.getByRole('button', { name: /Reanudar reproducción automática/i }).click();
  await cPage.clock.runFor(7050);
  assert.equal(Number(await cPage.locator('.w12-hero').getAttribute('data-slide-index')), 1);
  metrics.hero = { tenCyclesAndWrap: true, pauseResume: true, uniqueTitles: new Set(visitedTitles).size };
  await clockCtx.close();

  // 2. Recorrido principal desktop 1440x900 (sin peticiones externas, 0 errores, Web Vitals, todos los flujos)
  const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await desktopCtx.addInitScript(() => {
    try {
      if (!window.sessionStorage.getItem('w20-wheel-seeded')) {
        window.localStorage.setItem('aforo-web-carousel-preset', 'wheel');
        window.sessionStorage.setItem('w20-wheel-seeded', '1');
      }
    } catch {}
  });
  const page = await desktopCtx.newPage();
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('favicon')) {
      errors.push(`http-${res.status()}: ${res.url()}`);
    }
  });
  page.on('request', (req) => {
    const reqUrl = req.url();
    if (!reqUrl.startsWith(base + '/') && reqUrl !== base && !reqUrl.startsWith('data:') && !reqUrl.startsWith('blob:')) {
      errors.push(`external-request: ${reqUrl}`);
    }
  });

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('#hero-h').waitFor();
  await page.waitForTimeout(450);

  // Medir Web Vitals reales en portada
  metrics.vitals = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const nav = performance.getEntriesByType('navigation')[0];
        const fcp = performance.getEntriesByName('first-contentful-paint')[0];
        let lcpMs = null;
        let cls = 0;
        const observers = [];
        for (const type of ['largest-contentful-paint', 'layout-shift']) {
          if (!PerformanceObserver.supportedEntryTypes?.includes(type)) continue;
          const obs = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (type === 'largest-contentful-paint') lcpMs = Math.round(entry.startTime);
              else if (!entry.hadRecentInput) cls += entry.value;
            }
          });
          obs.observe({ type, buffered: true });
          observers.push(obs);
        }
        setTimeout(() => {
          observers.forEach((o) => o.disconnect());
          const resources = performance.getEntriesByType('resource');
          const jsBytes = resources
            .filter((r) => r.name.endsWith('.js'))
            .reduce((s, r) => s + (r.transferSize || 0), 0);
          const cssBytes = resources
            .filter((r) => r.name.endsWith('.css'))
            .reduce((s, r) => s + (r.transferSize || 0), 0);
          resolve({
            domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
            loadMs: nav ? Math.round(nav.loadEventEnd) : null,
            fcpMs: fcp ? Math.round(fcp.startTime) : null,
            lcpMs,
            cls: Number(cls.toFixed(4)),
            jsTransferKb: Number((jsBytes / 1024).toFixed(1)),
            cssTransferKb: Number((cssBytes / 1024).toFixed(1)),
          });
        }, 350);
      }),
  );

  // Accesibilidad básica en portada: skip-link, landmarks, h1 único, sin enlace "Lab"
  await page.keyboard.press('Tab');
  const skipHref = await page.evaluate(() => document.activeElement?.getAttribute('href'));
  assert.equal(skipHref, '#contenido', 'El primer Tab debe enfocar el enlace Saltar al contenido');
  assert.equal(await page.locator('main').count(), 1);
  assert.equal(await page.locator('h1').count(), 1);
  assert.equal(await page.locator('header a', { hasText: /Lab/i }).count(), 0, 'Producción no debe mostrar botón ← Lab');

  await page.screenshot({ path: out('01-web20-hero-desktop.png') });

  // 2A. Carrusel 3D: 3 presets (Cylinder, Orbit, Panorama), ausencia de Wheel, migración desde 'wheel'
  const trending = page.locator('#tendencia');
  await trending.scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);

  assert.equal(await trending.getAttribute('data-carousel-preset'), 'cylinder');
  assert.equal(await page.evaluate(() => window.localStorage.getItem('aforo-web-carousel-preset')), 'cylinder');
  assert.equal(await trending.getByRole('button', { name: 'Wheel' }).count(), 0);
  assert.equal(await trending.locator('.w15-presets__btn').count(), 3);
  await page.screenshot({ path: out('02-web20-carousel-cylinder-desktop.png') });

  await trending.getByRole('button', { name: 'Orbit' }).click();
  await page.waitForTimeout(800);
  assert.equal(await trending.getAttribute('data-carousel-preset'), 'orbit');
  await page.screenshot({ path: out('03-web20-carousel-orbit-desktop.png') });

  await trending.getByRole('button', { name: 'Panorama' }).click();
  await page.waitForTimeout(800);
  assert.equal(await trending.getAttribute('data-carousel-preset'), 'panorama');
  await page.screenshot({ path: out('04-web20-carousel-panorama-desktop.png') });

  metrics.carousel = {
    presetsVerified: ['cylinder', 'orbit', 'panorama'],
    wheelRemoved: true,
    wheelMigratedToCylinder: true,
    editorialLabelVisible: (await trending.textContent())?.includes('Selección editorial'),
  };

  // 2B. Directorio territorial panorámico unificado (Web 1.6.1)
  const cities = page.locator('#ciudades');
  await cities.scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);

  // Cerrar franja abierta inicial para evaluar estado contraído limpio
  const openStripBtn = cities.locator('[data-territory-group="featured"] .w12-strip__trigger[aria-expanded="true"]');
  if ((await openStripBtn.count()) > 0) {
    await openStripBtn.first().click();
    await page.waitForTimeout(500);
  }

  assert.equal(await cities.locator('.w16-dir').count(), 0);
  assert.equal(await cities.locator('.w16-pano-strip--compact').count(), 0);
  assert.equal(await cities.locator('input[type="search"]').count(), 0);
  assert.equal(await cities.locator('h2').count(), 1);
  assert.equal(await cities.locator('[data-territory-group="featured"]').count(), 6);

  const toggleBtn = cities.locator('.w16-dir-toggle');
  assert.equal((await toggleBtn.textContent())?.trim(), 'Descubre más destinos del Perú');
  await toggleBtn.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: out('05-web20-directorio-antes-desktop.png') });

  // Expansión por teclado (Enter)
  await toggleBtn.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  assert.equal((await toggleBtn.textContent())?.trim(), 'Mostrar menos destinos');

  const stripMeta = await cities.locator('.w16-pano-strip').evaluateAll((els) =>
    els.map((el) => ({
      id: el.getAttribute('data-territory-id'),
      unit: el.getAttribute('data-dir-unit'),
      src: el.querySelector('.w12-strip__bg img')?.getAttribute('src'),
      height: Math.round(el.getBoundingClientRect().height),
    })),
  );
  assert.equal(stripMeta.length, 26);
  assert.equal(new Set(stripMeta.map((s) => s.id)).size, 26);
  assert.equal(new Set(stripMeta.map((s) => s.src)).size, 26);

  await page.mouse.move(0, 0);
  await page.waitForTimeout(550);
  const feat1440 = await readStripComputedStyles(cities.locator('[data-territory-id="cusco"]'));
  const sec1440 = await readStripComputedStyles(cities.locator('[data-territory-id="amazonas"]'));
  assertIdenticalStripStyles(feat1440, sec1440, 'Web20 1440px Cusco vs Amazonas', true);

  const seamGapPx = await cities.evaluate(() => {
    const a = document.querySelector('[data-territory-id="loreto"]');
    const b = document.querySelector('[data-territory-id="amazonas"]');
    return Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  });
  assert.ok(Math.abs(seamGapPx) <= 1);

  await cities.locator('[data-territory-id="loreto"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: out('06-web20-directorio-despues-desktop.png') });

  // Contraer nuevamente
  await toggleBtn.click();
  await page.waitForTimeout(650);
  assert.equal((await toggleBtn.textContent())?.trim(), 'Descubre más destinos del Perú');

  metrics.unifiedDirectory = {
    totalUnits: 26,
    uniqueTerritoryIds: 26,
    uniquePanoramas: 26,
    seamGapPx,
    featuredHeight1440Px: feat1440.triggerHeight,
    secondaryHeight1440Px: sec1440.triggerHeight,
    computedStylesIdentical: true,
    keyboardExpandAndCollapse: true,
  };

  // 2C. Escena Local (navegación territorial multinivel, mapa cartográfico, geolocalización concedida y denegada)
  await page.locator('header a', { hasText: 'Escena Local' }).click();
  await page.locator('[data-scene-level="1"]').waitFor();
  await page.locator('[data-region-path="lima-metro"]').click();
  await page.locator('[data-scene-level="2"]').waitFor();
  await page.locator('.w13-dept-cities__row button').first().click();
  await page.locator('[data-scene-level="4"][data-map-view="cartographic"]').waitFor();
  await page.locator('.w15-carto').waitFor({ timeout: 6000 });
  const cartoMode = await page.locator('.w15-carto').getAttribute('data-carto-mode');
  await page.waitForTimeout(450);
  await page.screenshot({ path: out('07-web20-escena-local-desktop.png') });

  // Geolocalización voluntaria (concedida -> Iquitos, y denegada -> aviso limpio)
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition(success) {
          success({ coords: { latitude: -3.7491, longitude: -73.2538, accuracy: 120 } });
        },
      },
    });
  });
  await page.getByRole('button', { name: /Usar mi ubicación/i }).click();
  await page.locator('.w13-geo-feedback').waitFor();
  assert.ok((await page.locator('.w13-geo-feedback').textContent())?.includes('Iquitos'));

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition(_s, err) {
          err({ code: 1, PERMISSION_DENIED: 1, message: 'denied' });
        },
      },
    });
  });
  await page.getByRole('button', { name: /Usar mi ubicación/i }).click();
  await page.waitForTimeout(250);
  assert.ok((await page.locator('.w13-geo-feedback').textContent())?.includes('Permiso de ubicación denegado'));

  metrics.localScene = { cartoMode, googleMapsRealValidated: cartoMode === 'google', geoGrantedAndDenied: true };

  // 2D. Búsqueda en Cartelera (/eventos)
  await page.goto(`${base}/eventos`);
  const searchInput = page.locator('.explore__side input[placeholder="Artista, lugar o ciudad"]');
  await searchInput.waitFor();
  await searchInput.fill('The 1975');
  await page.waitForTimeout(350);
  assert.equal(await page.locator('.explore ul.grid > li').count(), 1);
  assert.ok((await page.locator('.explore a[href="/eventos/the-1975-aforo-sessions"]').count()) >= 1);
  metrics.catalogSearch = { matchedThe1975: true };

  // 2E. Identidad visual individual + Compra simulada completa hasta Wallet 3D y decodificación QR con jsQR
  await page.goto(`${base}/eventos/the-1975-aforo-sessions`);
  await page.locator('h1').waitFor();
  const detailIdentity = await page.locator('article.w11-detail').getAttribute('data-identity');
  assert.ok(detailIdentity && detailIdentity.length > 0, 'EventDetail debe aplicar identidad visual individual');
  await page.screenshot({ path: out('08-web20-event-detail-desktop.png') });

  await page.getByRole('button', { name: /^Agregar una:/i }).first().click();
  await page.getByRole('button', { name: /Agregar al carrito/i }).click();
  await page.locator('.w14-cart__panel').waitFor();
  assert.equal(await page.locator('.w14-cart__panel .cart-line').count(), 1);
  await page.locator('.w14-cart__panel').getByRole('button', { name: /Continuar con la compra/i }).click();
  await page.locator('.checkout-form').waitFor();
  await page.getByLabel(/Nombre del comprador/i).fill('Lucía Quispe');
  await page.getByLabel(/Correo/i).fill('lucia.quispe@aforo.demo');
  await page.getByLabel(/Teléfono/i).fill('+51 987 654 321');
  await page.getByRole('button', { name: /Usar nombre del comprador/i }).click();
  await page.locator('.checkout-form input[type="checkbox"]').check();
  await page.locator('.checkout-submit').click();
  await page.locator('.confirmation').waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: /Abrir Mis entradas/i }).click();
  await page.locator('.w14-wallet-dialog[open]').waitFor();
  await page.waitForTimeout(350);
  await page.screenshot({ path: out('09-web20-wallet-desktop.png') });

  // Validar QR renderizado y decodificarlo con jsQR desde el canvas del SVG
  const qrCheck = await page.locator('svg.ticket-qr').first().evaluate(async (svg) => {
    const rect = svg.querySelector('rect')?.getAttribute('fill');
    const path = svg.querySelector('path')?.getAttribute('fill');
    const width = Math.round(svg.getBoundingClientRect().width);
    const xml = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const imgUrl = URL.createObjectURL(blob);
    const img = new Image();
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
      img.src = imgUrl;
    });
    const size = 240;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    URL.revokeObjectURL(imgUrl);
    const data = Array.from(ctx.getImageData(0, 0, size, size).data);
    return { rect, path, width, size, data };
  });
  assert.equal(qrCheck.rect, '#ffffff');
  assert.equal(qrCheck.path, '#000000');
  assert.ok(qrCheck.width >= 96);
  const decodedQr = jsQR(new Uint8ClampedArray(qrCheck.data), qrCheck.size, qrCheck.size);
  assert.ok(decodedQr && decodedQr.data.length > 0, 'El QR renderizado en Wallet debe ser 100% legible con jsQR');

  metrics.commerceAndWallet = {
    detailIdentity,
    qrFill: qrCheck.rect,
    qrModules: qrCheck.path,
    qrWidthPx: qrCheck.width,
    qrDecodedByJsQR: true,
    qrPayloadLength: decodedQr.data.length,
  };

  await desktopCtx.close();

  // 3. Responsive + estilos computados idénticos en las 6 resoluciones (360, 390, 768, 1024, 1440, 1920 px)
  metrics.responsive = {};
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    const height = width < 768 ? 820 : 900;
    const rCtx = await browser.newContext({ viewport: { width, height } });
    const rPage = await rCtx.newPage();
    rPage.on('pageerror', (err) => errors.push(`resp-${width}: ${err.message}`));

    await rPage.goto(base, { waitUntil: 'networkidle' });
    await rPage.locator('#hero-h').waitFor();
    await rPage.waitForTimeout(250);
    const overflowHomeBefore = await rPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflowHomeBefore <= 1, `Desborde inicio antes de expandir a ${width}px: ${overflowHomeBefore}px`);

    const rToggle = rPage.locator('#ciudades .w16-dir-toggle');
    await rToggle.click();
    await rPage.waitForTimeout(650);
    const overflowHomeAfter = await rPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflowHomeAfter <= 1, `Desborde inicio después de expandir a ${width}px: ${overflowHomeAfter}px`);

    await rPage.mouse.move(0, 0);
    await rPage.waitForTimeout(550);
    const featCs = await readStripComputedStyles(rPage.locator('#ciudades [data-territory-id="cusco"]'));
    const secCs = await readStripComputedStyles(rPage.locator('#ciudades [data-territory-id="puno"]'));
    assertIdenticalStripStyles(featCs, secCs, `Web20 ${width}px Cusco vs Puno`, width >= 1024);

    if (width === 360) {
      await rPage.locator('#ciudades [data-territory-id="loreto"]').scrollIntoViewIfNeeded();
      await rPage.waitForTimeout(300);
      await rPage.screenshot({ path: out('10-web20-directorio-360-mobile.png') });
    }

    await rPage.goto(`${base}/escena-local?region=Lima%20Metropolitana&province=Lima&city=Lima`, { waitUntil: 'networkidle' });
    await rPage.locator('.w15-carto').waitFor({ timeout: 6000 });
    await rPage.waitForTimeout(300);
    const overflowScene = await rPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflowScene <= 1, `Desborde Escena Local a ${width}px: ${overflowScene}px`);
    if (width === 390) {
      assert.equal(await rPage.locator('.w16-mobile-sheet__toggle').isVisible(), true);
      await rPage.screenshot({ path: out('11-web20-escena-390-mobile.png') });
    }

    metrics.responsive[`${width}px`] = {
      overflowHomeBefore,
      overflowHomeAfter,
      overflowScene,
      featuredHeightPx: featCs.triggerHeight,
      secondaryHeightPx: secCs.triggerHeight,
      computedStylesMatch: true,
    };
    await rCtx.close();
  }

  // 4. Movimiento reducido (prefers-reduced-motion: reduce)
  const redCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const redPage = await redCtx.newPage();
  await redPage.goto(base, { waitUntil: 'networkidle' });
  await redPage.locator('#hero-h').waitFor();
  assert.equal(await redPage.locator('.w12-hero').getAttribute('data-autoplay'), 'paused');
  assert.equal(await redPage.locator('.w12-trending__list').count(), 1);
  metrics.reducedMotion = { heroAutoplayPaused: true, carouselListFallback: true };
  await redCtx.close();

  assert.equal(errors.length, 0, `Errores detectados:\n${errors.join('\n')}`);
  await writeFile(out('report-local.json'), JSON.stringify({ ok: true, base, metrics, errors }, null, 2));
  console.log('WEB20_E2E_OK', JSON.stringify(metrics));
} finally {
  await browser.close();
}
