$ErrorActionPreference='Stop'
$compose='backend/load/compose.026.yaml'
$p='specs/026-performance-and-concurrency/evidence'
$eventId="load-026-expiry-$([guid]::NewGuid().ToString())"
@"
BEGIN;
INSERT INTO catalog_events(id,slug,title) VALUES ('$eventId','$eventId','Laboratorio 026 · vencimiento');
INSERT INTO catalog_sectors VALUES ('$eventId','general','General',100);
INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ('$eventId','general',1);
COMMIT;
"@ | docker compose -f $compose exec -T postgres psql -X -v ON_ERROR_STOP=1 -U aforo_lab -d aforo_national_test *> "$p/expiry-fixture.log"
if ($LASTEXITCODE -ne 0) {exit $LASTEXITCODE}
docker compose -f $compose run --rm -e "LAB_EXPIRY_EVENT=$eventId" k6 run --no-color --summary-export /evidence/expiry.json /lab/expiry.js *> "$p/expiry.log"
exit $LASTEXITCODE
