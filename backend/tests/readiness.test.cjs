const {httpServer}=require('../dist/http');
const {spec}=require('../dist/openapi');

test('cabeceras de transporte, correlación y origen obligatorio para mutaciones de sesión',async()=>{
  const logs=jest.spyOn(console,'info').mockImplementation(()=>{});
  const allowed='https://web.example.test';
  const server=httpServer({},spec,{production:true,origins:new Set([allowed])});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const uri='http://127.0.0.1:'+server.address().port;
  try{
    const read=await fetch(uri+'/health',{headers:{origin:allowed,'x-forwarded-proto':'https'}});
    expect(read.status).toBe(200);
    expect(read.headers.get('strict-transport-security')).toContain('max-age=');
    expect(read.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(read.headers.get('x-request-id')).toMatch(/^[a-f0-9-]{36}$/);
    expect(read.headers.get('access-control-expose-headers')).toBe('X-Request-Id');
    const docs=await fetch(uri+'/docs',{headers:{origin:allowed}});
    const csp=docs.headers.get('content-security-policy');
    const nonce=/nonce="([^"]+)"/.exec(await docs.text())[1];
    expect(csp).toContain("'nonce-"+nonce+"'");
    const closed=await fetch(uri+'/api/v1/identity/logout',{method:'POST',
      headers:{cookie:'aforo_session='+'x'.repeat(43),'Content-Type':'application/json'},body:'{}'});
    expect(closed.status).toBe(403);
    expect((await closed.json()).error.code).toBe('ORIGIN_REQUIRED');
    const badOrigin=await fetch(uri+'/health',{headers:{origin:'https://other.example.test'}});
    expect(badOrigin.status).toBe(403);
    expect(JSON.parse(logs.mock.calls[0][0])).toEqual(expect.objectContaining({requestId:read.headers.get('x-request-id'),status:200}));
    expect(logs.mock.calls.flat().join(' ')).not.toContain('aforo_session');
  }finally{
    await new Promise(resolve=>server.close(resolve));
    logs.mockRestore();
  }
});
