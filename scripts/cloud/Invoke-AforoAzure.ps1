param(
    [ValidateSet('Inventory','Status','Budget','Environment','Deploy','Stop')][string]$Action = 'Inventory',
    [string]$EnvironmentName,
    [ValidatePattern('^[a-z0-9]+$')][string]$Region = 'westus',
    [string]$ImageDigest,
    [string[]]$ClientOrigins,
    [string]$WebOrigin,
    [switch]$Evaluation,
    [switch]$Bootstrap,
    [switch]$AllowProductionUpdate,
    [switch]$AllowUnverifiedBuyers,
    [switch]$EnableMercadoPagoTest,
    [ValidatePattern('^(models/)?gemini-[A-Za-z0-9._-]+$')][string]$GeminiModel,
    [string]$StudioOrigin = 'https://aforo-studio.vercel.app',
    [string]$AzureCli = 'az'
)
$ErrorActionPreference = 'Stop'
if ($Bootstrap -and $GeminiModel) { throw 'Gemini requiere un despliegue con Identity habilitado.' }
. (Join-Path $PSScriptRoot 'AforoSecretStore.ps1')
$group = 'rg-aforo'
$appName = 'aforo-api-core'
$secretDir = Get-AforoSecretStorePath
if ($AzureCli -eq 'az' -and -not (Get-Command $AzureCli -ErrorAction SilentlyContinue)) {
    $azCandidates = [System.Collections.Generic.List[string]]::new()
    $toolsDir = Join-Path $env:LOCALAPPDATA 'AforoCloudTools'
    if (Test-Path -LiteralPath $toolsDir) {
        $foundAz = Get-ChildItem -LiteralPath $toolsDir -Filter 'az.cmd' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
        if ($foundAz) { $azCandidates.Add($foundAz) }
    }
    $azCandidates.Add((Join-Path $env:TEMP 'aforo-cloud-cli\azure\bin\az.cmd'))
    $azCandidates.Add((Join-Path $env:LOCALAPPDATA 'Microsoft SDKs\Azure\CLI2\wbin\az.cmd'))
    $azCandidates.Add('C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd')
    $azCandidates.Add('C:\Program Files (x86)\Microsoft SDKs\Azure\CLI2\wbin\az.cmd')
    $azCandidates.Add((Join-Path $env:LOCALAPPDATA 'Programs\Microsoft SDKs\Azure\CLI2\wbin\az.cmd'))
    foreach ($candidate in $azCandidates) {
        if (Test-Path -LiteralPath $candidate) { $AzureCli = $candidate; break }
    }
}
function Invoke-AzureCommand {
    & $AzureCli @args --only-show-errors
    if ($LASTEXITCODE) { throw 'Falló Azure CLI. Revisa el diagnóstico de la operación.' }
}
function JsonAz { Invoke-AzureCommand @args -o json | ConvertFrom-Json }
function Secret([string]$Name) {
    return Get-AforoCloudSecret -Key $Name -AllowEnvironmentFallback
}
function Invoke-Arm([string]$Method,[string]$Uri,[string]$BodyFile) {
    $target = [uri]$Uri
    if ($target.Scheme -ne 'https' -or $target.Host -ne 'management.azure.com') { throw 'Origen ARM inválido.' }
    $token = Invoke-AzureCommand account get-access-token --resource https://management.azure.com/ --query accessToken -o tsv
    if (!$token) { throw 'Azure CLI no devolvió una sesión ARM.' }
    $header = 'header = "Authorization: Bearer ' + $token + '"'
    $responseFile = [System.IO.Path]::GetTempFileName()
    try {
        $transfer = @('--config','-','--silent','--show-error','--http1.1','--connect-timeout','10','--max-time','30',
            '--request',$Method,'--output',$responseFile,'--write-out','%{http_code}')
        if ($BodyFile) { $transfer += @('--header','Content-Type: application/json','--data-binary',("@"+$BodyFile)) }
        $status = '000'
        for ($attempt=1; $attempt -le 6; $attempt++) {
            $status = $header | & curl.exe @transfer $Uri
            if (!$LASTEXITCODE -and $status -ne '000') { break }
            if ($attempt -lt 6) { Start-Sleep -Seconds 3 }
        }
        if ($LASTEXITCODE -or $status -eq '000') { throw 'Se interrumpió el transporte de Azure ARM.' }
        $content = [System.IO.File]::ReadAllText($responseFile, [System.Text.Encoding]::UTF8)
        $data = if ($content) { $content | ConvertFrom-Json } else { $null }
        if ([int]$status -ge 400) {
            $diagnostic = if ($target.AbsolutePath -match '/managedEnvironments/') { [string]$data.error.message } else { '' }
            throw ("Azure ARM HTTP "+$status+" "+$data.error.code+" "+$diagnostic)
        }
        return $data
    } finally { if ([System.IO.File]::Exists($responseFile)) { [System.IO.File]::Delete($responseFile) } }
}
function PutJson([string]$Uri,$Body) {
    [System.IO.Directory]::CreateDirectory($secretDir) | Out-Null
    $temp = Join-Path $secretDir ([guid]::NewGuid().ToString('N') + '.json')
    try {
        $serialized = $Body | ConvertTo-Json -Depth 25
        [System.IO.File]::WriteAllText($temp, $serialized, [System.Text.UTF8Encoding]::new($false))
        Invoke-Arm PUT $Uri $temp | Out-Null
    } finally {
        if ([System.IO.File]::Exists($temp)) { [System.IO.File]::Delete($temp) }
    }
}

