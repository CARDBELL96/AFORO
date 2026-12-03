param(
    [Parameter(Mandatory)][string]$StagedRoot,
    [Parameter(Mandatory)][string]$Scope,
    [ValidateSet('web','studio','access')][string[]]$Clients = @('web','studio','access'),
    [string]$VercelCli = 'vercel',
    [switch]$Publish
)
$ErrorActionPreference = 'Stop'
if ($VercelCli -eq 'vercel' -and -not (Get-Command $VercelCli -ErrorAction SilentlyContinue)) {
    $candidates = [System.Collections.Generic.List[string]]::new()
    $candidates.Add((Join-Path $env:TEMP 'aforo-cloud-cli\node_modules\.bin\vercel.cmd'))
    $candidates.Add((Join-Path $env:APPDATA 'npm\vercel.cmd'))
    $candidates.Add((Join-Path $env:LOCALAPPDATA 'pnpm\vercel.cmd'))
    $npxRoot = Join-Path $env:LOCALAPPDATA 'npm-cache\_npx'
    if (Test-Path -LiteralPath $npxRoot) {
        foreach ($d in [System.IO.Directory]::GetDirectories($npxRoot)) {
            $vc = Join-Path $d 'node_modules\.bin\vercel.cmd'
            if (Test-Path -LiteralPath $vc) { $candidates.Add($vc) }
        }
    }
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate) { $VercelCli = $candidate; break }
    }
}
$projects = [ordered]@{ web='aforo-web'; studio='aforo-studio'; access='aforo-access' }
function VercelCommand {
    & $VercelCli @args
    if ($LASTEXITCODE) { throw 'Falló una operación de Vercel.' }
}
if (!$Publish) {
    VercelCommand project ls --scope $Scope
    return
}
foreach ($client in $Clients) {
    $dir = Join-Path $StagedRoot $client
    $file = Join-Path $dir '.vercel/output/config.json'
    $config = Get-Content -LiteralPath $file -Raw | ConvertFrom-Json
    if ($config.version -ne 3 -or !(Test-Path (Join-Path $dir '.vercel/output/static/index.html'))) {
        throw ('Faltan los artefactos validados de ' + $client)
    }
}
foreach ($client in $Clients) {
    $dir = Join-Path $StagedRoot $client
    $project = $projects[$client]
    $linkPath = Join-Path $dir '.vercel/project.json'
    if (Test-Path -LiteralPath $linkPath) {
        $projectLink = Get-Content -Raw -LiteralPath $linkPath | ConvertFrom-Json
        if ($projectLink.projectName -cne $project) { throw 'El enlace local apunta a un proyecto diferente.' }
    } else {
        VercelCommand link --yes --project $project --scope $Scope --cwd $dir
    }
    VercelCommand deploy --prebuilt --prod --scope $Scope --cwd $dir
}
