param(
    [Parameter(Mandatory)][string]$ApiOrigin,
    [string[]]$ClientOrigins = @()
)
$ErrorActionPreference = 'Stop'
$prevApi = $env:AFORO_TEST_API_ORIGIN
$prevClients = $env:AFORO_TEST_CLIENT_ORIGINS
try {
    $env:AFORO_TEST_API_ORIGIN = $ApiOrigin
    $env:AFORO_TEST_CLIENT_ORIGINS = ($ClientOrigins -join ',')
    $probe = @'
const assert = require("node:assert/strict");
function exactHttps(val) {
  const u = new URL(val);
  assert(u.protocol === "https:" && u.origin === val, "Proporciona un origen HTTPS exacto: " + val);
  return u.origin;
}
async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  assert.equal(res.status, 200, "HTTP inesperado en " + url + ": " + res.status);
  return res.json();
}
async function main() {
  const api = exactHttps(process.env.AFORO_TEST_API_ORIGIN);
  const clients = (process.env.AFORO_TEST_CLIENT_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean).map(exactHttps);
  const health = await getJson(api + "/health");
  assert.equal(health.service, "aforo-api-core", "Respuesta health inesperada.");
  const spec = await getJson(api + "/openapi.json");
  assert(spec.paths && spec.paths["/api/v1/reservations/quote"], "OpenAPI no incluye la cotización contextual.");
  const before = await getJson(api + "/metrics/cache");
  await getJson(api + "/api/v1/catalog/events");
  await getJson(api + "/api/v1/catalog/events");
  const after = await getJson(api + "/metrics/cache");
  assert(after.enabled && after.hits > before.hits, "No se verificó un acierto de caché Redis.");
  for (const client of clients) {
    const proxy = await fetch(client + "/api/v1/catalog/published", { signal: AbortSignal.timeout(15000) });
    assert.equal(proxy.status, 200, "Un proxy de frontend no entregó 200: " + client);
    assert((proxy.headers.get("content-type") || "").includes("application/json"), "Content-Type inesperado en proxy: " + client);
    const cors = await fetch(api + "/api/v1/catalog/published", {
      method: "OPTIONS",
      headers: { Origin: client, "Access-Control-Request-Method": "GET" },
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(cors.status, 204, "CORS preflight falló para " + client + ": " + cors.status);
    assert.equal(cors.headers.get("access-control-allow-origin"), client, "Origen de Vercel no autorizado en CORS: " + client);
  }
  console.log(JSON.stringify({
    health: health.service,
    openapi: spec.openapi,
    cacheEnabled: after.enabled,
    cacheHitsDelta: after.hits - before.hits,
    frontendProxies: clients.length,
  }));
}
main().catch(err => { console.error(err.message || err); process.exitCode = 1; });
'@
    $probe | node -
    if ($LASTEXITCODE) { throw 'Falló la verificación cloud de API Core / proxies.' }
} finally {
    $env:AFORO_TEST_API_ORIGIN = $prevApi
    $env:AFORO_TEST_CLIENT_ORIGINS = $prevClients
}
