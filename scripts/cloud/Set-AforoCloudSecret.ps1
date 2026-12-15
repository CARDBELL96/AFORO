param(
    [ValidateSet('REDIS_URL','RESEND_API_KEY','AFORO_MAIL_FROM','GHCR_WRITE_TOKEN','GHCR_READ_TOKEN','AZURE_BUDGET_EMAIL','CULQI_PUBLIC_KEY','CULQI_SECRET_KEY','MERCADO_PAGO_TEST_ACCESS_TOKEN','MERCADO_PAGO_WEBHOOK_SECRET','MERCADO_PAGO_TEST_SELLER_ID','GEMINI_API_KEY','CLOUDFLARE_API_TOKEN')]
    [string[]]$Name,
    [switch]$ProductionMail,
    [switch]$SelfTest,
    [switch]$Gui,
    [int]$TimeoutSeconds = 120,
    [string]$StoreDirectory
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'AforoSecretStore.ps1')

function Normalize-SecretInput([string]$Key, [string]$Raw) {
    if ($null -eq $Raw) { return '' }
    $trimmed = $Raw.Trim()
    if ($trimmed.Length -ge 2) {
        if (($trimmed.StartsWith('"') -and $trimmed.EndsWith('"')) -or
            ($trimmed.StartsWith("'") -and $trimmed.EndsWith("'"))) {
            $trimmed = $trimmed.Substring(1, $trimmed.Length - 2).Trim()
        }
    }
    switch ($Key) {
        'CULQI_PUBLIC_KEY' {
            if ($Value -notmatch '^pk_test_[A-Za-z0-9_-]+$') { return 'Pega una llave pública Culqi TEST.' }
        }
        'CULQI_SECRET_KEY' {
            if ($Value -notmatch '^sk_test_[A-Za-z0-9_-]+$') { return 'Pega una llave secreta Culqi TEST.' }
        }
        'REDIS_URL' {
            if ($trimmed -match '(rediss://[^\s"'']+)') {
                return $Matches[1]
            }
            if ($trimmed -match '^REDIS_URL\s*=\s*(.+)$') {
                return $Matches[1].Trim().Trim('"', "'")
            }
        }
        'RESEND_API_KEY' {
            if ($trimmed -match '(re_[A-Za-z0-9_-]{8,})') {
                return $Matches[1]
            }
        }
        'AFORO_MAIL_FROM' {
            if ($trimmed -match '^AFORO_MAIL_FROM\s*=\s*(.+)$') {
                return $Matches[1].Trim().Trim('"', "'")
            }
        }
        'CLOUDFLARE_API_TOKEN' {
            if ($trimmed -match '^CLOUDFLARE_API_TOKEN\s*=\s*(.+)$') {
                return $Matches[1].Trim().Trim('"', "'")
            }
        }
    }
    return $trimmed
}

