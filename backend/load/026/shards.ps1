param([ValidateSet('api-a','api-b','proxy-c')][string]$Target='proxy-c')
$ErrorActionPreference='Stop'
$compose='backend/load/compose.026.yaml'
$p='specs/026-performance-and-concurrency/evidence'
$start=[DateTimeOffset]::UtcNow.AddSeconds(50).ToUnixTimeMilliseconds()
$workers=foreach($part in @(@{id='0';segment='0:1/2'},@{id='1';segment='1/2:1'})){
    Start-Job -ArgumentList (Get-Location).Path,$compose,$p,$part.id,$part.segment,$Target,$start -ScriptBlock {
        param($root,$compose,$p,$id,$segment,$target,$start)
        Set-Location -LiteralPath $root
        docker compose -f $compose run --rm -e "TARGET=$target" -e VUS=5000 -e DURATION=5m30s -e MODE=closed -e PACE_SEC=20 -e START_SPREAD_SEC=30 -e "START_AT_MS=$start" -e "RUN_ID=shard-$start-$id" k6 run --no-color --execution-segment "$segment" --execution-segment-sequence 0,1/2,1 /lab/traffic.js *> "$p/shard-$start-$id.log"
        [pscustomobject]@{segment=$segment;exitCode=$LASTEXITCODE}
    }
}
try {
    $workers | Wait-Job | Out-Null
    $results=$workers | Receive-Job
    $results | ConvertTo-Json | Set-Content "$p/shards-$start.json"
    if($results | Where-Object exitCode -ne 0){exit 1}
} finally {$workers | Remove-Job -Force}
