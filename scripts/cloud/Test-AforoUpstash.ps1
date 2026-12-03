param([string]$StoreDirectory)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'AforoSecretStore.ps1')
$root=Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$secretVal = Get-AforoCloudSecret -Key 'REDIS_URL' -StoreDirectory $StoreDirectory
if (!$secretVal) { throw 'Todavía no hay URL de Upstash en el almacén local de Windows.' }
$previous=$env:REDIS_URL
Push-Location -LiteralPath $root
try {
    $env:REDIS_URL=$secretVal
    $uri=[uri]$env:REDIS_URL
    if (!$uri.IsAbsoluteUri -or $uri.Scheme -ne 'rediss' -or $uri.Host -notmatch '\.upstash\.io$') {
        throw 'La conexión requiere una URL Redis nativa de Upstash con rediss.'
    }
    $probe = @'
const { randomUUID } = require("node:crypto");
const { createClient } = require("./backend/node_modules/redis");
const redis = createClient({
    url: process.env.REDIS_URL,
    socket: { connectTimeout: 8000, reconnectStrategy: false },
});
redis.on("error", () => {});
async function verify() {
    await redis.connect();
    if (await redis.ping() !== "PONG") throw new Error("PING");
    const key = "aforo:validation:" + randomUUID();
    await redis.set(key, "ok", { EX: 60, NX: true });
    const value = await redis.eval("return redis.call([[GET]],KEYS[1])", { keys: [key], arguments: [] });
    const ttl = await redis.ttl(key);
    await redis.del(key);
    if (value !== "ok" || ttl <= 0) throw new Error("TTL/EVAL");
    console.log(JSON.stringify({ provider: "Upstash", tls: true, ping: "PONG", eval: true, ttlVerified: true }));
}
verify().catch(error => {
    console.error(error.code || error.message || error.name);
    process.exitCode = 1;
}).finally(() => { if (redis.isOpen) redis.destroy(); });
'@
    $probe | node -
    if ($LASTEXITCODE) { throw 'No se verificó PING/TLS contra Upstash.' }
} finally {
    $env:REDIS_URL=$previous
    Pop-Location
}
