param(
    [string]$NeonCli = 'C:\Users\ACER\AppData\Local\npm-cache\_npx\74274893b9fe65d3\node_modules\.bin\neonctl.cmd',
    [switch]$Apply
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'AforoSecretStore.ps1')

$uri = (& $NeonCli connection-string production --project-id hidden-sea-54510961).Trim()
if (-not $uri) { throw 'No se pudo obtener la cadena de conexión de Neon.' }
if ($uri -notmatch 'sslmode=') { $uri = if ($uri -match '\?') { "$uri&sslmode=verify-full" } else { "$uri?sslmode=verify-full" } }

$sql = @'
WITH updates(published_event_id, starts_on) AS (
  VALUES
    ('studio-44528415-86bf-4ce7-83a2-5dd5de71ae23', '2026-12-18'),
    ('studio-28bbd469-cacd-432b-832c-858fbf268b08', '2026-12-19'),
    ('studio-da03e54d-464c-4e24-8eb7-6ec66b14c633', '2026-12-20'),
    ('studio-4f22ca20-19a3-41b8-8ce6-557476099fc5', '2026-12-26'),
    ('studio-09cb1ba7-3a07-4cea-80de-28481c31ceb3', '2026-12-27'),
    ('studio-78241edf-eb05-419c-8d5d-ca155b7321ef', '2027-01-09'),
    ('studio-46f8f1a6-7ae5-4d59-86a2-b55b0f0fdc00', '2027-01-15'),
    ('studio-ec0252a8-18aa-4210-8366-4e9b42e7508d', '2027-01-16'),
    ('studio-a53c4972-5ba4-4ed5-85bd-81bc86bcc8e0', '2027-01-22'),
    ('studio-9accb2a6-e110-48d2-89dd-159addaaf791', '2027-01-23'),
    ('studio-5a91deeb-f2e1-457d-8a43-d2b93281a349', '2027-01-29'),
    ('studio-7200f8bc-f216-46b6-83da-277f38070b6a', '2027-01-30'),
    ('studio-98ed880d-84dd-488e-8cba-8639469f119c', '2027-02-05'),
    ('studio-ac73cb32-30e2-4c56-8c01-45ac39d036e2', '2027-02-06'),
    ('studio-ba3fc068-e1ae-4985-8ff8-f51d21a14c1a', '2027-02-12'),
    ('studio-1549e3b3-b685-42fe-88c3-c0a16969cca4', '2027-02-19'),
    ('studio-62e8ae31-1c2e-420e-8923-ecb75e6796d0', '2027-02-20'),
    ('studio-ad6c07c8-2aba-411b-823f-3bb0b01e89b7', '2027-02-27'),
    ('studio-4c725254-14fe-4cdc-883c-8b0c5f0c3e43', '2027-03-05'),
    ('studio-473b12e5-0804-4945-893d-b4e4bf13c627', '2027-03-12')
)
UPDATE catalog_studio_events se
SET details = jsonb_set(jsonb_set(se.details, '{date}', to_jsonb(u.starts_on::text), true), '{startsOn}', to_jsonb(u.starts_on::text), true)
FROM updates u
WHERE se.published_event_id = u.published_event_id
RETURNING se.published_event_id, se.details->>'date' AS starts_on;
'@

$env:DATABASE_URL = $uri
$env:AFORO_DATE_UPDATE_SQL = $sql
$env:AFORO_DATE_UPDATE_APPLY = if ($Apply) { '1' } else { '0' }
$js = @'
const { Pool } = require('./backend/node_modules/pg');
(async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const res = await client.query(process.env.AFORO_DATE_UPDATE_SQL);
    const counts = await client.query('SELECT (SELECT count(*)::int FROM catalog_events) AS events, (SELECT count(*)::int FROM tickets) AS tickets, (SELECT count(*)::int FROM access_admissions) AS admissions');
    if (process.env.AFORO_DATE_UPDATE_APPLY === '1') {
      await client.query('COMMIT');
    } else {
      await client.query('ROLLBACK');
    }
    const sorted = res.rows.map(r => r.starts_on).sort();
    console.log(JSON.stringify({ applied: process.env.AFORO_DATE_UPDATE_APPLY === '1', updatedRows: res.rowCount, minDate: sorted[0], maxDate: sorted.at(-1), counts: counts.rows[0] }, null, 2));
  } finally {
    client.release();
    await pool.end();
  }
})().catch(e => { console.error(e.message); process.exit(1); });
'@
try {
    $js | node -
} finally {
    Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
    Remove-Item Env:AFORO_DATE_UPDATE_SQL -ErrorAction SilentlyContinue
    Remove-Item Env:AFORO_DATE_UPDATE_APPLY -ErrorAction SilentlyContinue
}