$account = JsonAz account show
if ($account.name -ne 'Azure for Students' -or $account.state -ne 'Enabled') {
    throw 'Selecciona la suscripción habilitada Azure for Students.'
}
$groupExists = (Invoke-AzureCommand group exists --name $group -o tsv) -eq 'true'
$resources = @()
if ($groupExists) {
    $resources = @((Invoke-Arm GET "https://management.azure.com/subscriptions/$($account.id)/resourceGroups/$group/resources?api-version=2021-04-01").value)
    foreach ($item in $resources) { if ($item.location) { $item.location = ($item.location -replace '\s','').ToLowerInvariant() } }
}
if ($Action -eq 'Inventory') {
    [pscustomobject]@{ Subscription = $account.name; GroupExists = $groupExists; Resources = @($resources |
        Select-Object name,type,location) } | ConvertTo-Json -Depth 6
    return
}
if (!$groupExists -and $Action -in @('Deploy','Status','Stop')) { throw 'Prepara rg-aforo y el entorno antes de desplegar.' }
if (!$groupExists) {
    Invoke-AzureCommand group create --name $group --location $region -o none
}
$base = "https://management.azure.com/subscriptions/$($account.id)/resourceGroups/$group"

if ($Action -eq 'Status') {
    $application = Invoke-Arm GET "$base/providers/Microsoft.App/containerApps/${appName}?api-version=2025-01-01"
    $settings = $application.properties.template
    [pscustomobject]@{
        name=$application.name;region=$application.location;stage=$application.tags.'aforo-stage';
        state=$application.properties.provisioningState;running=$application.properties.runningStatus;
        external=$application.properties.configuration.ingress.external;fqdn=$application.properties.configuration.ingress.fqdn;
        latestRevision=$application.properties.latestRevisionName;readyRevision=$application.properties.latestReadyRevisionName;
        minReplicas=$settings.scale.minReplicas;maxReplicas=$settings.scale.maxReplicas;
        cpu=$settings.containers[0].resources.cpu;memory=$settings.containers[0].resources.memory
    } | ConvertTo-Json
    return
}
if ($Action -eq 'Stop') {
    if (!($resources | Where-Object { $_.type -eq 'Microsoft.App/containerApps' -and $_.name -eq $appName })) { throw 'AFORO API Core no existe en rg-aforo.' }
    Invoke-Arm POST "$base/providers/Microsoft.App/containerApps/${appName}/stop?api-version=2026-07-01" | Out-Null
    return
}

