const {strict:assert}=require('node:assert');
const {readFile,mkdir}=require('node:fs/promises');
const {join}=require('node:path');
const {chromium}=require(process.env.AFORO_PLAYWRIGHT_MODULE||'playwright');

async function main(){
  const base=process.env.AFORO_BROWSER_WEB||'http://127.0.0.1:4182';
  const browser=await chromium.launch({headless:true,executablePath:process.env.AFORO_BROWSER_EXECUTABLE});
  const email='test008-'+Date.now()+'@example.test';
  const password='cuenta-de-laboratorio-008';
  const nextPassword='nueva-cuenta-de-laboratorio-008';
  const errors=[];
  const output=join(__dirname,'evidence');
  await mkdir(output,{recursive:true});
  async function mail(purpose){
    for(let attempt=0;attempt<40;attempt++){
      const log=await readFile(process.env.AFORO_MAIL_OUTBOX,'utf8').catch(()=> '');
      const message=log.trim().split('\n').filter(Boolean).map(line=>JSON.parse(line))
        .findLast(item=>item.email===email&&item.purpose===purpose);
      if(message)return message.text;
      await new Promise(resolve=>setTimeout(resolve,150));
    }
    throw Error('No aparece el correo local de '+purpose);
  }

  try {
    const page=await browser.newPage({viewport:{width:1440,height:960}});
    page.on('pageerror',error=>errors.push(error.message));
    const capture=name=>page.screenshot({path:join(output,name+'.png')});
    const button=(name)=>page.getByRole('button',{name,exact:true});
    const link=(name)=>page.getByRole('link',{name,exact:true});
    const submitEmail=()=>page.getByLabel('Correo electrónico').fill(email);
    const response=(path,status)=>page.waitForResponse(r=>r.url().endsWith(path)&&r.status()===status);
    const waitHeading=name=>page.getByRole('heading',{name,exact:true}).waitFor();
    let holds=0;
    page.on('request',req=>{if(req.url().endsWith('/reservations/hold'))holds++;});

    await page.goto(base+'/eventos/the-1975-aforo-sessions');
    await page.getByRole('button',{name:/Agregar al carrito/}).click();
    await page.getByRole('button',{name:/Continuar con la compra/}).click();
    await button('Iniciar reserva').click();
    await waitHeading('Inicia sesión.');
    assert.equal(holds,0);
    assert.equal(new URL(page.url()).searchParams.get('volver'),'/checkout');
    await capture('login-escritorio');
    await link('Crear una cuenta').click();
    await waitHeading('Crea tu cuenta.');
    await capture('registro');
    await page.getByLabel('Nombre',{exact:true}).fill('Ana de pruebas');
    await submitEmail();
    await page.getByLabel('Contraseña',{exact:true}).fill(password);
    await button('Crear cuenta').click();
    await link('Ingresar código').click();
    await waitHeading('Verifica tu correo.');
    await capture('verificacion');
    const otp=(await mail('verify')).match(/\b\d{6}\b/)[0];
    await submitEmail();
    await page.getByLabel('Código de verificación').fill(otp);
    await button('Verificar correo').click();
    await page.waitForURL('**/checkout');
    assert.equal(holds,0);
    const held=response('/reservations/hold',200);
    await button('Iniciar reserva').click();
    const hold=await held;
    const selection=hold.request().postDataJSON();
    assert.equal(selection.eventId,'demo-f2-the-1975-aforo-sessions');
    assert.equal(selection.quantity,1);
    assert.equal(selection.sectorId,'general');
    assert.equal((await hold.json()).unitCents,18000);
    const paid=response('/payments/demo',200);
    await button('Confirmar pago simulado').click();
    const payment=await (await paid).json();
    const wallet=response('/tickets/mine',200);
    await button('Abrir Mis entradas').click();
    assert.equal((await(await wallet).json())[0].token,payment.tickets[0].token);
    await page.locator('.digital-ticket .ticket-qr').waitFor();
    assert.equal(await page.evaluate(token=>Object.values(localStorage).some(value=>value.includes(token)),payment.tickets[0].token),false);
    await button('Cerrar Mis entradas').click();
    await page.getByLabel('Menú de cuenta').click();
    await link('Mi perfil').click();
    await waitHeading('Tu cuenta.');
    await capture('perfil');
    await button('Renovar sesión').click();
    await page.getByText('Sesión renovada.').waitFor();

    await page.goto(base+'/cuenta/recuperar');
    await waitHeading('Recupera tu cuenta.');
    await capture('recuperacion');
    await submitEmail();await button('Enviar enlace').click();
    const reset=(await mail('reset')).match(/https?:\/\/[^\s]+/)[0];
    await page.goto(reset);
    await waitHeading('Cambia tu contraseña.');
    await capture('restablecer');
    await page.getByLabel('Contraseña',{exact:true}).fill(nextPassword);
    await button('Actualizar contraseña').click();
    await page.getByText('Contraseña actualizada.',{exact:false}).waitFor();
    await link('Iniciar sesión').click();
    await waitHeading('Inicia sesión.');
    await page.setViewportSize({width:390,height:844});
    const title=await page.getByRole('heading',{name:'Inicia sesión.'}).boundingBox();
    const header=await page.locator('.chrome').boundingBox();
    const cart=await page.getByRole('button',{name:/^Carrito/}).boundingBox();
    assert.ok(title.y>=header.y+header.height);
    assert.ok(cart.x+cart.width<=390);
    await capture('login-movil');
    await submitEmail();
    await page.getByLabel('Contraseña',{exact:true}).fill(nextPassword);
    await button('Iniciar sesión').click();
    await waitHeading('Tu cuenta.');
    await button('Cerrar sesión').click();
    await page.waitForURL(base+'/');
    await page.goto(base+'/eventos');
    await page.getByRole('button',{name:/^Guardar /}).first().click();
    await waitHeading('Inicia sesión.');
    await submitEmail();
    await page.getByLabel('Contraseña',{exact:true}).fill(nextPassword);
    await button('Iniciar sesión').click();
    await page.waitForURL('**/eventos');
    await page.getByRole('button',{name:/^Quitar .+ de guardados/}).first().waitFor();
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({selection,holds,paid:payment.tickets.length,wallet:true,
      tokenInLocalStorage:false,verified:true,reset:true,savedContext:true,mobileWidth:390,pageErrors:errors},null,2));
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