function Get-EntryError([string]$Key, [string]$Value, [bool]$RequireProductionMail) {
    switch ($Key) {
        'GEMINI_API_KEY' {
            if ($Value -notmatch '^[A-Za-z0-9_-]{20,200}$') { return 'Pega una clave de Gemini sin espacios ni prefijo de variable.' }
        }
        'CLOUDFLARE_API_TOKEN' {
            if ($Value -notmatch '^[A-Za-z0-9_-]{20,256}$') { return 'Pega un API Token de Cloudflare válido sin espacios ni prefijo de variable.' }
        }
        'MERCADO_PAGO_TEST_ACCESS_TOKEN' {
            if ($Value -notmatch '^(TEST|APP_USR)-[A-Za-z0-9-]{20,}$') { return 'Pega el Access Token de la cuenta vendedora de prueba.' }
        }
        'MERCADO_PAGO_WEBHOOK_SECRET' {
            if ($Value -notmatch '^[A-Za-z0-9_-]{16,256}$') { return 'Pega la firma secreta configurada para Webhooks de prueba.' }
        }
        'MERCADO_PAGO_TEST_SELLER_ID' {
            if ($Value -notmatch '^[1-9][0-9]{5,19}$') { return 'Pega el ID numérico de la cuenta vendedora de prueba.' }
        }
        'CULQI_PUBLIC_KEY' {
            if ($Value -notmatch '^pk_test_[A-Za-z0-9_-]+$') { return 'Pega una llave pública Culqi TEST.' }
        }
        'CULQI_SECRET_KEY' {
            if ($Value -notmatch '^sk_test_[A-Za-z0-9_-]+$') { return 'Pega una llave secreta Culqi TEST.' }
        }
        'REDIS_URL' {
            $uri = $null
            if ([uri]::TryCreate($Value,[UriKind]::Absolute,[ref]$uri) -and $uri.Scheme -eq 'https') {
                return 'Pegaste la URL REST (https://). En Upstash > Connect > TCP copia la URL rediss://default:...@...upstash.io:6379'
            }
            if (![uri]::TryCreate($Value,[UriKind]::Absolute,[ref]$uri) -or $uri.Scheme -ne 'rediss' -or
                $uri.Host -notmatch '\.upstash\.io$' -or !$uri.UserInfo) {
                return 'Copia la URL nativa rediss con autenticación en Upstash > Connect > TCP (rediss://default:TOKEN@host.upstash.io:6379).'
            }
        }
        'RESEND_API_KEY' {
            if ($Value -notmatch '^re_[A-Za-z0-9_-]+$') {
                return 'La clave API de Resend debe comenzar por re_...'
            }
        }
        'AFORO_MAIL_FROM' {
            try { $address = [Net.Mail.MailAddress]::new($Value) }
            catch { return 'El remitente debe ser una dirección de correo válida (ej. AFORO <onboarding@resend.dev>).' }
            if ($RequireProductionMail -and $address.Host -eq 'resend.dev') {
                return 'Para el registro público usa un remitente de un dominio verificado en Resend.'
            }
        }
    }
    return $null
}

function Read-ProtectedPrompt([string]$PromptText) {
    try {
        return Read-Host $PromptText -AsSecureString
    } catch {
        Write-Host -NoNewline "${PromptText}: "
        $sec = [System.Security.SecureString]::new()
        while ($true) {
            $keyInfo = [Console]::ReadKey($true)
            if ($keyInfo.Key -eq [ConsoleKey]::Enter) {
                Write-Host ''
                break
            }
            if ($keyInfo.Key -eq [ConsoleKey]::Backspace) {
                if ($sec.Length -gt 0) { $sec.RemoveAt($sec.Length - 1) }
                continue
            }
            if ($keyInfo.KeyChar -ne [char]0) {
                $sec.AppendChar($keyInfo.KeyChar)
            }
        }
        $sec.MakeReadOnly()
        return $sec
    }
}

if ($SelfTest) {
    $tempStore = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), 'aforo-secret-selftest-' + [guid]::NewGuid().ToString('N'))
    $savedModulePath = $env:PSModulePath
    try {
        $env:PSModulePath = ''
        $samples = @{
            'REDIS_URL'            = 'redis-cli --tls -u rediss://default:dummy_token_123@fictional-instance.upstash.io:6379'
            'RESEND_API_KEY'       = 'RESEND_API_KEY="re_fictional_test_key_987654321"'
            'AFORO_MAIL_FROM'      = 'AFORO Verificacion <no-reply@aforo-ejemplo.pe>'
            'CLOUDFLARE_API_TOKEN' = 'CLOUDFLARE_API_TOKEN="cf_fictional_test_token_1234567890abcdef"'
        }
        foreach ($entry in $samples.GetEnumerator()) {
            $normalized = Normalize-SecretInput $entry.Key $entry.Value
            $err = Get-EntryError $entry.Key $normalized $true
            if ($err) { throw "Falló validación ficticia de $($entry.Key): $err" }
            Save-AforoCloudSecret -Key $entry.Key -PlainValue $normalized -StoreDirectory $tempStore
            $roundtrip = Get-AforoCloudSecret -Key $entry.Key -StoreDirectory $tempStore
            if ($roundtrip -cne $normalized) { throw "Falló lectura DPAPI/PSSerializer para $($entry.Key)." }
        }
        if (-not (Get-EntryError 'REDIS_URL' 'https://fictional.upstash.io' $false)) {
            throw 'La validación no rechazó una URL REST de Upstash.'
        }
        if (-not (Get-EntryError 'RESEND_API_KEY' 'invalid_key' $false)) {
            throw 'La validación no rechazó una clave Resend inválida.'
        }
        if (-not (Get-EntryError 'CLOUDFLARE_API_TOKEN' 'invalid token' $false)) {
            throw 'La validación no rechazó un API Token de Cloudflare inválido.'
        }
        [pscustomobject]@{
            selfTest = 'PASSED'
            psVersion = $PSVersionTable.PSVersion.ToString()
            securityModuleRequired = $false
            keysVerified = @($samples.Keys | Sort-Object)
        } | ConvertTo-Json -Compress
        return
    } finally {
        $env:PSModulePath = $savedModulePath
        if ([System.IO.Directory]::Exists($tempStore)) {
            [System.IO.Directory]::Delete($tempStore, $true)
        }
    }
}

