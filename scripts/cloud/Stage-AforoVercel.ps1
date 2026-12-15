param(
    [Parameter(Mandatory)][string]$ApiOrigin,
    [Parameter(Mandatory)][string]$OutputRoot,
    [string]$SiteOrigin = '',
    [ValidateSet('web','studio','access')][string[]]$Clients = @('web','studio','access'),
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
$allClients = @(
    @{ Name = 'web'; Dist = 'apps/web/dist'; Command = @('--prefix', 'apps/web', 'run', 'build') },
    @{ Name = 'studio'; Dist = 'apps/studio/dist'; Command = @('--prefix', 'apps/studio', 'run', 'build') },
    @{ Name = 'access'; Dist = 'apps/access/dist'; Command = @('run', 'build:access') }
)
$selectedClients = @($allClients | Where-Object { $_.Name -in $Clients })
Push-Location -LiteralPath $root
try {
    $env:VITE_AFORO_CORE = '1'
    $env:VITE_AFORO_IDENTITY = '1'
    $env:VITE_AFORO_PUBLISHED_CATALOG = '1'
    $env:VITE_AFORO_STUDIO_CORE = '1'
    $env:VITE_AFORO_INDEXABLE = '0'
    $env:VITE_AFORO_API_ORIGIN = ''
    $env:VITE_AFORO_SITE_ORIGIN = $SiteOrigin
    $env:VITE_AFORO_UNVERIFIED_BUYER_MODE = if ($AllowUnverifiedBuyers) { '1' } else { '0' }
    foreach ($client in $selectedClients) {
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

        if ($client.Name -eq 'web') {
            $ogStage = Join-Path $output 'og-generated'
            & node scripts/brand/generate-event-og-images.mjs $ApiOrigin $ogStage
            if ($LASTEXITCODE) { throw 'Falló la generación de imágenes sociales OG 1200x630.' }
            $ogStaticTarget = Join-Path $static 'og/eventos'
            New-Item -ItemType Directory -Path $ogStaticTarget -Force | Out-Null
            Copy-Item -Path (Join-Path $ogStage 'og/eventos/*') -Destination $ogStaticTarget -Force

            $funcDir = Join-Path $destination 'functions/eventos.func'
            New-Item -ItemType Directory -Path $funcDir -Force | Out-Null
            Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'vercel-event-og.mjs') -Destination (Join-Path $funcDir 'index.mjs')
            Copy-Item -LiteralPath (Join-Path $static 'index.html') -Destination (Join-Path $funcDir 'template.html')
            Copy-Item -LiteralPath (Join-Path $static '404.html') -Destination (Join-Path $funcDir '404.html')
            Copy-Item -LiteralPath (Join-Path $ogStage 'og-manifest.json') -Destination (Join-Path $funcDir 'og-manifest.json')
            $editorialPath = Join-Path $root 'backend/dist/editorial-media.json'
            if (Test-Path -LiteralPath $editorialPath) {
                Copy-Item -LiteralPath $editorialPath -Destination (Join-Path $funcDir 'editorial-media.json')
            }
            $pkgJson = '{"type":"module"}'
            $vcConfig = '{"runtime":"nodejs22.x","handler":"index.mjs","launcherType":"Nodejs","shouldAddHelpers":false}'
            $rtSite = if ($SiteOrigin) { $SiteOrigin } else { 'https://aforo.tech' }
            $rtConfig = (@{ apiOrigin = $ApiOrigin; siteOrigin = $rtSite } | ConvertTo-Json -Compress)
            [System.IO.File]::WriteAllText((Join-Path $funcDir 'package.json'), $pkgJson, [System.Text.UTF8Encoding]::new($false))
            [System.IO.File]::WriteAllText((Join-Path $funcDir '.vc-config.json'), $vcConfig, [System.Text.UTF8Encoding]::new($false))
            [System.IO.File]::WriteAllText((Join-Path $funcDir 'config.json'), $rtConfig, [System.Text.UTF8Encoding]::new($false))
        }

        $cfgJson = @{ version = 3; routes = $plan.routes } | ConvertTo-Json -Depth 12
        [System.IO.File]::WriteAllText((Join-Path $destination 'config.json'), $cfgJson, [System.Text.UTF8Encoding]::new($false))
    }
    Write-Output $output
} finally {
    Pop-Location
}
