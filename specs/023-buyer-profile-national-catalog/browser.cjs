const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const { mkdir, readFile, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require('playwright');
const { expect } = require('@playwright/test');

const root = 'http://127.0.0.1:5173';
const out = join(__dirname,'evidencias');
const mail = join(__dirname,'../../test-results/023-mail.jsonl');
const password = 'Comprador local 023!';
const api = '/api/v1';

async function post(context, path, data, status) {
  const response=await context.request.post(root+api+path,{data,headers:{Origin:root}});
  assert.equal(response.status(),status,path);
  return response.json();
}

async function run() {
  await mkdir(out,{recursive:true});
  const browser=await chromium.launch();
  try {
    const desktop=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
    const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1,hasTouch:true,reducedMotion:'reduce'});
    const other=await browser.newContext();
    const email='lucia-'+randomUUID().slice(0,8)+'@example.test';
    const second='otra-'+randomUUID()+'@example.test';
    const replacement='nuevo-'+randomUUID()+'@example.test';
    await post(desktop,'/identity/register',{email,name:'Lucía Quispe',password},202);
    await post(other,'/identity/register',{email:second,name:'Otra compradora',password},202);
    await post(other,'/identity/login',{email:second,password},200);
    await post(mobile,'/identity/login',{email,password},200);

    const page=await desktop.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(root+'/cuenta/ingresar');
    await page.locator('[name=email]').fill(email);
    await page.locator('[name=password]').fill(password);
    await page.getByRole('button',{name:'Iniciar sesión',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Mi perfil.'})).toBeVisible();
    await page.getByLabel('Nombre completo').fill('Lucía Quispe Flores');
    await page.getByLabel('Teléfono').fill('+51912345678');
    await page.getByLabel('Ciudad de residencia').fill('Ayacucho');
    await page.getByRole('button',{name:'Guardar cambios'}).click();
    await expect(page.getByText('Guardamos tu información personal.')).toBeVisible();

    await page.getByRole('link',{name:'Preferencias',exact:true}).focus();
    await page.keyboard.press('Enter');
    await page.getByLabel('Rock & Indie',{exact:true}).check();
    await page.getByLabel('Folclore & Andina',{exact:true}).check();
    await page.getByRole('button',{name:'Guardar preferencias'}).click();
    await expect(page.getByText('Guardamos tus preferencias musicales.')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Folclore & Andina',{exact:true})).toBeChecked();

    await page.getByRole('link',{name:'Mi perfil',exact:true}).click();
    await expect(page.getByLabel('Ciudad de residencia')).toHaveValue('Ayacucho');
    await expect(page.getByLabel('Teléfono')).toHaveValue('+51912345678');
    assert.equal(await page.locator('.account-photo').count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),1440);
    await page.screenshot({path:join(out,'perfil-escritorio.png')});

    const phone=await mobile.newPage();
    await phone.goto(root+'/cuenta/perfil');
    await expect(phone.getByLabel('Nombre completo')).toHaveValue('Lucía Quispe Flores');
    assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),390);
    await phone.locator('.buyer-account').screenshot({path:join(out,'perfil-movil.png')});

    const otherProfile=await (await other.request.get(root+api+'/identity/profile')).json();
    assert.equal(otherProfile.name,'Otra compradora');
    assert.equal(otherProfile.city,undefined);
    assert.equal(otherProfile.avatar,undefined);
    assert.deepEqual(otherProfile.genres,[]);
    assert.equal((await (await other.request.get(root+api+'/tickets/mine')).json()).length,0);
    await page.getByRole('link',{name:'Mis compras',exact:true}).click();
    await expect(page.getByText('Aún no tienes compras registradas.')).toBeVisible();
    await page.getByRole('button',{name:'Mis entradas',exact:true}).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('link',{name:'Guardados',exact:true}).click();
    await expect(page).toHaveURL(/guardados=1/);

    const response=await desktop.request.get(root+api+'/catalog/published');
    assert.equal(response.status(),200);
    const events=await response.json();
    const units={}, categories={};
    assert.equal(events.length,200);
    assert.equal(new Set(events.map(event=>event.id)).size,200);
    assert.equal(new Set(events.map(event=>event.images.cover)).size,200);
    for (const event of events) {
      assert.equal(event.demo,true);
      assert.ok(Date.parse(event.startsOn+'T'+event.time+':00-05:00')>Date.now());
      assert.ok(event.territory.ubigeo && event.description.includes('Simulación académica'));
      assert.ok(event.sectors.length && event.sectors.every(sector=>sector.available>=0 && sector.available<=sector.capacity));
      assert.equal(event.venue.latitude,undefined);
      units[event.territory.territoryUnit]=(units[event.territory.territoryUnit]??0)+1;
      categories[event.category]=(categories[event.category]??0)+1;
    }
    assert.equal(Object.keys(units).length,26);
    const representative=events.find(event=>!event.originalSlug && event.artist==='Radiohead');
    assert.ok(representative);
    const artwork=await desktop.request.get(root+api+'/catalog/media?id='+representative.images.cover);
    assert.equal(artwork.status(),200);
    assert.equal(artwork.headers()['content-type'],'image/png');
    const art=await artwork.body();
    const hash=createHash('sha256').update(art).digest('hex');
    await page.goto(root+'/cuenta/perfil');
    await page.locator('[name=photo]').setInputFiles({name:'avatar-demo.png',mimeType:'image/png',buffer:art});
    await page.getByRole('button',{name:'Guardar cambios'}).click();
    await expect(page.locator('.buyer-account__avatar img')).toBeVisible();
    await phone.reload();
    await expect(phone.locator('.buyer-account__avatar img')).toBeVisible();
    await writeFile(join(out,'distribucion.json'),JSON.stringify({total:events.length,unidades:units,categorias:categories,
      ejemplo:{ciudad:representative.venue.city,recinto:representative.venue.name,sha256:hash}},null,2));

    await page.goto(root+'/eventos?q=Radiohead');
    await expect(page.locator('main').getByText(/Radiohead/).first()).toBeVisible();
    await page.waitForFunction(() => {
      const images=[...document.querySelectorAll('main img')].filter(img=>img.currentSrc.includes('/catalog/media'));
      return images.length>=3 && images.every(img=>img.complete && img.naturalWidth>0);
    });
    await page.screenshot({path:join(out,'catalogo.png')});
    await page.getByRole('link',{name:'Explorar todas las ciudades del Perú'}).click();
    await expect(page).toHaveURL(/escena-local/);
    await expect(page.locator('main h1')).toBeVisible();
    await page.goto(root+'/escena-local?region=Puno');
    await expect(page.locator('main h1')).toContainText(/puno/i);
    assert.ok(await page.locator('.w13-dept-hero').evaluate(hero => {
      const heading=hero.querySelector('h1').getBoundingClientRect();
      const panel=hero.getBoundingClientRect();
      return heading.left>=panel.left && heading.right<=panel.right && heading.top>=panel.top && heading.bottom<=panel.bottom;
    }));
    await page.screenshot({path:join(out,'escena-local.png')});
    await page.goto(root+'/eventos/'+representative.slug);
    await expect(page.getByText('Simulación académica · DEMO',{exact:true}).first()).toBeVisible();
    await page.getByRole('button',{name:/^Agregar una:/i}).first().click();
    await page.getByRole('button',{name:/Agregar al carrito/i}).click();
    await page.locator('.w14-cart__panel').getByRole('button',{name:/Continuar con la compra/i}).click();
    await expect(page.locator('.reservation-clock')).toBeVisible();
    await page.locator('[data-method=yape]').click();
    await page.locator('#sim-wallet-phone').fill('912345678');
    await page.locator('#sim-wallet-code').fill('123456');
    await page.getByRole('button',{name:/Confirmar pago simulado/}).click();
    await expect(page.locator('.w14-wallet-dialog[open]')).toBeVisible();
    await expect(page.locator('.w14-wallet-dialog .ticket-qr').first()).toBeVisible();
    await page.goto(root+'/cuenta/perfil?vista=compras');
    await expect(page.getByText(representative.title,{exact:true})).toBeVisible();

    await page.getByRole('link',{name:'Seguridad',exact:true}).click();
    await page.getByRole('button',{name:'Cerrar otras sesiones'}).click();
    await page.getByRole('button',{name:'Confirmar',exact:true}).click();
    await expect(page.getByText('Cerramos las otras sesiones.')).toBeVisible();
    assert.equal((await mobile.request.get(root+api+'/identity/profile')).status(),401);
    assert.equal((await other.request.get(root+api+'/identity/profile')).status(),200);

    await post(desktop,'/identity/request-email-change',{email:replacement,currentPassword:password},202);
    const messages=(await readFile(mail,'utf8')).trim().split('\n').map(line=>JSON.parse(line));
    const code=messages.findLast(item=>item.email===replacement)?.text.match(/\n(\d{6})\n/)?.[1];
    assert.ok(code);
    await post(other,'/identity/confirm-email-change',{code},400);
    const updated=await post(desktop,'/identity/confirm-email-change',{code},200);
    assert.equal(updated.email,replacement);
    assert.equal(updated.verified,true);
    await post(desktop,'/identity/confirm-email-change',{code},400);

    await page.reload();
    await page.locator('form').filter({has:page.getByRole('heading',{name:'Cambiar contraseña',exact:true})})
      .getByLabel('Contraseña actual',{exact:true}).fill(password);
    const nextPassword='Otra clave local 023!';
    await page.getByLabel('Nueva contraseña',{exact:true}).fill(nextPassword);
    await page.getByRole('button',{name:'Actualizar contraseña'}).click();
    await expect(page.getByText('Contraseña actualizada. Inicia sesión con tu nueva contraseña.')).toBeVisible();
    assert.equal((await desktop.request.get(root+api+'/identity/profile')).status(),401);
    await post(desktop,'/identity/login',{email:replacement,password},401);
    await post(desktop,'/identity/login',{email:replacement,password:nextPassword},200);
    await page.goto(root+'/cuenta/perfil');
    await page.getByRole('button',{name:'Cerrar sesión',exact:true}).click();
    await page.getByRole('button',{name:'Confirmar',exact:true}).click();
    await expect(page).toHaveURL(root+'/');
    assert.equal((await desktop.request.get(root+api+'/identity/profile')).status(),401);
    assert.deepEqual(errors,[]);
    console.log('Playwright local: perfil, aislamiento, catálogo, navegación, reserva, pago, Wallet y seguridad aprobados.');
  } finally { await browser.close(); }
}

run().catch(error=>{console.error(error);process.exitCode=1;});
