const assert = require('node:assert/strict');

async function main() {
  const api = new URL(process.argv[2] || 'http://127.0.0.1:4310');
  const web = process.argv[3] && new URL(process.argv[3]);
  const path = '/api/v1/identity/register';
  const contract = await fetch(new URL('/openapi.json', api), { signal: AbortSignal.timeout(5000) });
  assert.equal(contract.status, 200, 'No se pudo leer OpenAPI de la API.');
  assert.ok((await contract.json()).paths?.[path]?.post, 'El proceso activo de API Core no publica el registro. Revisa puerto, compilación y proceso.');
  for (const target of [api, ...(web ? [web] : [])]) {
    const response = await fetch(new URL(path, target), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(5000),
    });
    const result = await response.json();
    const code = result.error?.code;
    assert.equal(response.status, 400, `Registro en ${target.origin} devolvió ${response.status} ${code || ''}.`);
    assert.equal(code, 'INVALID_INPUT', 'La API debe validar el cuerpo vacío sin escribir en PostgreSQL.');
    console.log(`${target.origin} POST ${path} → 400 ${code}`);
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
