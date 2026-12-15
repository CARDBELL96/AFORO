const { IntelligenceQuota } = require('../dist/modules/catalog/application/intelligence-quota');
const { generate, geminiProvider } = require('../dist/modules/catalog/infrastructure/intelligence');
const refine = '/api/ai/events/refine';
const request = { version: 1, data: { brief: { concept: 'Festival ficticio de jazz' }, field: 'slogan', current: '' } };
const signal = () => new AbortController().signal;
const provider = generate => ({ mode: 'test', generate });

test('refina un único campo y rechaza una salida que intenta editar precio', async () => {
  await expect(generate(refine, request, provider(async () => ({ slogan:'Jazz cerca de ti' })), signal(), 1000))
    .resolves.toEqual({ version:1, mode:'test', data:{ slogan:'Jazz cerca de ti' } });
  await expect(generate(refine, request, provider(async () => ({ slogan:'Jazz', price:0 })), signal(), 1000))
    .rejects.toMatchObject({ code:'invalid_response' });
});

test('configuración ausente, entrada inválida, cancelación y timeout son distinguibles', async () => {
  await expect(generate(refine, request, undefined, signal(), 1000)).rejects.toMatchObject({code:'not_configured',status:503});
  await expect(generate(refine, {...request,version:2}, provider(jest.fn()), signal(), 1000)).rejects.toMatchObject({code:'invalid_input'});
  const controller=new AbortController();
  const fixture=provider(jest.fn(()=>new Promise(()=>{})));
  const pending=generate(refine,request,fixture,controller.signal,1000);
  controller.abort();
  await expect(pending).rejects.toMatchObject({code:'cancelled'});
  const keepAlive=setTimeout(()=>{},100);
  try {await expect(generate(refine,request,fixture,signal(),5)).rejects.toMatchObject({code:'timeout',status:504});}
  finally {clearTimeout(keepAlive);}
});

test('Gemini recibe esquema y credencial en cabecera, y comunica indisponibilidad', async () => {
  const fetch=jest.spyOn(globalThis,'fetch').mockResolvedValueOnce(new Response(null,{status:503}));
  try {
    await expect(generate(refine,request,geminiProvider('models/gemini-fixture','synthetic-fixture'),signal(),1000))
      .rejects.toMatchObject({code:'provider_unavailable',status:503});
    const [url, options]=fetch.mock.calls[0];
    expect(url).toMatch(/\/models\/gemini-fixture:generateContent$/);
    expect(url).not.toContain('synthetic-fixture');
    expect(options.headers['x-goog-api-key']).toBe('synthetic-fixture');
    expect(JSON.parse(options.body).generationConfig.responseJsonSchema.required).toEqual(['slogan']);
    expect(fetch).toHaveBeenCalledTimes(1);
  } finally {fetch.mockRestore();}
});

test('organización limitada a 2 en vuelo y 12 por minuto, con recuperación tras error', async () => {
  let now=0;
  const quota=new IntelligenceQuota(()=>now);
  let release;
  const slow=new Promise(resolve=>{release=resolve;});
  const first=quota.run('org',()=>slow);
  const second=quota.run('org',()=>slow);
  await expect(quota.run('org',async()=>1)).rejects.toMatchObject({code:'local_limit'});
  release();
  await Promise.all([first,second]);
  for(let attempt=0;attempt<10;attempt++) await quota.run('org',async()=>1);
  await expect(quota.run('org',async()=>1)).rejects.toMatchObject({code:'local_limit'});
  now=60_000;
  await expect(quota.run('org',async()=>{throw new Error('fixture');})).rejects.toThrow('fixture');
  await expect(quota.run('org',async()=>1)).resolves.toBe(1);
});

test('ocho solicitudes en vuelo es el tope compartido del proceso', async () => {
  const quota=new IntelligenceQuota();
  let release;
  const slow=new Promise(resolve=>{release=resolve;});
  const calls=Array.from({length:8},(_,index)=>quota.run(String(index),()=>slow));
  await expect(quota.run('other',async()=>1)).rejects.toMatchObject({code:'local_limit'});
  release();
  await Promise.all(calls);
  await expect(quota.run('other',async()=>1)).resolves.toBe(1);
});

test('Gemini traduce 401/403, 429, 400/404, finishReason distinto de STOP y filtra partes thought', async () => {
  const cases = [
    [401, 'provider_auth', 502],
    [403, 'provider_auth', 502],
    [429, 'provider_quota', 429],
    [400, 'provider_model', 502],
    [404, 'provider_model', 502],
  ];
  for (const [httpStatus, code, expectedStatus] of cases) {
    const spy = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status: httpStatus }));
    try {
      await expect(generate(refine, request, geminiProvider('gemini-fixture', 'synthetic-key'), signal(), 1000))
        .rejects.toMatchObject({ code, status: expectedStatus });
    } finally { spy.mockRestore(); }
  }
  const truncated = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({
    candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{"slogan":"Truncado"}' }] } }],
  }), { status: 200 }));
  try {
    await expect(generate(refine, request, geminiProvider('gemini-fixture', 'synthetic-key'), signal(), 1000))
      .rejects.toMatchObject({ code: 'invalid_response', status: 502 });
  } finally { truncated.mockRestore(); }

  const withThought = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({
    candidates: [{
      finishReason: 'STOP',
      content: { parts: [{ thought: true, text: 'razonamiento interno' }, { text: '{"slogan":"Jazz vivo en Ayacucho"}' }] },
    }],
  }), { status: 200 }));
  try {
    await expect(generate(refine, request, geminiProvider('gemini-fixture', 'synthetic-key'), signal(), 1000))
      .resolves.toEqual({ version: 1, mode: 'generative', data: { slogan: 'Jazz vivo en Ayacucho' } });
  } finally { withThought.mockRestore(); }
});

test('venues/suggest rechaza suma de capacidades distinta o nombres duplicados; sales/insights exige DEMO', async () => {
  const venueReq = {
    version: 1,
    data: { template: 'Festival', capacity: 1000, dimensions: '', category: 'Música', sectors: 'General, VIP', preferences: '' },
  };
  await expect(generate('/api/ai/venues/suggest', venueReq, provider(async () => ({
    template: 'Festival',
    distribution: 'Distribución de prueba',
    sectors: [{ name: 'General', capacity: 700, price: 80, color: '#112233' }, { name: 'VIP', capacity: 200, price: 150, color: '#445566' }],
  })), signal(), 1000)).rejects.toMatchObject({ code: 'invalid_response', status: 502 });

  await expect(generate('/api/ai/venues/suggest', venueReq, provider(async () => ({
    template: 'Festival',
    distribution: 'Distribución con duplicado',
    sectors: [{ name: 'General', capacity: 500, price: 80, color: '#112233' }, { name: ' general ', capacity: 500, price: 120, color: '#445566' }],
  })), signal(), 1000)).rejects.toMatchObject({ code: 'invalid_response', status: 502 });

  await expect(generate('/api/ai/sales/insights', {
    version: 1,
    data: { demo: 'REAL', revenueCents: 100, paid: 1, reserved: 0, issued: 1, capacity: 10, occupancy: 10, sectors: [], timeline: [], methods: [] },
  }, provider(jest.fn()), signal(), 1000)).rejects.toMatchObject({ code: 'invalid_input', status: 400 });
});