if ($Action -eq 'Budget') {
    $budgetId = "$base/providers/Microsoft.Consumption/budgets"
    $version = '2024-08-01'
    $existing = @( (Invoke-Arm GET "${budgetId}?api-version=$version").value )
    if ($existing | Where-Object name -eq 'aforo-mes-usd35') {
        $existing | Where-Object name -eq 'aforo-mes-usd35' | ForEach-Object {
            [pscustomobject]@{ Name = $_.name; Amount = $_.properties.amount; Period = $_.properties.timeGrain }
        }
        return
    }
    $email = Secret 'AZURE_BUDGET_EMAIL'
    if (!$email -and $account.user.type -eq 'user') { $email = $account.user.name }
    if ($email -notmatch '^[^@\s]+@[^@\s]+\.[^@\s]+$') { throw 'Falta el correo de alertas.' }
    $date = (Get-Date).ToUniversalTime()
    $start = [datetime]::new($date.Year,$date.Month,1)
    $alerts = @{}
    foreach ($percent in @(50,80,100)) {
        $alerts["actual-$percent"] = @{enabled=$true;operator='GreaterThanOrEqualTo';threshold=$percent;
            thresholdType='Actual';contactEmails=@($email);contactRoles=@();contactGroups=@()}
    }
    PutJson "$budgetId/aforo-mes-usd35?api-version=$version" @{properties=@{category='Cost';amount=35;timeGrain='Monthly';
        timePeriod=@{startDate=$start.ToString('yyyy-MM-ddT00:00:00Z');endDate=$start.AddMonths(2).ToString('yyyy-MM-ddT00:00:00Z')};notifications=$alerts}}
    Write-Output 'Presupuesto mensual de 35 USD con avisos al 50, 80 y 100 %. Las alertas no detienen recursos.'
    return
}
if (!$EnvironmentName) { throw 'Indica el nombre del entorno después del inventario.' }
$environments = @($resources | Where-Object type -eq 'Microsoft.App/managedEnvironments')
$environment = $environments | Where-Object name -eq $EnvironmentName
if (!$environment -and $environments.Count) { throw 'Ya existe un entorno. Verifica si puede reutilizarse antes de crear otro.' }
if ($environment -and $environment.location -ne $region) { throw ('El entorno seleccionado no pertenece a '+$Region+'.') }
if ($Action -eq 'Environment') {
    if (!$environment) {
        $registered=Invoke-AzureCommand provider show --namespace Microsoft.App --query registrationState -o tsv
        if ($registered -ne 'Registered') { Invoke-AzureCommand provider register --namespace Microsoft.App --wait -o none }
        $envUri="$base/providers/Microsoft.App/managedEnvironments/${EnvironmentName}?api-version=2025-01-01"
        PutJson $envUri @{location=$region;properties=@{appLogsConfiguration=@{destination=$null;logAnalyticsConfiguration=$null};
            workloadProfiles=@(@{name='Consumption';workloadProfileType='Consumption'})}}
    }
    (Invoke-Arm GET "$base/providers/Microsoft.App/managedEnvironments/${EnvironmentName}?api-version=2025-01-01").properties |
        Select-Object provisioningState,defaultDomain,workloadProfiles
    return
}

