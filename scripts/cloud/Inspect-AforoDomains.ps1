$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'AforoSecretStore.ps1')

$cfToken = Get-AforoCloudSecret -Key 'CLOUDFLARE_API_TOKEN'
if (-not $cfToken) { throw 'CLOUDFLARE_API_TOKEN no encontrado en el almacén DPAPI.' }

$cfHeaders = @{
    'Authorization' = "Bearer $cfToken"
    'Content-Type'  = 'application/json'
}

Write-Host '=== 1. CLOUDFLARE TOKEN VERIFY ==='
$verify = Invoke-RestMethod -Uri 'https://api.cloudflare.com/client/v4/user/tokens/verify' -Headers $cfHeaders -Method Get -TimeoutSec 20
[pscustomobject]@{
    success = $verify.success
    status  = $verify.result.status
    id      = $verify.result.id
    notBefore = $verify.result.not_before
    expiresOn = $verify.result.expires_on
} | ConvertTo-Json -Compress

Write-Host '=== 2. CLOUDFLARE ZONE aforo.tech ==='
$zones = Invoke-RestMethod -Uri 'https://api.cloudflare.com/client/v4/zones?name=aforo.tech' -Headers $cfHeaders -Method Get -TimeoutSec 20
$zone = $zones.result | Select-Object -First 1
if (-not $zone) { throw 'Zona aforo.tech no encontrada o sin permiso de lectura para este token.' }

[pscustomobject]@{
    zoneId      = $zone.id
    name        = $zone.name
    status      = $zone.status
    plan        = $zone.plan.name
    nameServers = $zone.name_servers
    permissions = $zone.permissions
} | ConvertTo-Json -Depth 4 -Compress

Write-Host '=== 3. CLOUDFLARE DNS BACKUP (READ-ONLY) ==='
$dns = Invoke-RestMethod -Uri "https://api.cloudflare.com/client/v4/zones/$($zone.id)/dns_records?per_page=100" -Headers $cfHeaders -Method Get -TimeoutSec 20
$backupDir = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) ('AforoBackups\dns-aforo-tech-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
[System.IO.Directory]::CreateDirectory($backupDir) | Out-Null
$backupFile = Join-Path $backupDir 'cloudflare-dns-backup.json'
$dns.result | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $backupFile -Encoding UTF8

[pscustomobject]@{
    backupPath  = $backupFile
    recordCount = $dns.result.Count
    records     = @($dns.result | ForEach-Object {
        [pscustomobject]@{
            type    = $_.type
            name    = $_.name
            content = $_.content
            proxied = $_.proxied
            ttl     = $_.ttl
        }
    })
} | ConvertTo-Json -Depth 4 -Compress

Write-Host '=== 4. RESEND DOMAINS (READ-ONLY) ==='
$resendKey = Get-AforoCloudSecret -Key 'RESEND_API_KEY'
if ($resendKey) {
    try {
        $rDomains = Invoke-RestMethod -Uri 'https://api.resend.com/domains' -Headers @{ 'Authorization' = "Bearer $resendKey" } -Method Get -TimeoutSec 20
        [pscustomobject]@{
            resendDomainsCount = $rDomains.data.Count
            domains = @($rDomains.data | ForEach-Object {
                [pscustomobject]@{ name = $_.name; status = $_.status; region = $_.region }
            })
        } | ConvertTo-Json -Depth 4 -Compress
    } catch {
        Write-Host "RESEND_READ_ERROR: $($_.Exception.Message)"
    }
} else {
    Write-Host 'RESEND_API_KEY_NOT_FOUND'
}

Write-Host '=== 5. AZURE CONTAINER APPS CUSTOM DOMAIN VERIFICATION (READ-ONLY) ==='
$azCmd = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'AforoCloudTools') -Filter 'az.cmd' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
if (-not $azCmd) { $azCmd = 'az' }
try {
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    $azJson = & $azCmd containerapp show -g rg-aforo -n aforo-api-core --only-show-errors --query "{fqdn:properties.configuration.ingress.fqdn, customDomainVerificationId:properties.customDomainVerificationId, customDomains:properties.configuration.ingress.customDomains}" -o json 2>$null
    $ErrorActionPreference = $prevPref
    Write-Host ($azJson -join "`n")
} catch {
    Write-Host "AZURE_READ_ERROR: $($_.Exception.Message)"
}
