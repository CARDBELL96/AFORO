param([switch]$QueueAfterIntegrity)
$ErrorActionPreference='Stop'
$compose='backend/load/compose.026.yaml'
$p='specs/026-performance-and-concurrency/evidence'
if($QueueAfterIntegrity){
    do {
        Start-Sleep -Seconds 15
        $matrix=Get-Content "$p/integrity-runs.json" -Raw -ErrorAction SilentlyContinue | ConvertFrom-Json -ErrorAction SilentlyContinue
    } until ($matrix | Where-Object scenario -eq 'different')
    Start-Sleep -Seconds 10
}
docker compose -f $compose --profile scaled up -d api-c1 api-c2 proxy-c
if($LASTEXITCODE -eq 0){
    Start-Sleep -Seconds 8
    node backend/load/026/run.cjs c-500 c-1000 c-2500 c-5000 c-5000-paced *> "$p/scaled-run.log"
}
node backend/load/026/recovery.cjs *> "$p/recovery.log"
docker compose -f $compose exec -T postgres createdb -U aforo_lab aforo_regression_test *> "$p/regression-database.log"
$env:DATABASE_URL='postgresql://aforo_lab:fixture026@127.0.0.1:57626/aforo_regression_test'
$env:REDIS_URL='redis://127.0.0.1:57627'
$env:REDIS_CATALOG_NAMESPACE='aforo-regression-026'
$env:AFORO_REQUIRE_INTEGRATION='1'
$results=[ordered]@{}
npm --prefix backend test *> "$p/api-regression.log"
$results.api=$LASTEXITCODE
$env:VITE_AFORO_CORE='1'
$env:VITE_AFORO_API_ORIGIN=''
$env:VITE_AFORO_PUBLISHED_CATALOG='1'
$env:VITE_AFORO_UNVERIFIED_BUYER_MODE='1'
npm run check *> "$p/web-regression.log"
$results.web=$LASTEXITCODE
npm --prefix studio run test *> "$p/studio-test.log"
$results.studioTest=$LASTEXITCODE
npm --prefix studio run build *> "$p/studio-build.log"
$results.studioBuild=$LASTEXITCODE
npm run check:access *> "$p/access-regression.log"
$results.access=$LASTEXITCODE
$results | ConvertTo-Json | Set-Content "$p/regression.json"
docker compose -f $compose --profile clients up -d web studio access *> "$p/clients-compose.log"
docker compose -f $compose exec -T api-a node -e "Promise.all(['web','studio','access'].map(async n=>{const r=await fetch('http://'+n+':8080');console.log(n,r.status);if(r.status!==200)process.exitCode=1}));" *> "$p/clients-smoke.log"
docker compose -f $compose ps -a --format json *> "$p/compose-state.jsonl"
node backend/load/026/report.cjs
if($results.Values | Where-Object {$_ -ne 0}){exit 1}