if (!$Name -or $Name.Count -eq 0) {
    throw 'Indica al menos un nombre en -Name o ejecuta con -SelfTest.'
}

$store = Get-AforoSecretStorePath $StoreDirectory
[System.IO.Directory]::CreateDirectory($store) | Out-Null

if ($Gui) {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    [System.Windows.Forms.Application]::EnableVisualStyles()

    $form = [System.Windows.Forms.Form]::new()
    $form.Text = 'AFORO | Credenciales protegidas (DPAPI)'
    $form.StartPosition = 'CenterScreen'
    $form.TopMost = $true
    $form.FormBorderStyle = 'FixedDialog'
    $form.MaximizeBox = $false
    $form.MinimizeBox = $false
    $form.ClientSize = [System.Drawing.Size]::new(560, (130 + ($Name.Count * 76)))
    $form.Font = [System.Drawing.Font]::new('Segoe UI', 9.5)

    $intro = [System.Windows.Forms.Label]::new()
    $intro.Location = [System.Drawing.Point]::new(18, 14)
    $intro.Size = [System.Drawing.Size]::new(524, 36)
    $intro.Text = "Los valores se cifran localmente con DPAPI en $store y nunca se imprimen en consola."
    $form.Controls.Add($intro)

    $boxes = @{}
    $y = 56
    foreach ($key in $Name) {
        $lbl = [System.Windows.Forms.Label]::new()
        $lbl.Location = [System.Drawing.Point]::new(18, $y)
        $lbl.Size = [System.Drawing.Size]::new(524, 22)
        $hint = switch ($key) {
            'REDIS_URL'            { 'REDIS_URL (Upstash > Connect > TCP: rediss://default:...@...upstash.io:6379)' }
            'RESEND_API_KEY'       { 'RESEND_API_KEY (Resend > API Keys: re_...)' }
            'AFORO_MAIL_FROM'      { 'AFORO_MAIL_FROM (ej. AFORO <onboarding@resend.dev>)' }
            'CLOUDFLARE_API_TOKEN' { 'CLOUDFLARE_API_TOKEN (Cloudflare > Profile > API Tokens)' }
            default                { $key }
        }
        $lbl.Text = $hint
        $form.Controls.Add($lbl)

        $tb = [System.Windows.Forms.TextBox]::new()
        $tb.Location = [System.Drawing.Point]::new(18, ($y + 24))
        $tb.Size = [System.Drawing.Size]::new(524, 28)
        $tb.UseSystemPasswordChar = ($key -ne 'AFORO_MAIL_FROM' -and $key -ne 'AZURE_BUDGET_EMAIL','CULQI_PUBLIC_KEY','CULQI_SECRET_KEY')
        $form.Controls.Add($tb)
        $boxes[$key] = $tb
        $y += 72
    }

    $statusLbl = [System.Windows.Forms.Label]::new()
    $statusLbl.Location = [System.Drawing.Point]::new(18, $y)
    $statusLbl.Size = [System.Drawing.Size]::new(360, 42)
    $statusLbl.ForeColor = [System.Drawing.Color]::Firebrick
    $form.Controls.Add($statusLbl)

    $btnSave = [System.Windows.Forms.Button]::new()
    $btnSave.Text = 'Guardar (DPAPI)'
    $btnSave.Location = [System.Drawing.Point]::new(392, ($y + 4))
    $btnSave.Size = [System.Drawing.Size]::new(150, 34)
    $form.Controls.Add($btnSave)
    $form.AcceptButton = $btnSave

    $script:savedKeys = @()
    $script:timedOut = $false
    $deadline = [DateTime]::UtcNow.AddSeconds($TimeoutSeconds)

    $timer = [System.Windows.Forms.Timer]::new()
    $timer.Interval = 1000
    $timer.Add_Tick({
        if ([DateTime]::UtcNow -ge $deadline) {
            $script:timedOut = $true
            $timer.Stop()
            $form.DialogResult = [System.Windows.Forms.DialogResult]::Abort
            $form.Close()
        }
    })

    foreach ($tb in $boxes.Values) {
        $tb.Add_TextChanged({ $script:deadline = [DateTime]::UtcNow.AddSeconds($TimeoutSeconds) })
    }

    $btnSave.Add_Click({
        $statusLbl.Text = ''
        $validated = @{}
        foreach ($key in $Name) {
            $raw = $boxes[$key].Text
            $norm = Normalize-SecretInput $key $raw
            if (!$norm) {
                $statusLbl.Text = "Falta introducir $key."
                $boxes[$key].Focus()
                return
            }
            $err = Get-EntryError $key $norm $ProductionMail.IsPresent
            if ($err) {
                $statusLbl.Text = $err
                $boxes[$key].Focus()
                return
            }
            $validated[$key] = $norm
        }
        foreach ($kv in $validated.GetEnumerator()) {
            Save-AforoCloudSecret -Key $kv.Key -PlainValue $kv.Value -StoreDirectory $store
            $boxes[$kv.Key].Clear()
            $script:savedKeys += $kv.Key
        }
        $timer.Stop()
        $form.DialogResult = [System.Windows.Forms.DialogResult]::OK
        $form.Close()
    })

    $form.Add_Shown({
        $form.Activate()
        $boxes[$Name[0]].Focus()
        $timer.Start()
    })

    $res = $form.ShowDialog()
    $timer.Dispose()
    $form.Dispose()

    if ($script:timedOut) { throw "Tiempo de espera agotado (${TimeoutSeconds}s) esperando entrada protegida." }
    if ($res -ne [System.Windows.Forms.DialogResult]::OK) { throw 'Entrada protegida cancelada por el usuario.' }

    [pscustomobject]@{
        saved = @($script:savedKeys)
        store = $store
        verified = $true
        timestamp = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
    } | ConvertTo-Json -Compress
    return
}

