param(
  [Parameter(Mandatory=$true)][string]$RedisServer,
  [Parameter(Mandatory=$true)][string]$RedisCli,
  [Parameter(Mandatory=$true)][string]$OutputDirectory
)
$ErrorActionPreference = 'Stop'
$base = "http://127.0.0.1:$env:AFORO_PORT"
$key = "aforo:catalog:v1:${env:REDIS_CATALOG_NAMESPACE}:events"
function Metrics { Invoke-RestMethod "$base/metrics/cache" }
function CatalogCount { (Invoke-RestMethod "$base/api/v1/catalog/events").Count }

if ($env:REDIS_URL -ne 'redis://127.0.0.1:56379' -or !$env:REDIS_CATALOG_NAMESPACE -or !$env:AFORO_PORT) {
  throw 'La prueba requiere la instancia temporal de Redis en localhost:56379, namespace y puerto de API.'
}
if ((CatalogCount) -ne 20) { throw 'Catálogo de laboratorio incompleto.' }
npm --prefix backend run setup
if ($LASTEXITCODE) { throw 'Falló el seed.' }
$marker = (& $RedisCli -h 127.0.0.1 -p 56379 GET $key | Out-String).Trim()
if ($marker -notlike 'invalidated:*') { throw 'El seed no invalidó la proyección.' }
$null = CatalogCount
$before = Metrics
& $RedisCli -h 127.0.0.1 -p 56379 SHUTDOWN NOSAVE
try {
  Start-Sleep -Milliseconds 400
  $fallback = CatalogCount
  $during = Metrics
  if ($fallback -ne 20 -or $during.readFailures -le $before.readFailures) { throw 'No se observó el fallback.' }
  $env:AFORO_SMOKE_OUTPUT = Join-Path $OutputDirectory 'rest-redis-down.json'
  node backend/scripts/smoke.cjs
  if ($LASTEXITCODE) { throw 'Falló el flujo REST con Redis detenido.' }
} finally {
  $directory = Split-Path -Parent $RedisServer
  Start-Process -FilePath $RedisServer -ArgumentList '--bind 127.0.0.1 --port 56379 --save "" --appendonly no' -WorkingDirectory $directory -WindowStyle Hidden
}
$recovered = $false
for ($i=0;$i -lt 15;$i++) {
  Start-Sleep -Milliseconds 400
  $null = CatalogCount
  $null = CatalogCount
  $after = Metrics
  if ($after.hits -gt $during.hits) { $recovered = $true; break }
}
[ordered]@{before=$before;during=$during;after=$after;events=$fallback;seedInvalidation=$true;recovered=$recovered} |
  ConvertTo-Json -Depth 5 | Set-Content (Join-Path $OutputDirectory 'failover.json') -Encoding utf8
if (!$recovered) { throw 'Redis no recuperó aciertos.' }
