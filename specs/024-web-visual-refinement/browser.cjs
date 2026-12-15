const { chromium, firefox, webkit } = require('playwright');
const { expect } = require('@playwright/test');
const assert = require('node:assert/strict');
const { mkdir, readFile, writeFile, rename } = require('node:fs/promises');
const { join } = require('node:path');
const { createHash, randomUUID } = require('node:crypto');

const origin='http://127.0.0.1:5173';
const out=join(__dirname,'evidencias');
const password='Perfil académico 024!';
const results=[];

async function run() {
  const matrix=JSON.parse(await readFile(join(out,'matriz-fotografica.json'),'utf8'));
  assert.equal(matrix.length,200);
  const archived=matrix.find(row=>row.artist==='Arctic Monkeys'&&row.kind==='artist');
  assert.ok(archived);
  const hashes = new Set();
  for (const row of matrix) {
    const variants=row.variants instanceof Array ? row.variants : [{src:row.cover,sha256:row.sha256}];
    for (const variant of variants) {
      const media=await readFile(join(__dirname,'../../frontend/public',variant.src));
      assert.equal(createHash('sha256').update(media).digest('hex'),variant.sha256);
    }
    hashes.add(variants.at(-1).sha256);
  }
  console.log('Matriz verificada por huella:',matrix.length,'portadas;',hashes.size,'huellas distintas.');
  for(const engine of [chromium,firefox,webkit]) {
    const browser=await engine.launch();
    let video;
    try {
      const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference',
        ...(engine===chromium?{recordVideo:{dir:out,size:{width:960,height:672}}}:{})});
      const email='escena-'+randomUUID().slice(0,9)+'@example.test';
      for(const [path,data,status] of [
        ['register',{email,name:'Lucía Quispe',password},202],['login',{email,password},200],
      ]) {
        const response=await context.request.post(origin+'/api/v1/identity/'+path,{data,headers:{Origin:origin}});
        assert.equal(response.status(),status);
      }
      const page=await context.newPage();
      video=page.video();
      page.setDefaultTimeout(10000);
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      page.on('console',entry=>{if(entry.type()==='error') errors.push(entry.text());});
      page.on('response',response=>{
        const type=response.request().resourceType();
        if(type==='image'&&response.status()>=400) errors.push(response.status()+' '+response.url());
      });
      await page.goto(origin+'/cuenta/perfil');
      const name=page.getByLabel('Nombre completo');
      await expect(name).toHaveValue('Lucía Quispe');
      await expect(page.getByRole('button',{name:'Guardar cambios',exact:true})).toHaveCount(0);
      await name.fill('Lucía Quispe Flores');
      await page.getByRole('button',{name:'Cancelar edición'}).click();
      await expect(name).toHaveValue('Lucía Quispe');
      await page.getByLabel('Ciudad de residencia').fill('Ayacucho');
      await expect(page.locator('datalist option[value=Ayacucho]')).toHaveCount(1);
      await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();
      await expect(page.getByText('Guardamos tu información personal.')).toBeVisible();
      const preferenceLink=page.getByRole('navigation',{name:'Mi cuenta',exact:true}).getByRole('link',{name:'Preferencias'});
      await preferenceLink.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading',{name:'Preferencias.'})).toBeVisible();
      await page.getByLabel('Rock & Indie',{exact:true}).check();
      await page.getByRole('button',{name:'Guardar preferencias'}).click();
      await expect(page.getByText('Guardamos tus preferencias musicales.')).toBeVisible();
      await page.goBack();
      await expect(page.getByRole('heading',{name:'Mi perfil.'})).toBeVisible();
      await page.goForward();
      await expect(page.getByLabel('Rock & Indie',{exact:true})).toBeChecked();
      const native=await page.evaluate(()=>typeof document.startViewTransition==='function');
      await page.goto(origin+'/cuenta/perfil');
      await expect(page.locator('.buyer-account__activity strong').first()).toHaveText('0');
      for(const width of [1440,820,390]) {
        await page.setViewportSize({width,height:1000});
        await expect(page.getByLabel('Ciudad de residencia')).toHaveValue('Ayacucho');
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        if (engine===chromium) await page.screenshot({path:join(out,`perfil-${width}.png`),animations:'disabled'});
      }
      await page.setViewportSize({width:1440,height:1000});
      await page.getByRole('navigation',{name:'Mi cuenta',exact:true}).getByRole('button',{name:'Mis entradas'}).click();
      await expect(page.locator('.wallet-dialog[open]')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('.wallet-dialog[open]')).toHaveCount(0);
      await page.goto(origin+'/eventos?q=Arctic%20Monkeys');
      const article=page.locator('main article').filter({has:page.locator(`img[src*="${archived.id}-"]`)}).first();
      const card=article.locator('[data-cover-source]');
      await expect(card).toBeVisible();
      await card.evaluate(img=>img.decode());
      const title=article.locator('h2 a,h3 a').first();
      await title.focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/eventos\/.+/);
      const detail=page.locator('.detail__img');
      await expect(detail).toBeVisible();
      await detail.evaluate(img=>img.decode());
      await expect(page.locator('html[data-aforo-motion]')).toHaveCount(0);
      await expect(page.locator('main h1')).toBeInViewport();
      await expect(page.locator("#contenido")).toBeFocused();
      if(engine===chromium) {
        await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
        await page.screenshot({path:join(out,'archivo-en-ficha.png'),animations:'disabled'});
        await page.getByRole('button',{name:/^Agregar una:/i}).first().click();
        await page.getByRole('button',{name:/Agregar al carrito/i}).click();
        await page.locator('.w14-cart__panel').getByRole('button',{name:/Continuar con la compra/i}).click();
        await expect(page.locator('.reservation-clock')).toBeVisible();
        await page.locator('[data-method=yape]').click();
        await page.locator('#sim-wallet-phone').fill('912345678');
        await page.locator('#sim-wallet-code').fill('123456');
        await page.getByRole('button',{name:/Confirmar pago simulado/}).click();
        await expect(page.locator('.wallet-dialog[open] .ticket-qr').first()).toBeVisible();
        await page.goto(origin+'/eventos?q=Arctic%20Monkeys');
      }
      if(engine!==chromium) await page.goBack();
      await expect(article).toBeVisible();
      await page.goto(origin+'/escena-local');
      await page.emulateMedia({reducedMotion:'reduce'});
      assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true);
      await page.getByRole('navigation',{name:'Principal',exact:true}).getByRole('link',{name:'Cartelera',exact:true}).click();
      await expect(page).toHaveURL(origin+'/eventos');
      assert.equal(await page.locator('html').getAttribute('data-aforo-motion'),null);
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.evaluate(()=>Object.defineProperty(document,'startViewTransition',{value:undefined,configurable:true}));
      await page.getByRole('navigation',{name:'Principal',exact:true}).getByRole('link',{name:'Escena Local'}).click();
      await expect(page).toHaveURL(origin+'/escena-local');
      assert.deepEqual(errors,[]);
      results.push({engine:engine.name(),native,viewports:[1440,820,390],errors});
      await context.close();
      if(video) {
        const recorded=await video.path();
        await rename(recorded,join(out,'recorrido-transiciones.webm')).catch(async error=>{
          if(error.code!=='EEXIST') throw error;
          await video.saveAs(join(out,'recorrido-transiciones.webm'));
        });
      }
      console.log(engine.name(),'aprobado. API nativa:',native);
    } finally {await browser.close();}
  }
  await writeFile(join(out,'navegadores.json'),JSON.stringify(results,null,2));
}
run().catch(error=>{console.error(error);process.exitCode=1;});
