param([Parameter(Mandatory)][string]$TestedImageId,[string]$Tag='v1.0.0',[switch]$Publish)
$ErrorActionPreference='Stop'
$image="ghcr.io/cardbell96/aforo-api-core:$Tag"
$actual=(& docker.exe image inspect $image --format '{{.Id}}').Trim()
if ($LASTEXITCODE -or $actual -cne $TestedImageId) { throw 'La etiqueta local no corresponde a la imagen probada.' }
if (!$Publish) { Write-Output $actual; return }
. (Join-Path $PSScriptRoot 'AforoSecretStore.ps1')
$folder=Get-AforoSecretStorePath
$pat=Get-AforoCloudSecret -Key 'GHCR_WRITE_TOKEN'
if (!$pat) { throw 'Falta GHCR_WRITE_TOKEN en el almacén local protegido.' }
$accept='application/vnd.oci.image.index.v1+json,application/vnd.docker.distribution.manifest.list.v2+json,application/vnd.oci.image.manifest.v1+json,application/vnd.docker.distribution.manifest.v2+json'
$basic=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("cardbell96:$pat"))
$tokenUri='https://ghcr.io/token?service=ghcr.io&scope=repository%3Acardbell96%2Faforo-api-core%3Apull'
$manifest="https://ghcr.io/v2/cardbell96/aforo-api-core/manifests/$Tag"
function RegistryManifest {
    $readToken=(Invoke-RestMethod $tokenUri -Headers @{Authorization="Basic $basic"} -TimeoutSec 15).token
    $hdrFile = [System.IO.Path]::GetTempFileName()
    $bodyFile = [System.IO.Path]::GetTempFileName()
    try {
        $code = & curl.exe --silent --show-error --max-time 15 -D $hdrFile -o $bodyFile -w '%{http_code}' -H "Authorization: Bearer $readToken" -H "Accept: $accept" $manifest
        $headersText = [System.IO.File]::ReadAllText($hdrFile)
        $bodyText = [System.IO.File]::ReadAllText($bodyFile)
        $digestVal = $null
        if ($headersText -match '(?im)^Docker-Content-Digest:\s*(sha256:[a-f0-9]{64})') { $digestVal = $Matches[1].Trim() }
        return [pscustomobject]@{
            StatusCode = [int]$code
            Content = $bodyText
            Headers = @{ 'Docker-Content-Digest' = @($digestVal) }
        }
    } finally {
        if ([System.IO.File]::Exists($hdrFile)) { [System.IO.File]::Delete($hdrFile) }
        if ([System.IO.File]::Exists($bodyFile)) { [System.IO.File]::Delete($bodyFile) }
    }
}
$existing=RegistryManifest
if ($existing.StatusCode -ne 404 -or $existing.Content -notmatch 'MANIFEST_UNKNOWN|NAME_UNKNOWN') {
    throw 'La etiqueta ya existe o el registro no permitió comprobarla.'
}
$old=$env:DOCKER_CONFIG
$path=Join-Path $folder ('docker-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $path | Out-Null
try {
    $env:DOCKER_CONFIG=$path
    $pat | docker.exe login ghcr.io --username cardbell96 --password-stdin
    if ($LASTEXITCODE) { throw 'Falló la autenticación GHCR.' }
    docker.exe push $image
    if ($LASTEXITCODE) { throw 'Falló la publicación GHCR.' }
    $published=RegistryManifest
    $digest=@($published.Headers['Docker-Content-Digest'])[0]
    if ($published.StatusCode -ne 200 -or $digest -notmatch '^sha256:[a-f0-9]{64}$') { throw 'No se pudo verificar el digest publicado.' }
    Write-Output "ghcr.io/cardbell96/aforo-api-core@$digest"
} finally {
    if (Test-Path -LiteralPath (Join-Path $path 'config.json')) {
        Remove-Item -LiteralPath (Join-Path $path 'config.json')
    }
    $env:DOCKER_CONFIG=$old
    Remove-Item -LiteralPath $path
}