if (!$environment) { throw 'Primero verifica o crea el entorno Consumption.' }
if ($ImageDigest -notmatch '^ghcr\.io/cardbell96/aforo-api-core@sha256:[a-f0-9]{64}$') { throw 'Indica el digest verificado de GHCR.' }
foreach ($origin in $ClientOrigins) {
    $parsed = [uri]$origin
    if (!$parsed.IsAbsoluteUri -or $parsed.Scheme -ne 'https' -or $parsed.GetLeftPart('Authority') -cne $origin) {
        throw 'Cada cliente requiere un origen HTTPS exacto.'
    }
}
if (@($ClientOrigins | Select-Object -Unique).Count -ne 3 -or $WebOrigin -notin $ClientOrigins) {
    throw 'Indica los tres orígenes HTTPS verificados, incluido Web.'
}
$appUri="$base/providers/Microsoft.App/containerApps/${appName}?api-version=2025-01-01"
$stage = if ($Bootstrap) { 'private-validation' } else { 'production' }
$existingApp = $resources | Where-Object { $_.type -eq 'Microsoft.App/containerApps' -and $_.name -eq $appName }
$tags = @{'aforo-stage'=$stage}
if ($existingApp) {
    $current = Invoke-Arm GET $appUri
    $validPrivatePromote = (-not $Bootstrap -and $current.tags.'aforo-stage' -eq 'private-validation' -and
        -not $current.properties.configuration.ingress.external -and
        $current.properties.template.containers.Count -eq 1 -and
        $current.properties.template.containers[0].image -ceq $ImageDigest)
    $validProdUpdate = ($AllowProductionUpdate -and -not $Bootstrap -and
        $current.tags.'aforo-stage' -eq 'production' -and
        $current.properties.configuration.ingress.external -and
        $current.properties.template.containers.Count -eq 1)
    if (-not ($validPrivatePromote -or $validProdUpdate)) {
        throw 'Existe una aplicación que requiere inspección antes de actualizar.'
    }
    foreach ($tag in $current.tags.PSObject.Properties) {
        if ($tag.Name -ne 'aforo-stage') { $tags[$tag.Name]=$tag.Value }
    }
}
$rawDbUrl = $env:DATABASE_URL
if (!$rawDbUrl) {
    $neonCmd = 'neonctl'
    if (-not (Get-Command $neonCmd -ErrorAction SilentlyContinue)) {
        $neonCandidates = [System.Collections.Generic.List[string]]::new()
        $npxRoot = Join-Path $env:LOCALAPPDATA 'npm-cache\_npx'
        if (Test-Path -LiteralPath $npxRoot) {
            foreach ($d in [System.IO.Directory]::GetDirectories($npxRoot)) {
                $nc = Join-Path $d 'node_modules\.bin\neonctl.cmd'
                if (Test-Path -LiteralPath $nc) { $neonCandidates.Add($nc) }
            }
        }
        $neonCandidates.Add((Join-Path $env:TEMP 'aforo-cloud-cli\node_modules\.bin\neonctl.cmd'))
        $neonCandidates.Add((Join-Path $env:APPDATA 'npm\neonctl.cmd'))
        $neonCandidates.Add((Join-Path $env:LOCALAPPDATA 'pnpm\neonctl.cmd'))
        foreach ($cand in $neonCandidates) {
            if (Test-Path -LiteralPath $cand) { $neonCmd = $cand; break }
        }
    }
    if (Get-Command $neonCmd -ErrorAction SilentlyContinue) {
        $oldEap = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try {
            $neonOut = & $neonCmd connection-string production --project-id hidden-sea-54510961 2>$null
            $neonExit = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $oldEap
        }
        if (!$neonExit -and @($neonOut).Count -eq 1) {
            $parsedNeon = [uri]([string]$neonOut).Trim()
            if ($parsedNeon.Host -notmatch '-pooler') {
                $builder = [UriBuilder]$parsedNeon
                $q = @($builder.Query.TrimStart('?').Split('&') | Where-Object { $_ -and $_ -notmatch '^sslmode=' })
                $builder.Query = ($q + 'sslmode=verify-full') -join '&'
                $rawDbUrl = $builder.Uri.AbsoluteUri
            }
        }
    }
}
$db = [uri]$rawDbUrl
if (!$db.IsAbsoluteUri -or $db.Scheme -notin @('postgres','postgresql') -or $db.Host -notmatch '\.neon\.tech$' -or
    $db.Query -notmatch '(^|\?|&)sslmode=verify-full(&|$)') { throw 'Configura DATABASE_URL con una conexión Neon TLS verificada.' }
