const assert=require('node:assert/strict');

module.exports=async function checkContinuity({tab,waitFor,pool,eventId,webOrigin,eventName,messages}) {
  const navigate=path=>tab.send('Page.navigate',{url:webOrigin+path});
  const evalPage=expression=>tab.evaluate(expression);
  const findButton=(label,scope)=>`Array.from(document.querySelectorAll(${JSON.stringify(scope??'button')}))
    .find(element=>element.checkVisibility({checkVisibilityCSS:true}) &&
    (element.getAttribute('aria-label')??element.textContent.trim())===${JSON.stringify(label)})`;
  const click=async(label,scope)=>{
    await waitFor(()=>evalPage(`Boolean(${findButton(label,scope)})`),label);
    assert(await evalPage(`(()=>{const button=${findButton(label,scope)};button.focus({preventScroll:true});button.click();return true;})()`),label);
  };
  const field=async(name,value)=>assert(await evalPage(`(()=>{
    const input=document.querySelector('.account-dialog [name="'+${JSON.stringify(name)}+'"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});
    input.dispatchEvent(new Event('input',{bubbles:true}));
    return true;
  })()`),name);
  const key=async(value,code)=>{
    for(const type of ['keyDown','keyUp'])
      await tab.send('Input.dispatchKeyEvent',{type,key:value,code:value,windowsVirtualKeyCode:code});
  };
  const viewport=(width,height)=>tab.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
  const visible=async(selector)=>waitFor(()=>evalPage(`Boolean(document.querySelector(${JSON.stringify(selector)})?.checkVisibility({checkVisibilityCSS:true}))`),selector);
  const absent=async(selector)=>waitFor(()=>evalPage(`!document.querySelector(${JSON.stringify(selector)})`),'cierre '+selector);
  const screenshot=async(label)=>{
    await evalPage(`Promise.allSettled(document.getAnimations().filter(animation=>
      Number.isFinite(animation.effect?.getComputedTiming().endTime)).map(animation=>animation.finished))`);
    assert(await evalPage('document.documentElement.scrollWidth <= innerWidth'),label+' desborda el viewport');
    const mask=label.includes('wallet');
    if(mask) await evalPage("document.querySelectorAll('.ticket-qr').forEach(qr=>qr.style.visibility='hidden')");
    try { await tab.screenshot(label); }
    finally {if(mask) await evalPage("document.querySelectorAll('.ticket-qr').forEach(qr=>qr.style.visibility='')");}
  };
  const user='continuity-fan@example.test';
  const password='Continuidad-academica-008';
  const stats=async()=>(await pool.query(`SELECT count(*)::int AS holds FROM reservations WHERE event_id=$1`,[eventId])).rows[0].holds;
  const initialHolds=await stats();
  const detail='/eventos/'+eventId+'#entradas';
  await viewport(1440,900);
  await navigate('/eventos');
  await tab.visible(eventName);
  if(process.env.AFORO_BROWSER_EXHIBITION==='1'){
    const search='input[placeholder="Artista, lugar o ciudad"]';
    await visible(search);
    await evalPage(`(()=>{
      const input=document.querySelector(${JSON.stringify(search)});
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Encuentro de ensayo');
      input.dispatchEvent(new Event('input',{bubbles:true}));
    })()`);
    await waitFor(()=>evalPage("new URLSearchParams(location.search).get('q')==='Encuentro de ensayo'"),'filtro de búsqueda');
    await waitFor(()=>evalPage(`Boolean(document.querySelector('.explore a[href="/eventos/${eventId}"]'))`),'resultado del catálogo');
    const result=`.explore a[href="/eventos/${eventId}"]`;
    if(tab.follow) await tab.follow(result, '/eventos/'+eventId);
  }
  assert(await evalPage("!document.querySelector('dialog[open]')"));
  await navigate('/cuenta/perfil?vista=compras');
  await visible('.account-dialog[open]');
  assert.equal(await evalPage("document.querySelector('.account-purchases')"),null);
  await key('Escape',27);
  await absent('.account-dialog');
  await navigate(detail);
  await visible('.stub__actions');
  await screenshot('continuidad-cabecera-escritorio');

  await click('Agregar al carrito');
  await visible('.account-dialog[open]');
  assert.equal(await evalPage('location.pathname+location.hash'),detail);
  assert.equal(await evalPage("document.activeElement.id"),'account-dialog-title');
  await key('Tab',9);
  assert(await evalPage("Boolean(document.activeElement.closest('.account-dialog'))"));
  await key('Escape',27);
  await absent('.account-dialog');
  assert.equal(await evalPage('document.activeElement.textContent.trim()'),'Agregar al carrito');
  assert.equal(await stats(),initialHolds);
  await click('Iniciar sesión','.account-guest button');
  await visible('.account-dialog[open]');
  await click('Olvidé mi contraseña','.account-dialog button');
  assert.equal(await evalPage('document.querySelector("#account-dialog-title").textContent'),'Recupera tu cuenta.');
  await key('Escape',27);
  await absent('.account-dialog');

  await click('Reservar');
  await visible('.account-dialog[open]');
  assert.equal(await evalPage('document.querySelector("#account-dialog-title").textContent'),'Crea tu cuenta.');
  await screenshot('continuidad-registro-escritorio');
  await viewport(390,844);
  await screenshot('continuidad-registro-movil');
  await viewport(1440,900);
  await field('name','Compradora de ensayo');
  await field('email',user);
  await field('password',password);
  assert(await evalPage("!document.querySelector('.account-dialog form').checkValidity()"));
  assert(await evalPage("document.querySelector('.account-dialog input[type=checkbox]').click()===undefined"));
  await click('Crear cuenta','.account-dialog button');
  await click('Ingresar código','.account-dialog button');
  await waitFor(()=>messages.get(user),'correo autorizado de laboratorio');
  await field('code',messages.get(user));
  assert.equal(await stats(),initialHolds);
  await click('Verificar correo','.account-dialog button');
  await visible('.reservation-clock');
  assert.equal(await stats(),initialHolds+1);
  assert.equal(await evalPage('location.pathname'),'/checkout');
  await screenshot('continuidad-checkout-escritorio');
  const paymentMethod=process.env.AFORO_BROWSER_PAYMENT==='yape'?'yape':'card';
  const paymentFields=paymentMethod==='yape'
    ? {'sim-wallet-phone':'987654321','sim-wallet-code':'123456'}
    : {'sim-card-number':'1111222233334444','sim-card-holder':'Ensayo AFORO','sim-card-expiry':'1299','sim-card-cvv':'123'};
  await evalPage(`document.querySelector('[data-method="${paymentMethod}"]').click()`);
  for(const [id,value] of Object.entries(paymentFields)){
    await waitFor(()=>evalPage(`Boolean(document.getElementById(${JSON.stringify(id)}))`),id);
    await evalPage(`(()=>{
      const input=document.getElementById(${JSON.stringify(id)});
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});
      input.dispatchEvent(new Event('input',{bubbles:true}));
    })()`);
  }
  await evalPage("document.querySelector('.sim-actions button').click()");
  await click('Ver mis entradas en Wallet');
  await visible('.wallet-dialog[open]');
  await tab.visible(eventName);
  await visible('.wallet-dialog [role=img][aria-label*="QR"]');
  await screenshot('continuidad-wallet-escritorio');
  const [entry]=await evalPage("fetch('/api/v1/tickets/mine').then(r=>r.json())");
  assert.equal(entry.eventId,eventId);
  const paid=await pool.query(`SELECT p.method FROM payments p
    JOIN reservations r ON r.id=p.reservation_id
    JOIN identity_users u ON u.id=r.buyer_id
    WHERE u.email=$1 AND r.event_id=$2`,[user,eventId]);
  assert.deepEqual(paid.rows,[{method:paymentMethod}]);
  assert.equal(await stats(),initialHolds+1);
  await click('Cerrar Mis entradas','.wallet-dialog button');

  await click('Menú de cuenta','.account-menu summary');
  await screenshot('continuidad-menu-escritorio');
  await click('Mis compras','.account-menu a');
  await visible('.account-purchases article');
  assert(await evalPage('Boolean(document.querySelector(".account-purchases article small")?.textContent.startsWith("Pedido "))'));
  await tab.send('Page.reload');
  await visible('.account-purchases article');
  await click('Menú de cuenta','.account-menu summary');
  await click('Cerrar sesión','.account-menu button');
  await waitFor(()=>evalPage("Boolean(document.querySelector('.account-guest'))"),'sesión cerrada');
  assert.equal(await evalPage("fetch('/api/v1/identity/profile').then(r=>r.status)"),401);

  await navigate(detail);
  await visible('.stub__actions');
  await click('Agregar al carrito');
  await visible('.account-dialog[open]');
  await pool.query("UPDATE sector_inventory SET capacity=sold_count+active_holds_count WHERE event_id=$1",[eventId]);
  const login=async()=>{
    await field('email',user);
    await field('password',password);
    await click('Iniciar sesión','.account-dialog button');
  };
  await login();
  await visible('.ticket-panel [role=alert]');
  assert.equal(await evalPage('document.querySelector(".ticket-panel [role=alert]").textContent'),'Aforo insuficiente.');
  assert.equal(await stats(),initialHolds+1);
  await screenshot('continuidad-aforo-cambio');
  await pool.query("UPDATE sector_inventory SET capacity=10 WHERE event_id=$1",[eventId]);

  await click('Menú de cuenta','.account-menu summary');
  await click('Cerrar sesión','.account-menu button');
  await waitFor(()=>evalPage("Boolean(document.querySelector('.account-guest'))"),'cerrar sesión antes de reintentar');
  await click('Agregar al carrito');
  await login();
  await visible('.drawer[data-open=true] .cart-line');
  assert.equal(await evalPage('document.querySelectorAll(".cart-line").length'),1);
  assert.equal(await stats(),initialHolds+1);
  await click('Cerrar carrito','.drawer button');

  await viewport(390,844);
  await click('Menú de cuenta','.account-menu summary');
  await screenshot('continuidad-menu-movil');
  await click('Mis entradas / Wallet','.account-menu button');
  await visible('.wallet-dialog[open]');
  await screenshot('continuidad-wallet-movil');
  await click('Cerrar Mis entradas','.wallet-dialog button');
  await viewport(1440,900);
  await click('Menú de cuenta','.account-menu summary');
  await click('Cerrar sesión','.account-menu button');
  await waitFor(()=>evalPage("Boolean(document.querySelector('.account-guest'))"),'cerrar sesión antes de continuar compra');
  await click('Carrito (1 entrada)');
  await click('Continuar con la compra →');
  await visible('.account-dialog[open]');
  await pool.query("UPDATE catalog_sectors SET price_cents=4500 WHERE event_id=$1",[eventId]);
  await login();
  assert.match((await waitFor(()=>tab.dialogs.shift(),'confirmación del precio actualizado')).message,/40.*45/);
  await tab.send('Page.handleJavaScriptDialog',{accept:false});
  assert.equal(await stats(),initialHolds+1);
  await click('Continuar con la compra →');
  await waitFor(()=>tab.dialogs.shift(),'segundo intento de confirmación');
  await tab.send('Page.handleJavaScriptDialog',{accept:true});
  await visible('.reservation-clock');
  assert.equal(await stats(),initialHolds+2);
  const current=await pool.query("SELECT unit_cents FROM reservations WHERE event_id=$1 AND status='PENDING_PAYMENT'",[eventId]);
  assert.deepEqual(current.rows,[{unit_cents:4500}]);
  return {ticketToken:entry.token,checks:{
    publicExplore:true, privateRouteProtected:true, recoveryPanel:true, contextPreserved:true, keyboardAndCancel:true, registrationAndVerification:true,
    onlyOneHold:true, connectedPayment:true, walletAndOrders:true, sessionReload:true, logout:true,
    changedAvailability:true, changedPriceConfirmation:true, existingLoginContinuesCart:true, desktop:true, mobile:true,
  }};
};
