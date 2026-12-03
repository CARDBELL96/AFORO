param(
    [switch]$DryRun,
    [switch]$RotatePasswords,
    [string]$NeonCli = 'neonctl'
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'AforoSecretStore.ps1')
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)

$accounts = @(
    @{ role = 'BUYER';     email = 'comprador.academico@aforo-academico.example';   name = 'Comprador Académico AFORO' },
    @{ role = 'ORGANIZER'; email = 'organizador.academico@aforo-academico.example'; name = 'Organizador Académico AFORO' },
    @{ role = 'OPERATOR';  email = 'operador.academico@aforo-academico.example';    name = 'Operador de Acceso Académico AFORO' }
)

function New-AforoPassword([int]$Length = 24) {
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_.!'
    $bytes = [byte[]]::new($Length)
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $chars = foreach ($b in $bytes) { $alphabet[$b % $alphabet.Length] }
    # Garantiza clases: mayúscula, minúscula, dígito y símbolo.
    return (-join $chars).Substring(0, $Length - 4) + 'Aa7!'
}

if ($DryRun) {
    Push-Location (Join-Path $root 'backend')
    try { & npx.cmd tsx scripts/provision-academic.ts --dry-run } finally { Pop-Location }
    return
}

# Contraseñas: se reutilizan del almacén DPAPI; solo se generan si faltan o se pide rotarlas.
$payload = @()
foreach ($account in $accounts) {
    $key = 'AFORO_ACADEMIC_' + $account.role + '_PASSWORD'
    $password = Get-AforoCloudSecret -Key $key
    if ($RotatePasswords -or !$password -or $password.Length -lt 16) {
        $password = New-AforoPassword
        Save-AforoCloudSecret -Key $key -PlainValue $password
    }
    Save-AforoCloudSecret -Key ('AFORO_ACADEMIC_' + $account.role + '_EMAIL') -PlainValue $account.email
    $payload += @{ role = $account.role; email = $account.email; name = $account.name; password = $password }
}

# Conexión directa a Neon production con TLS verificado (misma lógica que Invoke-AforoNeon.ps1).
if ($NeonCli -eq 'neonctl' -and -not (Get-Command $NeonCli -ErrorAction SilentlyContinue)) {
    $candidate = Join-Path $env:TEMP 'aforo-cloud-cli\node_modules\.bin\neonctl.cmd'
    if (Test-Path -LiteralPath $candidate) { $NeonCli = $candidate }
}
$oldEap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
try { $uri = & $NeonCli connection-string production --project-id hidden-sea-54510961 2>$null; $exit = $LASTEXITCODE }
finally { $ErrorActionPreference = $oldEap }
if ($exit -or @($uri).Count -ne 1) { throw 'No se obtuvo la conexión de producción de Neon.' }
$db = [uri]([string]$uri).Trim()
if ($db.Host -notmatch '\.neon\.tech$' -or $db.Host -match '-pooler') { throw 'Se requiere el endpoint directo de Neon.' }
$builder = [UriBuilder]$db
$query = @($builder.Query.TrimStart('?').Split('&') | Where-Object { $_ -and $_ -notmatch '^sslmode=' })
$builder.Query = ($query + 'sslmode=verify-full') -join '&'

$previousDb = $env:DATABASE_URL
$previousAccounts = $env:AFORO_ACADEMIC_ACCOUNTS
Push-Location (Join-Path $root 'backend')
try {
    $env:DATABASE_URL = $builder.Uri.AbsoluteUri
    $env:AFORO_ACADEMIC_ACCOUNTS = ($payload | ConvertTo-Json -Compress -Depth 4)
    & npx.cmd tsx scripts/provision-academic.ts
    if ($LASTEXITCODE) { throw 'Falló el aprovisionamiento académico.' }
} finally {
    $env:DATABASE_URL = $previousDb
    $env:AFORO_ACADEMIC_ACCOUNTS = $previousAccounts
    Pop-Location
}
