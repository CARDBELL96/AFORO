param([switch]$ThroughScaled)
$ErrorActionPreference='Stop'
$p='specs/026-performance-and-concurrency/evidence'
$c='backend/load/compose.026.yaml'
$schedule=if($ThroughScaled){'schedule-c-500.json'}else{'schedule-a-smoke.json'}
$finalScenario=if($ThroughScaled){'c-5000-paced'}else{'b-recovery'}
$sampleFile=if($ThroughScaled){'postgres-scaled-samples.jsonl'}else{'postgres-samples.jsonl'}
$interval=if($ThroughScaled){15}else{45}
$sql=@"
SELECT json_build_object(
 'time', clock_timestamp(),
 'connections', (SELECT count(*) FROM pg_stat_activity WHERE datname=current_database()),
 'lock_waits', (SELECT count(*) FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'),
 'oldest_transaction_ms',(SELECT greatest(0,coalesce(max(extract(epoch from clock_timestamp()-xact_start)*1000),0)) FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid()),
 'deadlocks',deadlocks,'commit',xact_commit,'rollback',xact_rollback)
FROM pg_stat_database WHERE datname=current_database()
"@
do {
 $sample=$sql | docker compose -f $c exec -T postgres psql -X -qAt -U aforo_lab -d aforo_national_test
 if($LASTEXITCODE -eq 0 -and $sample){ $sample | Add-Content "$p/$sampleFile" }
 $watch=Get-Content "$p/$schedule" -Raw -ErrorAction SilentlyContinue | ConvertFrom-Json -ErrorAction SilentlyContinue
 $last=$watch | Where-Object id -eq $finalScenario
 if(!$last){Start-Sleep -Seconds $interval}
} until ($last)
