param(
    [Parameter(Mandatory)][string]$ApiOrigin,
    [Parameter(Mandatory)][string]$OutputRoot,
    [switch]$AllowUnverifiedBuyers
)
$ErrorActionPreference = 'Stop'
$origin = [uri]$ApiOrigin
if (!$origin.IsAbsoluteUri -or $origin.Scheme -ne 'https' -or $origin.GetLeftPart('Authority') -cne $ApiOrigin) {
    throw 'Usa el origen HTTPS exacto de API Core, sin barra final.'
}
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$output = [IO.Path]::GetFullPath($OutputRoot)
if (Test-Path -LiteralPath $output) { throw 'Elige una ruta nueva para los artefactos.' }
New-Item -ItemType Directory -Path $output | Out-Null
$clients = @(
    @{ Name = 'web'; Dist = 'frontend/dist'; Command = @('--prefix', 'frontend', 'run', 'build') },
    @{ Name = 'studio'; Dist = 'studio/dist'; Command = @('--prefix', 'studio', 'run', 'build') },
    @{ Name = 'access'; Dist = 'access/dist'; Command = @('run', 'build:access') }
)
Push-Location -LiteralPath $root
try {
    $env:VITE_AFORO_CORE = '1'
    $env:VITE_AFORO_IDENTITY = '1'
    $env:VITE_AFORO_PUBLISHED_CATALOG = '1'
    $env:VITE_AFORO_STUDIO_CORE = '1'
    $env:VITE_AFORO_INDEXABLE = '0'
    $env:VITE_AFORO_API_ORIGIN = ''
    $env:VITE_AFORO_UNVERIFIED_BUYER_MODE = if ($AllowUnverifiedBuyers) { '1' } else { '0' }
    foreach ($client in $clients) {
        $buildArgs = $client.Command
        & npm.cmd @buildArgs
        if ($LASTEXITCODE) { throw ('Falló la compilación de ' + $client.Name) }
        $plan = & node scripts/vercel-config.mjs $client.Name $ApiOrigin | ConvertFrom-Json
        if ($LASTEXITCODE -or !$plan.routes) { throw 'Falló la generación de rutas.' }
        $destination = Join-Path $output ($client.Name + '/.vercel/output')
        $static = Join-Path $destination 'static'
        New-Item -ItemType Directory -Path $static -Force | Out-Null
        Get-ChildItem -LiteralPath (Join-Path $root $client.Dist) -Force |
            Copy-Item -Destination $static -Recurse
        if (!(Test-Path -LiteralPath (Join-Path $static 'index.html'))) { throw 'Falta index.html.' }
        $cfgJson = @{ version = 3; routes = $plan.routes } | ConvertTo-Json -Depth 12
        [System.IO.File]::WriteAllText((Join-Path $destination 'config.json'), $cfgJson, [System.Text.UTF8Encoding]::new($false))
    }
    Write-Output $output
} finally {
    Pop-Location
}

