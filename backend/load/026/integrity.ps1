param([switch]$QueueAfterMatrix)
$ErrorActionPreference='Stop'
$compose='backend/load/compose.026.yaml'
$p='specs/026-performance-and-concurrency/evidence'
if($QueueAfterMatrix){
    do {
        Start-Sleep -Seconds 15
        $matrix=Get-Content "$p/schedule-a-smoke.json" -Raw -ErrorAction SilentlyContinue | ConvertFrom-Json -ErrorAction SilentlyContinue
    } until ($matrix | Where-Object id -eq 'b-recovery')
}
node backend/load/026/integrity-fixtures.cjs
if($LASTEXITCODE -ne 0){throw 'Falló la preparación de datos de integridad.'}
$results=@()
foreach($case in 'hundred','last','pay','sameqr','different'){
    docker compose -f $compose run --rm -e "CASE=$case" k6 run --no-color /lab/integrity.js *> "$p/integrity-$case.log"
    $results+=@{scenario=$case;exitCode=$LASTEXITCODE;end=(Get-Date).ToString('o')}
    $results | ConvertTo-Json | Set-Content "$p/integrity-runs.json"
}
Get-Content -Raw backend/load/026/invariants.sql | docker compose -f $compose exec -T postgres psql -X -v ON_ERROR_STOP=1 -U aforo_lab -d aforo_national_test | Set-Content "$p/invariants.txt"
docker compose -f $compose exec -T redis redis-cli INFO stats | Select-String 'keyspace_hits|keyspace_misses|instantaneous_ops' | Set-Content "$p/redis-stats.txt"
docker compose -f $compose cp api-a:/tmp/aforo-026-process.jsonl "$p/api-a-process.jsonl"
docker compose -f $compose cp api-b:/tmp/aforo-026-process.jsonl "$p/api-b-process.jsonl"
node backend/load/026/report.cjs
if($results | Where-Object exitCode -ne 0){exit 1}
