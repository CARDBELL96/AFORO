$ErrorActionPreference='Stop'
$c='backend/load/compose.026.yaml'
$p='specs/026-performance-and-concurrency/evidence'
$raw=(Resolve-Path -LiteralPath 'test-results/026-fixtures').Path
docker compose -f $c run --rm -v "${raw}:/raw" -e TARGET=api-b -e VUS=300 -e DURATION=30s -e MODE=arrival -e RUN_ID=b-endpoints k6 run --no-color --out csv=/raw/endpoints-raw.csv /lab/traffic.js *> "$p/b-endpoints.log"
$result=$LASTEXITCODE
node backend/load/026/endpoint-report.cjs
docker compose -f $c cp api-a:/tmp/aforo-026-process.jsonl "$p/api-a-process.jsonl"
docker compose -f $c cp api-b:/tmp/aforo-026-process.jsonl "$p/api-b-process.jsonl"
docker compose -f $c cp api-c1:/tmp/aforo-026-process.jsonl "$p/api-c1-process.jsonl"
docker compose -f $c cp api-c2:/tmp/aforo-026-process.jsonl "$p/api-c2-process.jsonl"
node backend/load/026/resources.cjs
node backend/load/026/report.cjs
exit $result
