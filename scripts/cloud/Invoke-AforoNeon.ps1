param([string]$NeonCli = 'neonctl',[switch]$Apply)
$ErrorActionPreference='Stop'
if ($NeonCli -eq 'neonctl' -and -not (Get-Command $NeonCli -ErrorAction SilentlyContinue)) {
    foreach ($candidate in @(
        (Join-Path $env:TEMP 'aforo-cloud-cli\node_modules\.bin\neonctl.cmd'),
        (Join-Path $env:APPDATA 'npm\neonctl.cmd'),
        (Join-Path $env:LOCALAPPDATA 'pnpm\neonctl.cmd')
    )) {
        if (Test-Path -LiteralPath $candidate) { $NeonCli = $candidate; break }
    }
}
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$oldEap = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
    $uri = & $NeonCli connection-string production --project-id hidden-sea-54510961 2>$null
    $neonExit = $LASTEXITCODE
} finally {
    $ErrorActionPreference = $oldEap
}
if ($neonExit -or @($uri).Count -ne 1) { throw 'No se obtuvo la conexión de producción de Neon.' }
$db = [uri]$uri
if ($db.Scheme -notin @('postgres','postgresql') -or $db.Host -notmatch '\.neon\.tech$' -or $db.Host -match '-pooler') {
    throw 'La migración requiere el endpoint directo de Neon.'
}
$builder = [UriBuilder]$db
$query = @($builder.Query.TrimStart('?').Split('&') | Where-Object { $_ -and $_ -notmatch '^sslmode=' })
$builder.Query = ($query + 'sslmode=verify-full') -join '&'
$previous = $env:DATABASE_URL
$previousSeed = $env:AFORO_SEED_DEMO
Push-Location -LiteralPath $root
try {
    $env:DATABASE_URL = $builder.Uri.AbsoluteUri
    $env:AFORO_SEED_DEMO = '0'
    $probe = @'
const { Client } = require("./backend/node_modules/pg");
const c = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 8000 });
(async () => {
  await c.connect();
  if (!c.connection.stream.authorized) throw new Error("TLS");
  const r = await c.query("select current_database() as db, current_setting($$server_version$$) as postgres, count(*)::int as tables from pg_catalog.pg_tables where schemaname=$$public$$");
  const ev = await c.query("select count(*)::int as events from catalog_events");
  console.log(JSON.stringify({ tls: true, ...r.rows[0], catalogEvents: ev.rows[0].events }));
})().catch(e => { console.error(e.code || e.name); process.exitCode = 1; }).finally(() => c.end());
'@
    $probe | node -
    if ($LASTEXITCODE) { throw 'Falló el diagnóstico PostgreSQL de solo lectura.' }
    if ($Apply) {
        node backend/dist/db/deploy.js migrate
        if ($LASTEXITCODE) { throw 'La migración falló.' }
    }
} finally {
    $env:DATABASE_URL = $previous
    $env:AFORO_SEED_DEMO = $previousSeed
    Pop-Location
}
