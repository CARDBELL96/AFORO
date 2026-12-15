const { test } = require('@playwright/test');
const { join } = require('node:path');

for (const payment of ['card', 'yape']) {
  test(`Compra con ${payment === 'card' ? 'tarjeta' : 'Yape'}, Wallet, Studio y Access`, async ({ page, context }, info) => {
    Object.assign(process.env, {
      AFORO_ADMIN_E2E: '1',
      AFORO_BROWSER_CONTINUITY: '1',
      AFORO_BROWSER_FAKE_QR: '0',
      AFORO_BROWSER_EXHIBITION: '1',
      AFORO_BROWSER_PAYMENT: payment,
      AFORO_BROWSER_EVIDENCE: info.outputDir,
    });
    const harness = require.resolve('../../specs/009-studio-integration/browser-smoke.cjs');
    delete require.cache[harness];
    const run = require(harness);
    const cdp = await context.newCDPSession(page);
    const dialogs = [];
    const pendingDialogs = [];
    await cdp.send('Page.enable');
    page.on('dialog', dialog => {
      pendingDialogs.push(dialog);
      dialogs.push({ message: dialog.message() });
    });
    const redact = '.ticket-qr, input[name=token], input[type=password], input[name=code], img[alt*="QR"]';
    await context.addInitScript(selector => {
      document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = selector + ' { opacity: 0 !important; }';
        document.head.append(style);
      }, { once: true });
    }, redact);
    try {
      await test.step('Recorrido autenticado en un esquema PostgreSQL aislado', () => run(async () => ({
      send: (method, params) => {
        if (method === 'Emulation.setDeviceMetricsOverride') {
          return page.setViewportSize({ width: params.width, height: params.height });
        }
        if (method !== 'Page.handleJavaScriptDialog') return cdp.send(method, params);
        const dialog = pendingDialogs.shift();
        if (!dialog) throw new Error('Se esperaba un diálogo de confirmación.');
        return params.accept ? dialog.accept() : dialog.dismiss();
      },
      evaluate: async expression => (await cdp.send('Runtime.evaluate', {
        expression, returnByValue: true, awaitPromise: true,
      })).result?.value,
      visible: text => page.waitForFunction(value => document.body?.innerText.toLowerCase().includes(value),
        text.toLowerCase(), { timeout: 30_000 }).catch(error => {
        throw new Error(`No se encontró «${text}» en ${new URL(page.url()).pathname}.`, { cause: error });
      }),
      follow: async (selector, pathname) => {
        const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator(selector).first().click()]);
        await popup.waitForURL(url => url.pathname === pathname);
        await popup.close();
      },
      changeSession: async cookie => {
        const separator = cookie.indexOf('=');
        await context.addCookies([{
          name: cookie.slice(0, separator), value: cookie.slice(separator + 1), domain: '127.0.0.1',
          path: '/api/v1', httpOnly: true,
        }]);
      },
      clearSession: () => context.clearCookies(),
      screenshot: async label => {
        const path = join(info.outputDir, `${label}.png`);
        await page.screenshot({ path, mask: [page.locator(redact)] });
        await info.attach(label, { path, contentType: 'image/png' });
      },
      dialogs,
      close: () => cdp.detach(),
      })));
    } catch (error) {
      const path = join(info.outputDir, 'error-visual.png');
      await page.screenshot({ path, mask: [page.locator(redact)], timeout: 5000 })
        .then(() => info.attach('Estado al fallar', { path, contentType: 'image/png' }))
        .catch(() => {});
      throw error;
    }
  });
}

test('Mercado Pago Sandbox · acreditación con el proveedor externo', () => {
  test.skip(true, 'Exposición local: requiere checkout y webhook externos. La integración controlada se ejecuta con Jest.');
});
