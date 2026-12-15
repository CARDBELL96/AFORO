param([switch]$RemoveContainers)
$ErrorActionPreference='Stop'
$compose='backend/load/compose.026.yaml'
$observability='backend/load/compose.026-observability.yaml'
if($RemoveContainers){
    docker compose -f $compose -f $observability --profile scaled --profile clients --profile observability down
} else {
    docker compose -f $compose -f $observability --profile scaled --profile clients --profile observability stop
}
exit $LASTEXITCODE