$secrets = @(
    @{name='postgres-url';value=$db.OriginalString},
    @{name='jwt-secret';value=(New-AforoRandomHex 32)}
)
$settings = @(
    @{name='PORT';value='4310'},@{name='AFORO_HOST';value='0.0.0.0'},
    @{name='AFORO_DEMO_AUTH';value='0'},@{name='AFORO_SEED_DEMO';value='0'},
    @{name='AFORO_CORS_ORIGINS';value=($ClientOrigins -join ',')},
    @{name='DATABASE_URL';secretRef='postgres-url'},@{name='AFORO_JWT_SECRET';secretRef='jwt-secret'}
)
if (!$Bootstrap) {
    $redis = [uri](Secret 'REDIS_URL')
    if (!$redis.IsAbsoluteUri -or $redis.Scheme -ne 'rediss' -or $redis.Host -notmatch '\.upstash\.io$') {
        throw 'Falta la URL TCP TLS de Upstash.'
    }
    $mail = Secret 'RESEND_API_KEY'
    $sender = Secret 'AFORO_MAIL_FROM'
    if ($mail -notmatch '^re_[a-zA-Z0-9_-]+$' -or !$sender) { throw 'Falta una configuración válida de Resend.' }
    $secrets += @(
        @{name='redis-url';value=$redis.OriginalString},
        @{name='identity-secret';value=(New-AforoRandomHex 32)},
        @{name='resend-key';value=$mail}
    )
    $settings += @(
        @{name='AFORO_IDENTITY_ENABLED';value='1'},@{name='AFORO_WEB_ORIGIN';value=$WebOrigin},
        @{name='AFORO_STUDIO_ORIGIN';value=$StudioOrigin},
        @{name='AFORO_ALLOW_UNVERIFIED_BUYERS';value=$(if ($AllowUnverifiedBuyers) { '1' } else { '0' })},
        @{name='AFORO_MAIL_FROM';value=$sender},@{name='REDIS_URL';secretRef='redis-url'},
        @{name='AFORO_IDENTITY_SECRET';secretRef='identity-secret'},@{name='RESEND_API_KEY';secretRef='resend-key'}
    )
    if ($EnableMercadoPagoTest) {
        $mpToken = Secret 'MERCADO_PAGO_TEST_ACCESS_TOKEN'
        $mpSeller = Secret 'MERCADO_PAGO_TEST_SELLER_ID'
        $mpWebhook = Secret 'MERCADO_PAGO_WEBHOOK_SECRET'
        if (!$mpToken -or !$mpSeller -or !$mpWebhook) { throw 'Faltan secretos de Mercado Pago Sandbox en el almacén local.' }
        $secrets += @(
            @{name='mp-test-token';value=$mpToken},
            @{name='mp-webhook-secret';value=$mpWebhook}
        )
        $settings += @(
            @{name='AFORO_MERCADO_PAGO_TEST';value='1'},
            @{name='MERCADO_PAGO_TEST_ACCESS_TOKEN';secretRef='mp-test-token'},
            @{name='MERCADO_PAGO_TEST_SELLER_ID';value=$mpSeller},
            @{name='MERCADO_PAGO_WEBHOOK_SECRET';secretRef='mp-webhook-secret'}
        )
    }
    if ($GeminiModel) {
        $geminiKey = Secret 'GEMINI_API_KEY'
        if ($geminiKey -notmatch '^[A-Za-z0-9_-]{20,200}$') { throw 'Configura GEMINI_API_KEY en el almacén protegido.' }
        $secrets += @{name='gemini-key';value=$geminiKey}
        $settings += @(@{name='GEMINI_API_KEY';secretRef='gemini-key'},@{name='AI_MODEL';value=$GeminiModel})
    }
}
$config = @{activeRevisionsMode='Single';ingress=@{external=(!$Bootstrap);targetPort=4310;transport='auto';allowInsecure=$false};secrets=$secrets}
$registryToken = Secret 'GHCR_READ_TOKEN'
if (!$registryToken) { throw 'Falta el token de lectura para el paquete privado de GHCR.' }
$config.secrets += @{name='ghcr-password';value=$registryToken}
$config.registries = @(@{server='ghcr.io';username='cardbell96';passwordSecretRef='ghcr-password'})
$probes = @(
    @{type='Startup';tcpSocket=@{port=4310};periodSeconds=3;failureThreshold=30;timeoutSeconds=2},
    @{type='Liveness';tcpSocket=@{port=4310};periodSeconds=10;failureThreshold=3;timeoutSeconds=2},
    @{type='Readiness';httpGet=@{port=4310;path='/health';scheme='HTTP'};periodSeconds=10;failureThreshold=3;timeoutSeconds=4}
)
$body = @{location=$region;tags=$tags;properties=@{environmentId=$environment.id;workloadProfileName='Consumption';configuration=$config;
    template=@{containers=@(@{name=$appName;image=$ImageDigest;resources=@{cpu=0.5;memory='1Gi'};env=$settings;probes=$probes});
        scale=@{minReplicas=[int]$Evaluation.IsPresent;maxReplicas=1}}}}
PutJson $appUri $body
$deployed = Invoke-Arm GET $appUri
[pscustomobject]@{stage=$deployed.tags.'aforo-stage';fqdn=$deployed.properties.configuration.ingress.fqdn;
    external=$deployed.properties.configuration.ingress.external;state=$deployed.properties.provisioningState;
    revision=$deployed.properties.latestRevisionName;readyRevision=$deployed.properties.latestReadyRevisionName}
