import assert from 'node:assert/strict';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('../../node_modules/playwright');

const base = process.env.LAB_URL || 'http://127.0.0.1:4180';
const url = `${base}/web-1-1.html`;
const outDir = fileURLToPath(new URL('../test-results/web-1-6-1', import.meta.url));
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
      `Discrepancia de estilo computado en ${contextLabel} -> ${key}: destacada=${featuredStyle[key]} vs secundaria=${secondaryStyle[key]}`,
    );
  }
  if (compareExactHeight) {
    assert.ok(
      Math.abs(secondaryStyle.triggerHeight - featuredStyle.triggerHeight) <= 1,
      `Altura real distinta en ${contextLabel}: destacada=${featuredStyle.triggerHeight}px vs secundaria=${secondaryStyle.triggerHeight}px`,
    );
  }
}

const browser = await chromium.launch();
const errors = [];
const metrics = {};

try {
  // 1. Regresión del Hero automático (10 transiciones + retorno a 0 + pausa/reanudar)
  const clockCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const cPage = await clockCtx.newPage();
  cPage.on('pageerror', (err) => errors.push(`clock-pageerror: ${err.message}`));
  await cPage.clock.install();
  await cPage.goto(url);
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
  metrics.heroRegression = { tenConsecutiveAndWrap: true, pauseResume: true, uniqueTitles: new Set(visitedTitles).size };
  await clockCtx.close();

  // 2. Recorrido principal desktop 1440x900 con grabación real .webm
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: out('video-tmp'), size: { width: 1280, height: 800 } },
  });
  await desktopCtx.addInitScript(() => {
    try {
      if (!window.sessionStorage.getItem('w16-wheel-seeded')) {
        window.localStorage.setItem('aforo-web-carousel-preset', 'wheel');
        window.sessionStorage.setItem('w16-wheel-seeded', '1');
      }
    } catch {}
  });
  const page = await desktopCtx.newPage();
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('request', (req) => {
    const reqUrl = req.url();
    if (!reqUrl.startsWith(base + '/') && !reqUrl.startsWith('data:') && !reqUrl.startsWith('blob:')) {
      errors.push(`external-request: ${reqUrl}`);
    }
  });

  await page.goto(url);
  await page.locator('#hero-h').waitFor();
  await page.waitForTimeout(350);

  // 2A. Regresión CircularCarousel (3 presets sin Wheel + migración silenciosa)
  const trending = page.locator('#tendencia');
  await trending.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  assert.equal(await trending.getAttribute('data-carousel-preset'), 'cylinder');
  assert.equal(await trending.getByRole('button', { name: 'Wheel' }).count(), 0);
  assert.equal(await trending.locator('.w15-presets__btn').count(), 3);
  metrics.carouselRegression = { presets: 3, wheelRemoved: true, migratedToCylinder: true };

  // 2B. Directorio territorial panorámico UNIFICADO (Web 1.6.1)
  const citiesSection = page.locator('#ciudades');
  await citiesSection.scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);

  // Cerrar la franja inicial (Ayacucho) para capturar el directorio compacto antes de expandirlo tal como la referencia
  const firstTrigger = citiesSection.locator('[data-territory-group="featured"] .w12-strip__trigger').first();
  if ((await firstTrigger.getAttribute('aria-expanded')) === 'true') {
    await firstTrigger.click();
    await page.waitForTimeout(500);
  }

  // Verificar ausencia absoluta de sección independiente, encabezado intermedio, buscador y variante compacta
  assert.equal(await citiesSection.locator('.w16-dir').count(), 0, 'No debe existir .w16-dir independiente');
  assert.equal(await citiesSection.locator('.w16-dir__head').count(), 0, 'No debe existir encabezado intermedio');
  assert.equal(await citiesSection.locator('.w16-pano-strip--compact').count(), 0, 'No debe existir variante compacta');
  assert.equal(await citiesSection.locator('[data-panorama-variant]').count(), 0, 'No debe existir data-panorama-variant');
  assert.equal(await citiesSection.locator('input[type="search"]').count(), 0, 'No debe existir buscador intermedio');
  assert.equal(await citiesSection.locator('h2').count(), 1, 'Debe existir únicamente el h2 principal de la sección');
  const sectionText = (await citiesSection.textContent()) ?? '';
  assert.ok(!/Explorar todos los departamentos/i.test(sectionText), 'No debe existir texto del encabezado independiente');
  assert.ok(!/UBIGEO/i.test(sectionText), 'UBIGEO debe seguir oculto en la UI comercial');
  assert.ok(!/LP-15/.test(sectionText), 'LP-15 debe seguir oculto en la UI comercial');

  // Estado inicial contraído: 6 franjas destacadas visibles, bloque restante en height 0 y botón centrado exacto
  assert.equal(await citiesSection.locator('[data-territory-group="featured"]').count(), 6);
  const moreRegion = citiesSection.locator('#w16-more-destinations');
  assert.equal(await moreRegion.getAttribute('aria-hidden'), 'true');
  const collapsedHeight = await moreRegion.evaluate((el) => Math.round(el.getBoundingClientRect().height));
  assert.equal(collapsedHeight, 0, `Bloque restante contraído debe medir 0px, midió ${collapsedHeight}px`);

  const toggleBtn = citiesSection.locator('.w16-dir-toggle');
  assert.equal((await toggleBtn.textContent())?.trim(), 'Descubre más destinos del Perú');
  assert.equal(await toggleBtn.getAttribute('aria-expanded'), 'false');

  // Verificar centrado del botón en pantalla
  const btnCentered = await toggleBtn.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const centerDelta = Math.abs((r.left + r.width / 2) - window.innerWidth / 2);
    return centerDelta <= 4;
  });
  assert.equal(btnCentered, true, 'El botón «Descubre más destinos del Perú» debe estar centrado horizontalmente');

  // Captura ANTES de expandir (mostrando últimas franjas destacadas + botón centrado)
  await toggleBtn.scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  await page.screenshot({ path: out('01-directorio-antes-expandir-desktop.png') });

  // Expandir mediante TECLADO (Enter)
  await toggleBtn.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);

  assert.equal(await toggleBtn.getAttribute('aria-expanded'), 'true');
  assert.equal((await toggleBtn.textContent())?.trim(), 'Mostrar menos destinos');
  assert.equal(await moreRegion.getAttribute('aria-hidden'), 'false');

  // Comprobar 26 franjas exactas, 0 duplicados, 26 panorámicas únicas y continuación directa
  const stripMeta = await citiesSection.locator('.w16-pano-strip').evaluateAll((els) =>
    els.map((el) => ({
      id: el.getAttribute('data-territory-id'),
      group: el.getAttribute('data-territory-group'),
      unit: el.getAttribute('data-dir-unit'),
      ubigeo: el.getAttribute('data-ubigeo'),
      src: el.querySelector('.w12-strip__bg img')?.getAttribute('src'),
      visibleHeight: Math.round(el.getBoundingClientRect().height),
    })),
  );
  assert.equal(stripMeta.length, 26, `Debe haber exactamente 26 franjas totales, hubo ${stripMeta.length}`);
  assert.equal(new Set(stripMeta.map((s) => s.id)).size, 26, 'Los 26 data-territory-id deben ser únicos (0 duplicados)');
  assert.equal(new Set(stripMeta.map((s) => s.unit)).size, 26, 'Las 26 unidades comerciales deben ser únicas');
  assert.equal(new Set(stripMeta.map((s) => s.src)).size, 26, 'Las 26 fotografías panorámicas deben ser únicas');
  assert.ok(stripMeta.every((s) => s.visibleHeight >= 130), 'Todas las 26 franjas expandidas deben ser visibles con altura completa');
  assert.ok(stripMeta.some((s) => s.id === 'lima-prov' && s.group === 'remaining'), 'Lima Provincias debe conservarse en remaining');
  assert.ok(!stripMeta.some((s) => ['lima-metro', 'la-libertad', 'loreto', 'ayacucho', 'cusco', 'arequipa'].includes(s.id) && s.group === 'remaining'));

  // Comparación de estilos computados entre destacada (Cusco) y secundaria (Amazonas y Puno) en 1440px (ambas en reposo, sin :hover accidental)
  await page.mouse.move(0, 0);
  await page.waitForTimeout(550);
  const featuredStyle1440 = await readStripComputedStyles(citiesSection.locator('[data-territory-id="cusco"]'));
  const secondaryAmazonas1440 = await readStripComputedStyles(citiesSection.locator('[data-territory-id="amazonas"]'));
  const secondaryPuno1440 = await readStripComputedStyles(citiesSection.locator('[data-territory-id="puno"]'));
  assertIdenticalStripStyles(featuredStyle1440, secondaryAmazonas1440, '1440px Cusco vs Amazonas', true);
  assertIdenticalStripStyles(featuredStyle1440, secondaryPuno1440, '1440px Cusco vs Puno', true);

  // Verificar ausencia de brecha o encabezado entre la última destacada (Iquitos) y la primera secundaria (Amazonas)
  const seamGapPx = await citiesSection.evaluate(() => {
    const lastFeatured = document.querySelector('[data-territory-id="loreto"]');
    const firstRemaining = document.querySelector('[data-territory-id="amazonas"]');
    return Math.round(firstRemaining.getBoundingClientRect().top - lastFeatured.getBoundingClientRect().bottom);
  });
  assert.ok(Math.abs(seamGapPx) <= 1, `La continuación entre Iquitos y Amazonas debe ser directa (0px), midió ${seamGapPx}px`);

  // Captura DESPUÉS de expandir (mostrando transición fluida entre Iquitos y Amazonas/Áncash/Apurímac)
  await citiesSection.locator('[data-territory-id="loreto"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  await page.screenshot({ path: out('02-directorio-despues-expandir-desktop.png') });

  // Captura del botón «Mostrar menos destinos» al pie del directorio expandido
  await toggleBtn.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: out('03-directorio-pie-mostrar-menos-desktop.png') });

  // Expansión individual de destino secundario (Amazonas) y captura
  const amazonasTrigger = citiesSection.locator('[data-territory-id="amazonas"] .w12-strip__trigger');
  await amazonasTrigger.scrollIntoViewIfNeeded();
  await amazonasTrigger.click();
  await page.waitForTimeout(550);
  assert.equal(await amazonasTrigger.getAttribute('aria-expanded'), 'true');
  assert.ok((await citiesSection.locator('[data-territory-id="amazonas"] .w12-strip-card').count()) >= 1);
  await page.screenshot({ path: out('04-directorio-secundario-expandido-desktop.png') });

  // Navegar desde una franja secundaria hacia un evento correspondiente
  await citiesSection.locator('[data-territory-id="amazonas"] .w12-strip-card').first().click();
  await page.locator('h1').waitFor();
  assert.ok(page.url().includes('#/eventos/'), 'Clic en tarjeta de franja secundaria debe abrir el evento correspondiente');

  // Volver al inicio, expandir, navegar a Escena Local desde un territorio secundario (Puno)
  await page.goto(url);
  await page.locator('#hero-h').waitFor();
  await page.locator('#ciudades .w16-dir-toggle').click();
  await page.waitForTimeout(650);
  await page.locator('[data-territory-id="puno"] .w12-strip__trigger').click();
  await page.waitForTimeout(450);
  await page.locator('[data-territory-id="puno"]').getByRole('link', { name: /Explorar Puno en Escena Local/i }).click();
  await page.locator('[data-scene-level="2"]').waitFor({ timeout: 6000 });
  assert.ok(page.url().includes('region=Puno'), 'Debe navegar a Escena Local en Puno');

  // Volver al inicio y comprobar contracción con «Mostrar menos destinos»
  await page.goto(url);
  await page.locator('#hero-h').waitFor();
  const toggleAgain = page.locator('#ciudades .w16-dir-toggle');
  await toggleAgain.click();
  await page.waitForTimeout(650);
  assert.equal((await toggleAgain.textContent())?.trim(), 'Mostrar menos destinos');
  await toggleAgain.click();
  await page.waitForTimeout(650);
  assert.equal((await toggleAgain.textContent())?.trim(), 'Descubre más destinos del Perú');
  assert.equal(await toggleAgain.getAttribute('aria-expanded'), 'false');
  const recollapsedHeight = await page.locator('#w16-more-destinations').evaluate((el) => Math.round(el.getBoundingClientRect().height));
  assert.equal(recollapsedHeight, 0, `Tras contraer, #w16-more-destinations debe volver a 0px, midió ${recollapsedHeight}px`);

  metrics.unifiedDirectory = {
    featuredCount: 6,
    remainingCount: 20,
    totalCount: 26,
    uniqueTerritoryIds: 26,
    uniquePanoramas: 26,
    seamGapPx,
    featuredHeight1440Px: featuredStyle1440.triggerHeight,
    secondaryHeight1440Px: secondaryAmazonas1440.triggerHeight,
    computedStylesIdentical1440: true,
    keyboardExpandVerified: true,
    collapseVerified: true,
    navigationToEventAndLocalSceneVerified: true,
    noIntermediateHeaderOrSearch: true,
  };

  // 2C. Regresión rápida Escena Local + Checkout/Wallet QR
  await page.goto(`${url}#/escena-local?region=Ayacucho&province=Huamanga&city=Ayacucho`);
  await page.locator('.w15-carto').waitFor({ timeout: 6000 });
  const cartoMode = await page.locator('.w15-carto').getAttribute('data-carto-mode');
  metrics.localSceneRegression = { cartoMode, googleMapsRealValidated: cartoMode === 'google' };

  await page.goto(`${url}#/eventos/jazz-malecon-miraflores`);
  await page.locator('h1').waitFor();
  await page.getByRole('button', { name: /^Agregar una:/i }).first().click();
  await page.getByRole('button', { name: /Agregar al carrito/i }).click();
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
  const qrCheck = await page.locator('svg.ticket-qr').first().evaluate((svg) => ({
    rect: svg.querySelector('rect')?.getAttribute('fill'),
    path: svg.querySelector('path')?.getAttribute('fill'),
    width: Math.round(svg.getBoundingClientRect().width),
  }));
  assert.equal(qrCheck.rect, '#ffffff');
  assert.equal(qrCheck.path, '#000000');
  metrics.walletRegression = qrCheck;

  const videoPath = await page.video().path();
  await desktopCtx.close();
  await rename(videoPath, out('recorrido-web-1-6-1.webm'));

  // 3. Validación responsive + estilos computados idénticos en las 6 resoluciones (360, 390, 768, 1024, 1440, 1920 px)
  metrics.responsive = {};
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    const height = width < 768 ? 820 : 900;
    const rCtx = await browser.newContext({ viewport: { width, height } });
    const rPage = await rCtx.newPage();
    rPage.on('pageerror', (err) => errors.push(`resp-${width}: ${err.message}`));

    await rPage.goto(url);
    await rPage.locator('#hero-h').waitFor();
    await rPage.waitForTimeout(250);

    const overflowBefore = await rPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflowBefore <= 1, `Desborde horizontal antes de expandir a ${width}px: ${overflowBefore}px`);

    const rToggle = rPage.locator('#ciudades .w16-dir-toggle');
    if (width === 360) {
      const rFirst = rPage.locator('#ciudades [data-territory-group="featured"] .w12-strip__trigger').first();
      if ((await rFirst.getAttribute('aria-expanded')) === 'true') {
        await rFirst.click();
        await rPage.waitForTimeout(450);
      }
      await rToggle.scrollIntoViewIfNeeded();
      await rPage.waitForTimeout(300);
      await rPage.screenshot({ path: out('05-directorio-antes-360-mobile.png') });
    }

    await rToggle.click();
    await rPage.waitForTimeout(650);

    const overflowAfter = await rPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflowAfter <= 1, `Desborde horizontal después de expandir a ${width}px: ${overflowAfter}px`);

    // Comparar estilos computados destacada (Cusco) vs secundaria (Puno) en CADA resolución (ambas en reposo)
    await rPage.mouse.move(0, 0);
    await rPage.waitForTimeout(550);
    const featCs = await readStripComputedStyles(rPage.locator('#ciudades [data-territory-id="cusco"]'));
    const secCs = await readStripComputedStyles(rPage.locator('#ciudades [data-territory-id="puno"]'));
    assertIdenticalStripStyles(featCs, secCs, `${width}px Cusco vs Puno`, width >= 1024);

    if (width === 360) {
      await rPage.locator('#ciudades [data-territory-id="loreto"]').scrollIntoViewIfNeeded();
      await rPage.waitForTimeout(350);
      await rPage.screenshot({ path: out('06-directorio-despues-360-mobile.png') });
    }
    if (width === 768) {
      await rPage.locator('#ciudades [data-territory-id="loreto"]').scrollIntoViewIfNeeded();
      await rPage.waitForTimeout(350);
      await rPage.screenshot({ path: out('07-directorio-despues-768-tablet.png') });
    }

    metrics.responsive[`${width}px`] = {
      overflowBefore,
      overflowAfter,
      featuredHeightPx: featCs.triggerHeight,
      secondaryHeightPx: secCs.triggerHeight,
      nameFontSize: featCs.nameFontSize,
      computedStylesMatch: true,
    };
    await rCtx.close();
  }

  assert.equal(errors.length, 0, `Errores detectados:\n${errors.join('\n')}`);
  await writeFile(out('report.json'), JSON.stringify({ ok: true, metrics, errors }, null, 2));
  console.log('WEB161_BROWSER_OK', JSON.stringify(metrics));
} finally {
  await browser.close();
}
