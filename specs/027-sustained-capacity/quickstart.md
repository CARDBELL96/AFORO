# Reproducir el laboratorio 027

Desde la raíz de AFORO, en PowerShell y con las imágenes locales de la fase 026 disponibles:

```powershell
$lab027 = @('compose','-p','aforo-perf-027','-f','backend/load/compose.026.yaml','-f','backend/load/compose.026-generator.yaml','-f','backend/load/compose.027.yaml')
docker @lab027 up -d --wait postgres redis
$env:DATABASE_URL = 'postgresql://aforo_lab:fixture026@127.0.0.1:57726/aforo_national_test'
npm --prefix backend run db:seed:national
node backend/load/026/fixtures.cjs 027
Get-Content -Raw backend/load/027/stock.sql | docker @lab027 exec -T postgres psql -X -v ON_ERROR_STOP=1 -U aforo_lab -d aforo_national_test
node backend/load/027/run.cjs init
node backend/load/027/run.cjs local 20 10 5 2
node backend/load/027/run.cjs stable 20 10 5 2
node backend/load/027/report.cjs
```

## Generador independiente

1. Confirmar un equipo distinto y acceso privado autorizado. Registrar CPU, RAM, sistema operativo, versión k6 y conectividad. Usar k6 0.57.0, reservar al menos 3 GiB y medir CPU, memoria y presión del generador durante la prueba.
2. Ejecutar `node backend/load/027/run.cjs prepare 20` en el host de API. Registrar el identificador y la base del archivo `.start.json`. Dejar el proxy de la fase accesible solo en `127.0.0.1:44327`.
3. Abrir un canal privado aprobado que presente ese mismo puerto en el loopback del generador. Un reenvío SSH inverso con escucha en loopback es una opción cuando está autorizado. Verificar el encabezado `x-aforo-lab-phase: 027` de `/health` antes de iniciar carga.
4. Transferir `backend/load/026/traffic.js` y `test-results/027-fixtures/users.json` por la vía privada. El archivo contiene sesiones sintéticas efímeras. Mantenerlo excluido de Git y de la evidencia publicada.
5. En el generador, con `RUN_ID` tomado del archivo `.start.json`, ejecutar el escenario. La carpeta `/evidence` debe existir y poder recibir la salida o montarse desde una carpeta del generador.

```bash
GOMEMLIMIT=2400MiB GOGC=50 AFORO_LAB_PHASE=027 TARGET=tunnel \
  AFORO_LAB_FIXTURES="$PWD/users.json" RUN_ID="$RUN_ID" \
  VUS=5000 DURATION=30m30s PACE_SEC=20 START_SPREAD_SEC=30 \
  k6 run --no-color traffic.js
```

6. Guardar la consola, el JSON de k6, el código de salida y las métricas de ambos equipos. En el host de API, ejecutar `node backend/load/027/run.cjs collect <RUN_ID> <ruta-al-json> <código>` para capturar SQL y el stock final de la base registrada. `node backend/load/027/report.cjs` incorpora la corrida a la matriz. La verificación de que el generador reside en un equipo separado se registra con su evidencia de topología y métricas. Repetir los escalones desde clones nuevos para comparar con el mismo generador independiente.
