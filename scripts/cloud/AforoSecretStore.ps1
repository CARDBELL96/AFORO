function Get-AforoSecretStorePath([string]$StoreDirectory) {
    if ($StoreDirectory) { return [System.IO.Path]::GetFullPath($StoreDirectory) }
    return [System.IO.Path]::Combine([Environment]::GetFolderPath('LocalApplicationData'), 'AFORO', 'cloud-secrets')
}

function ConvertTo-AforoSecureString([string]$PlainText) {
    $secure = [System.Security.SecureString]::new()
    try {
        if ($null -ne $PlainText) {
            foreach ($ch in $PlainText.ToCharArray()) {
                $secure.AppendChar($ch)
            }
        }
        $secure.MakeReadOnly()
        return $secure
    } catch {
        $secure.Dispose()
        throw
    }
}

function ConvertFrom-AforoSecureString([System.Security.SecureString]$SecureValue) {
    if ($null -eq $SecureValue) { return $null }
    return [System.Net.NetworkCredential]::new('', $SecureValue).Password
}

function Save-AforoCloudSecret([string]$Key, [string]$PlainValue, [string]$StoreDirectory) {
    $dir = Get-AforoSecretStorePath $StoreDirectory
    [System.IO.Directory]::CreateDirectory($dir) | Out-Null
    $protected = ConvertTo-AforoSecureString $PlainValue
    try {
        $xml = [System.Management.Automation.PSSerializer]::Serialize($protected)
        $target = [System.IO.Path]::Combine($dir, "$Key.xml")
        [System.IO.File]::WriteAllText($target, $xml, [System.Text.UTF8Encoding]::new($false))
    } finally {
        $protected.Dispose()
    }
}

function Get-AforoCloudSecret([string]$Key, [string]$StoreDirectory, [switch]$AllowEnvironmentFallback) {
    $dir = Get-AforoSecretStorePath $StoreDirectory
    $target = [System.IO.Path]::Combine($dir, "$Key.xml")
    if ([System.IO.File]::Exists($target)) {
        $xml = [System.IO.File]::ReadAllText($target, [System.Text.Encoding]::UTF8)
        $deserialized = [System.Management.Automation.PSSerializer]::Deserialize($xml)
        if ($deserialized -is [System.Security.SecureString]) {
            try {
                return ConvertFrom-AforoSecureString $deserialized
            } finally {
                $deserialized.Dispose()
            }
        }
        throw "El archivo protegido de $Key no contiene un SecureString válido."
    }
    if ($AllowEnvironmentFallback) {
        return [Environment]::GetEnvironmentVariable($Key)
    }
    return $null
}

function New-AforoRandomHex([int]$ByteCount = 32) {
    $bytes = [byte[]]::new($ByteCount)
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $rng.GetBytes($bytes)
    } finally {
        $rng.Dispose()
    }
    return [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
}
