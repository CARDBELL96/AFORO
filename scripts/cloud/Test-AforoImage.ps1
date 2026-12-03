param([string]$Image = 'ghcr.io/cardbell96/aforo-api-core:v1.0.0', [string]$PostgresImage = 'postgres:16', [string]$RedisImage = 'redis:7.4')
$ErrorActionPreference = 'Stop'
function Docker {
    & docker.exe @args
    if ($LASTEXITCODE) { throw 'Falló una operación Docker.' }
}
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$suffix = [Guid]::NewGuid().ToString('N').Substring(0,12)
$network = 'aforo-test-' + $suffix
$db = 'aforo-pg-' + $suffix
$cache = 'aforo-redis-' + $suffix
$core = 'aforo-core-' + $suffix
$password = [Guid]::NewGuid().ToString('N')
$connection = "postgresql://postgres:$password@${db}:5432/aforo_test"
Docker info --format '{{.OSType}}'
Docker build --platform linux/amd64 --tag $Image $root
Docker network create $network | Out-Null
try {
    Docker run --detach --name $db --network $network --env "POSTGRES_PASSWORD=$password" --env POSTGRES_DB=aforo_test $PostgresImage | Out-Null
    Docker run --detach --name $cache --network $network $RedisImage | Out-Null
    $ready = $false
    for ($i = 0; $i -lt 40; $i++) {
        & docker.exe exec $db pg_isready -U postgres -d aforo_test | Out-Null
        if ($LASTEXITCODE -eq 0) { $ready = $true; break }
        Start-Sleep -Seconds 1
    }
    if (!$ready) { throw 'PostgreSQL de laboratorio no está listo.' }
    Docker run --rm --network $network --env "DATABASE_URL=$connection" $Image node dist/db/deploy.js migrate
    Docker run --rm --network $network --env "DATABASE_URL=$connection" $Image node dist/db/deploy.js migrate
    Docker run --detach --name $core --network $network --publish '127.0.0.1::4310' --env "DATABASE_URL=$connection" `
        --env "REDIS_URL=redis://${cache}:6379" --env "AFORO_JWT_SECRET=$([guid]::NewGuid().ToString('N'))" `
        --env AFORO_CORS_ORIGINS=https://web.example.test $Image | Out-Null
    $address = (Docker port $core 4310/tcp | Select-Object -First 1).Trim()
    $base = 'http://' + $address
    $health = $null
    for ($i = 0; $i -lt 25; $i++) {
        try { $health = Invoke-RestMethod "$base/health" -TimeoutSec 2; break } catch { Start-Sleep -Seconds 1 }
    }
    if ($health.service -ne 'aforo-api-core') { throw 'La imagen no respondió correctamente en /health.' }
    $spec = Invoke-RestMethod "$base/openapi.json" -TimeoutSec 5
    if (!$spec.paths.'/api/v1/reservations/quote') { throw 'Falta el contrato de continuidad de compra.' }
    $before = Invoke-RestMethod "$base/metrics/cache"
    Invoke-RestMethod "$base/api/v1/catalog/events" | Out-Null
    Invoke-RestMethod "$base/api/v1/catalog/events" | Out-Null
    $after = Invoke-RestMethod "$base/metrics/cache"
    if (!$after.enabled -or $after.hits -le $before.hits) { throw 'La caché del laboratorio no registró aciertos.' }
    Docker image inspect $Image --format '{{.Id}} {{.Os}}/{{.Architecture}}'
    Write-Output 'Health, OpenAPI, dos corridas de migraciones y Redis verificados dentro de Docker.'
} finally {
    foreach ($container in @($core,$cache,$db)) { & docker.exe rm -fv $container 2>$null | Out-Null }
    & docker.exe network rm $network 2>$null | Out-Null
}
