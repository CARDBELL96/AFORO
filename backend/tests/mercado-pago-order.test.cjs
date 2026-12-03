const {isMercadoPagoSandboxSettlement}=require('../dist/modules/payments/infrastructure/mercado-pago-order');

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