try { $Host.UI.RawUI.WindowTitle = 'AFORO | Credenciales protegidas' } catch {}
Write-Host "Almacén destino: $store" -ForegroundColor Cyan

foreach ($key in $Name) {
    while ($true) {
        $existingVal = $null
        try { $existingVal = Get-AforoCloudSecret -Key $key -StoreDirectory $store } catch {}
        $existingValid = ($null -ne $existingVal) -and (-not (Get-EntryError $key $existingVal $ProductionMail.IsPresent))
        $promptLabel = if ($existingValid) { "Introduce $key (Enter para conservar valor VÁLIDO actual)" } else { "Introduce $key (requerido — el valor actual falta o no es válido)" }
        $inputValue = Read-ProtectedPrompt $promptLabel
        if (!$inputValue -or $inputValue.Length -eq 0) {
            if ($inputValue) { $inputValue.Dispose() }
            if ($existingValid) {
                Write-Host "$key conservó su valor válido actual." -ForegroundColor Green
                break
            } else {
                Write-Host "No se puede omitir ${key}: aún no hay un valor válido guardado en $store." -ForegroundColor Red
                continue
            }
        }
        try {
            $value = Normalize-SecretInput $key (ConvertFrom-AforoSecureString $inputValue)
            $issue = Get-EntryError $key $value $ProductionMail.IsPresent
            if ($issue) { Write-Host $issue -ForegroundColor Yellow; continue }
            Save-AforoCloudSecret -Key $key -PlainValue $value -StoreDirectory $store
            $fileItem = Get-Item -LiteralPath (Join-Path $store "$key.xml")
            Write-Host ("$key VÁLIDO y guardado (" + $fileItem.LastWriteTime.ToString('HH:mm:ss') + ").") -ForegroundColor Green
            break
        } finally { $inputValue.Dispose() }
    }
}
