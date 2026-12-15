const {spec}=require('../dist/openapi');
const {routes}=require('../dist/http-contract');

const operations=Object.entries(spec.paths).flatMap(([path,methods])=>
  Object.entries(methods).map(([method,operation])=>({path,method,...operation})));

test('OpenAPI identifica las operaciones HTTP y sus grupos modulares',()=>{
  expect(spec.openapi).toBe('3.0.3');
  expect(operations).toHaveLength(Object.keys(routes).length);
  expect(new Set(operations.map(operation=>operation.operationId)).size).toBe(operations.length);
  expect(spec.tags.map(tag=>tag.name)).toEqual([
    'Catalog','Identity','Reservations','Payments','Tickets','Access','System','Observability',
  ]);
  for(const operation of operations){
    const route=routes[operation.operationId];
    expect([operation.method.toUpperCase(),operation.path]).toEqual([route.method,route.path]);
    expect(operation.tags).toHaveLength(1);
    expect(spec.tags.some(tag=>tag.name===operation.tags[0])).toBe(true);
    expect(operation.summary).toBeTruthy();
    expect(operation.description).toBeTruthy();
    expect((operation.responses[200]??operation.responses[201]??operation.responses[202]).description).toBeTruthy();
  }
});

test('OpenAPI resuelve sus referencias y declara permisos, alias e idempotencia',()=>{
  const references=[];
  function collect(node){
    if(!node || typeof node!=='object')return;
    if(node.$ref)references.push(node.$ref);
    Object.values(node).forEach(collect);
  }
  collect(spec);
  expect(references.length).toBeGreaterThan(0);
  for(const reference of references)
    expect(reference.slice(2).split('/').reduce((value,key)=>value?.[key],spec)).toBeDefined();

  const byId=Object.fromEntries(operations.map(operation=>[operation.operationId,operation]));
  const roles={quoteReservation:'FAN',holdReservation:'FAN',holdReservationAlias:'FAN',approveDemoPayment:'FAN',validateEntry:'GATE_OPERATOR',listMyTickets:'FAN'};
  const cookieOnly=new Set(['getProfile','updateProfile','changePassword','requestEmailChange','confirmEmailChange','revokeOtherSessions','renewAccount','verifyEmail','listMyTickets','startMercadoPagoTest','checkMercadoPagoTest']);
  for(const operation of operations)
    if(/^\/api\/v1\/(studio|gate)\//.test(operation.path))cookieOnly.add(operation.operationId);
  const cookie=[{sessionCookie:[]}];
  for(const operation of operations){
    const role=roles[operation.operationId];
    expect(operation['x-required-role']).toBe(role);
    expect(operation.security).toEqual(cookieOnly.has(operation.operationId)?cookie:
      role?[...cookie,{bearerAuth:[]}]:undefined);
    expect(operation.responses[401]!==undefined).toBe(Boolean(role)||cookieOnly.has(operation.operationId)||operation.operationId==='loginAccount');
  }
  expect(byId.holdReservationAlias.requestBody).toEqual(byId.holdReservation.requestBody);
  expect(byId.holdReservationAlias.responses).toEqual(byId.holdReservation.responses);
  expect(operations.filter(operation=>operation.parameters?.some(parameter=>parameter.$ref==='#/components/parameters/IdempotencyKey')).map(operation=>operation.operationId))
    .toEqual(['holdReservation','holdReservationAlias','approveDemoPayment']);
  expect(byId.validateEntry.responses[200].content['application/json'].examples.alreadyUsed.value.admitted).toBe(false);
});
