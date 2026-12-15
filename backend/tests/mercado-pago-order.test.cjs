const {createHmac}=require('node:crypto');
const {isMercadoPagoSandboxSettlement,MercadoPagoOrders,validMercadoPagoSignature}=require('../dist/modules/payments/infrastructure/mercado-pago-order');

const expected={providerOrderId:'ORDTST01AFORO',externalReference:'reservation-1',sellerId:'1234',totalCents:1050};
const order={id:expected.providerOrderId,external_reference:expected.externalReference,user_id:'1234',
  country_code:'PER',currency:'PEN',type:'online',status:'processed',status_detail:'accredited',
  total_amount:'10.50',total_paid_amount:'10.50'};

test('Checkout Pro accepts a matching accredited sandbox order',()=>{
  expect(isMercadoPagoSandboxSettlement(order,expected)).toBe(true);
});

test.each([
  {status:'created'},{status:'failed'},{status_detail:'partially_refunded'},
  {total_paid_amount:'10.49'},{total_amount:'10.51'},{currency:'USD'},
  {external_reference:'other'},{user_id:'5678'},
])('Checkout Pro refuses a nonmatching settlement %o',override=>{
  expect(isMercadoPagoSandboxSettlement({...order,...override},expected)).toBe(false);
});

test('Checkout Pro refuses a matching order outside the sandbox',()=>{
  const id='ORD01AFORO';
  expect(isMercadoPagoSandboxSettlement({...order,id},{...expected,providerOrderId:id})).toBe(false);
});

const config={token:'APP_USR-fixture',sellerId:'123456',webhookSecret:'firma-local-de-pruebas',webOrigin:'https://web.example.test'};

test.each([
  {id:123456,site_id:'MPE',tags:[]},
  {id:123456,site_id:'MLA',tags:['test_user']},
  {id:654321,site_id:'MPE',tags:['test_user']},
])('rechaza vendedor de producción, país o identidad ajena',async seller=>{
  const api=new MercadoPagoOrders(config,async()=>Response.json(seller));
  await expect(api.requireTestSeller()).rejects.toMatchObject({code:'MERCADO_PAGO_TEST_SELLER_REQUIRED'});
});

test.each([new Response(null,{status:503}),Response.json([])])('traduce una respuesta inválida de Orders',async response=>{
  const api=new MercadoPagoOrders(config,async()=>response);
  await expect(api.requireTestSeller()).rejects.toMatchObject({code:'MERCADO_PAGO_UNAVAILABLE'});
});

test('un timeout del proveedor simulado falla explícitamente y conserva el plazo de la solicitud',async()=>{
  const transport=jest.fn(async (_url,request)=>{
    expect(request.signal).toBeInstanceOf(AbortSignal);
    throw new DOMException('Tiempo agotado','TimeoutError');
  });
  const api=new MercadoPagoOrders(config,transport);
  await expect(api.requireTestSeller()).rejects.toMatchObject({code:'MERCADO_PAGO_UNAVAILABLE',status:502});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('valida el manifiesto firmado y rechaza la alteración de la orden o solicitud',()=>{
  const id='ORDTST0123456789ABCDEFGHIJ', requestId='request-123', ts='1780000000';
  const sign=(order,request)=>createHmac('sha256',config.webhookSecret)
    .update(`id:${order.toLowerCase()};request-id:${request};ts:${ts};`).digest('hex');
  const header=`ts=${ts},v1=${sign(id,requestId)}`;
  const verify=(order,request,signature)=>validMercadoPagoSignature(config.webhookSecret,order,request,signature);
  expect(verify(id,requestId,header)).toBe(true);
  expect(verify(id+'Z',requestId,header)).toBe(false);
  expect(verify(id,'request-124',header)).toBe(false);
  expect(verify(id,requestId,header+',ts='+ts)).toBe(false);
  expect(verify(id,requestId,'v1=invalida')).toBe(false);
});
