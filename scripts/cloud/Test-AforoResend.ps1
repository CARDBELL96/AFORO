param([string]$StoreDirectory)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'AforoSecretStore.ps1')
$token = Get-AforoCloudSecret -Key 'RESEND_API_KEY' -StoreDirectory $StoreDirectory
$from = Get-AforoCloudSecret -Key 'AFORO_MAIL_FROM' -StoreDirectory $StoreDirectory
if (!$token -or $token -notmatch '^re_[A-Za-z0-9_-]+$') { throw 'Falta una clave API nativa de Resend.' }
if (!$from) { throw 'Falta AFORO_MAIL_FROM en el almacén protegido.' }
try { $address = [Net.Mail.MailAddress]::new($from) }
catch { throw 'El remitente de Resend no tiene formato válido.' }

$prevKey = $env:AFORO_TMP_RESEND_KEY
$prevFrom = $env:AFORO_TMP_MAIL_FROM
$prevProdSender = $env:AFORO_TMP_PROD_SENDER
try {
    $env:AFORO_TMP_RESEND_KEY = $token
    $env:AFORO_TMP_MAIL_FROM = $from
    $env:AFORO_TMP_PROD_SENDER = if ($address.Host -ne 'resend.dev') { '1' } else { '0' }
    $probe = @'
const { randomUUID } = require("node:crypto");
async function main() {
  const key = process.env.AFORO_TMP_RESEND_KEY;
  const from = process.env.AFORO_TMP_MAIL_FROM;
  const headers = {
    Authorization: "Bearer " + key,
    "Content-Type": "application/json",
    "Idempotency-Key": "aforo-validator-" + randomUUID(),
  };
  const sendRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers,
    body: JSON.stringify({
      from,
      to: ["delivered@resend.dev"],
      subject: "AFORO · Verificación técnica",
      text: "Mensaje sintético de comprobación de AFORO.",
    }),
    signal: AbortSignal.timeout(15000),
  });
  let body = {};
  try { body = await sendRes.json(); } catch {}
  if (sendRes.status >= 300 || !body.id) {
    const category = typeof body.name === "string" && /^[A-Za-z_]{2,60}$/.test(body.name) ? body.name : "sin_categoria";
    throw new Error(`Resend no aceptó el mensaje al simulador. HTTP ${sendRes.status} ${category}`);
  }
  let readOk = false;
  try {
    const readRes = await fetch("https://api.resend.com/emails?limit=1", {
      headers: { Authorization: "Bearer " + key },
      signal: AbortSignal.timeout(12000),
    });
    readOk = readRes.status === 200;
  } catch {}
  console.log(JSON.stringify({
    provider: "Resend",
    simulatorAccepted: true,
    productionSender: process.env.AFORO_TMP_PROD_SENDER === "1",
    http: sendRes.status,
    sentEmailReadAllowed: readOk,
  }));
}
main().catch((err) => {
  console.error(err.message || err.code || err.name);
  process.exitCode = 1;
});
'@
    $probe | node -
    if ($LASTEXITCODE) { throw 'Falló la comprobación contra Resend.' }
} finally {
    $env:AFORO_TMP_RESEND_KEY = $prevKey
    $env:AFORO_TMP_MAIL_FROM = $prevFrom
    $env:AFORO_TMP_PROD_SENDER = $prevProdSender
}
