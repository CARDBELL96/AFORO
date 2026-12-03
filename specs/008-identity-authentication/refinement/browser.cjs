const assert = require('node:assert/strict');
const { readFile, mkdir } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require(process.env.AFORO_PLAYWRIGHT_MODULE || 'playwright');

async function main() {
  const base = process.env.AFORO_BROWSER_WEB || 'http://127.0.0.1:4182';
  const browser = await chromium.launch({ headless: true, executablePath: process.env.AFORO_BROWSER_EXECUTABLE });
  const output = join(__dirname, 'evidence');
  const email = `identity-refinement-${Date.now()}@example.test`;
  const password = 'cuenta-editorial-prueba-008';
  const newPassword = 'nueva-clave-de-prueba-008';
  await mkdir(output, { recursive: true });

  async function readMessage(purpose) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const log = await readFile(process.env.AFORO_MAIL_OUTBOX, 'utf8').catch(() => '');
      const message = log.trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
        .findLast(item => item.email === email && item.purpose === purpose);
      if (message) return message.text;
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    throw Error('No se recibió el mensaje en el buzón de laboratorio.');
  }

  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    const errors = [];
    let holds = 0;
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => { if (request.url().endsWith('/reservations/hold')) holds++; });
    const button = name => page.getByRole('button', { name, exact: true });
    const link = name => page.getByRole('link', { name, exact: true });
    const heading = name => page.getByRole('heading', { name, exact: true });
    const capture = async (screen, commercial = false) => {
      for (const [label, width, height] of [['escritorio', 1440, 960], ['tablet', 768, 1024], ['movil', 390, 844]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.evaluate(() => document.fonts.ready);
        const title = await page.locator('#identity-title').boundingBox();
        const header = await page.locator(commercial ? '.chrome' : '.auth-header').boundingBox();
        assert.ok(title && header && title.y >= header.y + header.height - 1, 'El encabezado tapa el título de ' + screen);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Desbordamiento en ' + screen);
        assert.equal(await page.locator('.ticker').count(), commercial ? 1 : 0);
        await page.locator('.account-photo img').evaluate(image => image.decode());
        if (label !== 'tablet') await page.screenshot({ path: join(output, `${screen}-${label}.png`), fullPage: true });
      }
      await page.setViewportSize({ width: 1440, height: 960 });
    };
    const response = (path, status) => page.waitForResponse(result => result.url().endsWith(path) && result.status() === status);
    const enterEmail = () => page.getByLabel('Correo electrónico').fill(email);
    const passwordInput = () => page.getByLabel('Contraseña', { exact: true });

    await page.goto(base + '/eventos/the-1975-aforo-sessions');
    assert.equal(await page.locator('.ticker').count(), 1);
    await page.getByRole('button', { name: /Agregar al carrito/ }).click();
    await page.getByRole('button', { name: /Continuar con la compra/ }).click();
    await button('Iniciar reserva').click();
    await heading('Inicia sesión.').waitFor();
    assert.equal(holds, 0);
    assert.equal(new URL(page.url()).searchParams.get('volver'), '/checkout');
    assert.ok(await link('Volver a la compra').isVisible());
    await capture('login');
    await enterEmail();
    await passwordInput().fill('incorrecta');
    await button('Mostrar contraseña').click();
    assert.equal(await passwordInput().getAttribute('type'), 'text');
    await button('Ocultar contraseña').click();
    assert.equal(await passwordInput().getAttribute('type'), 'password');
    const rejectedLogin = response('/identity/login', 401);
    await button('Iniciar sesión').click();
    assert.equal((await (await rejectedLogin).json()).error.code, 'INVALID_CREDENTIALS');
    await page.getByRole('alert').waitFor();
    await passwordInput().fill('');
    await capture('login-error');

    await link('Crear una cuenta').click();
    await heading('Crea tu cuenta.').waitFor();
    await capture('registro');
    await passwordInput().fill('corta');
    assert.equal(await page.locator('.account-password__rules li').getAttribute('data-met'), 'false');
    await passwordInput().fill(password);
    assert.equal(await page.locator('.account-password__rules li').getAttribute('data-met'), 'true');
    await page.getByLabel('Nombre', { exact: true }).fill('Ana de laboratorio');
    await enterEmail();
    const registered = response('/identity/register', 202);
    await button('Crear cuenta').click();
    assert.deepEqual(await (await registered).json(), { accepted: true });
    await link('Ingresar código').waitFor();
    await capture('registro-confirmado');
    await link('Ingresar código').click();
    await heading('Verifica tu correo.').waitFor();
    await capture('verificacion');
    const verifyCode = (await readMessage('verify')).match(/\b\d{6}\b/)[0];
    await page.getByLabel('Código de verificación').fill(verifyCode === '000000' ? '111111' : '000000');
    const invalidCode = response('/identity/verify-email', 400);
    await button('Verificar correo').click();
    assert.equal((await (await invalidCode).json()).error.code, 'INVALID_CHALLENGE');
    await page.getByRole('alert').waitFor();
    await page.getByLabel('Código de verificación').fill('');
    await capture('verificacion-error');
    await page.getByLabel('Código de verificación').fill(verifyCode);
    const verified = response('/identity/verify-email', 200);
    await button('Verificar correo').click();
    await verified;
    await page.waitForURL('**/checkout');
    assert.equal(holds, 0);
    const held = response('/reservations/hold', 200);
    await button('Iniciar reserva').click();
    const confirmation = await held;
    const selection = confirmation.request().postDataJSON();
    assert.deepEqual(selection, { eventId: 'demo-f2-the-1975-aforo-sessions', sectorId: 'general', quantity: 1 });
    assert.equal((await confirmation.json()).unitCents, 18000);
    const paid = response('/payments/demo', 200);
    await button('Confirmar pago simulado').click();
    const purchase = await (await paid).json();
    const wallet = response('/tickets/mine', 200);
    await button('Abrir Mis entradas').click();
    assert.equal((await (await wallet).json())[0].token, purchase.tickets[0].token);
    await button('Cerrar Mis entradas').click();
    await page.getByLabel('Menú de cuenta').click();
    await link('Mi perfil').click();
    await heading('Tu cuenta.').waitFor();
    await capture('perfil', true);
    await button('Cerrar sesión').click();

    await page.goto(base + '/cuenta/recuperar');
    await heading('Recupera tu cuenta.').waitFor();
    await capture('recuperacion');
    await enterEmail();
    const forgot = response('/identity/forgot-password', 202);
    await button('Enviar enlace').click();
    await forgot;
    await page.getByRole('status').filter({ hasText: 'revisa' }).waitFor();
    await capture('recuperacion-confirmada');
    const resetLink = (await readMessage('reset')).match(/https?:\/\/[^\s]+/)[0];
    await page.goto(resetLink);
    await heading('Cambia tu contraseña.').waitFor();
    assert.equal(new URL(page.url()).hash, '');
    await capture('restablecer');
    await passwordInput().fill(newPassword);
    const reset = response('/identity/reset-password', 200);
    await button('Actualizar contraseña').click();
    await reset;
    await link('Iniciar sesión').click();
    await enterEmail();
    await passwordInput().fill(newPassword);
    const loggedIn = response('/identity/login', 200);
    await button('Iniciar sesión').click();
    const profile = await (await loggedIn).json();
    assert.equal(profile.verified, true);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ register: 202, invalidLogin: 401, invalidCode: 400, verified: true,
      reset: true, persistedAccountId: profile.id, selection, holds, wallet: true, viewports: [1440, 768, 390], pageErrors: errors }, null, 2));
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
