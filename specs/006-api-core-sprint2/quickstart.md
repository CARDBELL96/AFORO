# Demostración en vivo · 26 de noviembre

Ejecuta estos comandos desde la raíz del repositorio en PowerShell. Usa la base portátil si ya está levantada. La demostración emplea Node 22, PostgreSQL 16 y, para carga, k6.

## 1. PostgreSQL de esta máquina

```powershell
$aforoTools = Join-Path $env:TEMP 'aforo-sprint2-tools'
$pg = Join-Path $aforoTools 'pgsql/bin'
$data = Join-Path $aforoTools 'cluster'
& "$pg/pg_ctl.exe" -D $data status
# Ejecutar el siguiente comando solo si el servidor está detenido.
& "$pg/pg_ctl.exe" -D $data -l "$aforoTools/postgres.log" -o '-h 127.0.0.1 -p 55432' -w start
$env:DATABASE_URL = 'postgresql://aforo@127.0.0.1:55432/aforo_demo'
```

El clúster preparado admite conexiones de laboratorio por loopback. Para otra máquina con Docker, se puede preparar una instancia dedicada con el archivo Compose. Usa una contraseña alfanumérica propia y un puerto 55432 libre.

```powershell
$env:AFORO_DB_PASSWORD = [guid]::NewGuid().ToString('N')
docker compose -f backend/compose.yaml up -d --wait
$env:DATABASE_URL = "postgresql://aforo:$env:AFORO_DB_PASSWORD@127.0.0.1:55432/aforo_demo"
```

## 2. API Core, terminal A

```powershell
npm ci --prefix backend
npm ci --prefix frontend
$env:AFORO_JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$env:AFORO_OPERATOR_KEY = [guid]::NewGuid().ToString('N')
npm run setup --prefix backend
npm run build --prefix backend
npm start --prefix backend
```

Abre [Swagger local](http://127.0.0.1:4310/docs). Usa GET catálogo para consultar las propuestas. Swagger admite el JWT FAN para reservas y pagos y el JWT GATE_OPERATOR para validar un token de boleto.

## 3. AFORO Web, terminal B

```powershell
$env:VITE_AFORO_CORE = '1'
npm --prefix frontend run dev -- --host 127.0.0.1 --port 4182 --strictPort
```

Abre [la ficha de The 1975](http://127.0.0.1:4182/eventos/the-1975-aforo-sessions). Elige un sector con una a cuatro entradas, agrega al carrito, continúa, inicia reserva, enseña el temporizador, introduce un titular ficticio y confirma el pago simulado. Abre Mis entradas y usa «Ampliar QR» para mostrar el token firmado. El catálogo visual conserva las fotografías y datos académicos y el checkout coteja el sector con API Core. El backend calcula precio, cuota y aforo.

## 4. Validación REST y pruebas

En otra terminal del laboratorio, usa el mismo valor de AFORO_OPERATOR_KEY de la terminal A para ejecutar el guion. El guion crea su propio comprador, reserva dos entradas, repite el pago, valida una entrada y comprueba que un intento nuevo recibe admitted=false.

```powershell
node backend/scripts/smoke.cjs
npm run check
$env:DATABASE_URL = 'postgresql://aforo@127.0.0.1:55432/aforo_test'
npm --prefix backend test
```

Jest crea un esquema aislado por corrida. Configura DATABASE_URL antes de ejecutar la suite de integración. En otra instalación se puede usar una base de pruebas propia con permiso de crear esquemas. La cobertura se escribe en backend/coverage. Los escenarios de contención quedan aislados por evento y el catálogo público no los lista.

```powershell
$env:DATABASE_URL = 'postgresql://aforo@127.0.0.1:55432/aforo_demo'
$env:K6_BIN = (Get-ChildItem $aforoTools -Filter k6.exe -Recurse | Select-Object -First 1).FullName
Push-Location backend
node load/run.cjs
Pop-Location
```

La corrida escribe evidencia en specs/006-api-core-sprint2/evidence/k6. Cada medición crea un subdirectorio con fecha para preservar la corrida original. AFORO_STEPS acepta escalones separados por coma. El código de salida es distinto de cero si k6 detecta fallos técnicos.

## Actualización del cierre

Consulta el [guion de Redis y defensa de requisitos 05 y 06](closure/demo.md) y el [índice consolidado](closure/report.md).
