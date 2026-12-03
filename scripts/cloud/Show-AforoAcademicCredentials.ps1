param(
    [switch]$Reveal
)
# Muestra los correos de las cuentas académicas. Las contraseñas solo se imprimen con -Reveal,
# en TU terminal local (nunca en logs de agentes ni en Git). Los valores residen en el almacén DPAPI del usuario de Windows.
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'AforoSecretStore.ps1')
foreach ($role in @('BUYER', 'ORGANIZER', 'OPERATOR')) {
    $email = Get-AforoCloudSecret -Key ('AFORO_ACADEMIC_' + $role + '_EMAIL')
    $password = Get-AforoCloudSecret -Key ('AFORO_ACADEMIC_' + $role + '_PASSWORD')
    if (!$email -or !$password) { Write-Host "${role}: sin credenciales en el almacén. Ejecuta Initialize-AforoAcademic.ps1." -ForegroundColor Yellow; continue }
    $shown = if ($Reveal) { $password } else { '(oculta; usa -Reveal)' }
    Write-Host ("{0,-10} {1}  contraseña: {2}" -f $role, $email, $shown)
}
