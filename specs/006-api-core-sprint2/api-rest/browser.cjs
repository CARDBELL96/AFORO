const assert=require('node:assert/strict');
const {join}=require('node:path');
const {chromium}=require(process.env.AFORO_PLAYWRIGHT_MODULE || 'playwright');

async function verify(){
  const api=process.env.AFORO_BROWSER_API || 'http://127.0.0.1:4310';
  const web=process.env.AFORO_BROWSER_WEB || 'http://127.0.0.1:4182';
  const browser=await chromium.launch({headless:true,executablePath:process.env.AFORO_BROWSER_EXECUTABLE});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:950}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(api+'/docs');
    await page.locator('.opblock').first().waitFor();
    const swaggerTags=await page.locator('.opblock-tag').evaluateAll(tags=>tags.map(tag=>tag.dataset.tag));
    assert.deepEqual(swaggerTags,[
      'Catalog','Identity','Reservations','Payments','Tickets','Access','System','Observability',
    ]);
    assert.equal(await page.locator('.opblock').count(),10);
    await page.screenshot({path:join(__dirname,'evidence','swagger.png'),fullPage:true});

    await page.goto(web+'/eventos/the-1975-aforo-sessions');
    await page.getByRole('button',{name:/Agregar al carrito/}).click();
    await page.getByRole('button',{name:/Continuar con la compra/}).click();
    const held=page.waitForResponse(response=>response.url().endsWith('/reservations/hold')&&response.ok());
    await page.getByRole('button',{name:'Iniciar reserva'}).click();
    const hold=await (await held).json();
    await page.getByLabel('Titular ficticio').fill('Asistente de prueba');
    const paid=page.waitForResponse(response=>response.url().endsWith('/payments/demo')&&response.ok());
    await page.getByRole('button',{name:'Confirmar pago simulado'}).click();
    const payment=await (await paid).json();
    await page.getByRole('button',{name:'Abrir Mis entradas',exact:true}).click();
    await page.locator('.digital-ticket .ticket-qr').waitFor();
    assert.equal(payment.order.reservationId,hold.id);
    assert.equal(payment.tickets.length,1);
    const walletMatches=await page.evaluate(({id,token})=>{
      const tickets=JSON.parse(localStorage.getItem('aforo.fusion.tickets.v1'));
      return tickets.filter(ticket=>ticket.ticketId===id && ticket.demoToken===token).length===1;
    },payment.tickets[0]);
    assert.ok(walletMatches);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({
      swaggerTags,operations:10,reservation:hold.id,order:payment.order.id,tickets:payment.tickets.length,walletMatches,errors,
    },null,2));
  } finally { await browser.close(); }
}
verify().catch(error=>{console.error(error.message);process.exitCode=1;});
