# Reproducción local

Desde la raíz, configura una contraseña exclusiva de laboratorio en `AFORO_PERF_DB_PASSWORD` y localiza k6 oficial en PATH o mediante `K6_BIN`. Usa terminales locales y el volumen aislado de esta fase.

```powershell
docker compose -p aforo-perf-019 -f backend/load/compose.yaml up -d --wait
npm --prefix backend run build
Set-Location backend
node load/local.cjs
```

El lanzador migra y carga únicamente la base local de la fase. Arranca dos instancias con las mismas claves efímeras, balancea en 4371 y supervisa `/health`. El proxy no reintenta escrituras. Cierra sus propios procesos al terminar y conserva el volumen de evidencias. Para la última entrada, configura `AFORO_STEPS=50` y `AFORO_CAPACITY=1` en el entorno. Para pagos y QR usa `AFORO_LAB_INTEGRITY=1`. Usa un `AFORO_K6_OUTPUT` distinto por corrida.

Las lecturas usan k6 con `PROFILE=normal|stress|spike|soak` y `VUS` cuando el proxy está levantado. `resources.jsonl` contiene muestras de Docker para PostgreSQL y Redis. Bajo fallos, detener solo los contenedores del proyecto `aforo-perf-019` y medir desde la marca de interrupción hasta que el endpoint vuelve a responder. Usa AFORO_LAB_RESILIENCE=1 para el recorrido de fallos local por probes. Para usar los perfiles de lectura con arranque automático, define AFORO_LAB_PROFILE y AFORO_LAB_VUS y ejecuta node load/local.cjs.
## Comparativa de ingeniería

En la terminal del backend con el Compose 019 activo, configura K6_BIN, AFORO_PERF_DB_PASSWORD y un directorio de salida exclusivo en AFORO_K6_OUTPUT. Ejecuta:

```powershell
node load/matrix.cjs
node load/dashboard.cjs ../specs/019-concurrency-scalability-availability/evidence
```

La matriz ejecuta tres rondas de cinco configuraciones de 500 VU. Cada corrida guarda su estado. Reusar el mismo directorio continúa las configuraciones faltantes. El proceso devuelve error si algún experimento falla. El diagnóstico directo usa AFORO_LAB_DIRECT=1 y AFORO_LAB_REPLICAS=1. Para sesión previamente preparada, AFORO_LAB_SESSION_MODE=prepared. Usar AFORO_LAB_PROFILE=soak y AFORO_LAB_VUS=50 para resistencia. AFORO_LAB_ATTEMPTS=100 con AFORO_LAB_INTEGRITY=1 reproduce pago y QR. No compartir puertos entre procesos; si se emplea el puerto alternativo 4381, anotar toda carga de fondo en la comparación.
## Diagnóstico Windows/Linux

`node backend/load/transport.cjs` usa k6 en ráfaga contra un HTTP 204 de loopback y registra conexiones aceptadas. Con AFORO_LAB_TRANSPORT_PACED=1, reparte la apertura durante dos segundos. `node backend/load/transport-node.cjs` usa Node como generador alternativo. Repite en Linux en contenedor sin acceso de red externa para descartar dependencias de AFORO.

Para la comparación de reservas Linux, levanta primero el Compose 019 y prepara su esquema mediante el arranque local habitual. Compila el backend. Desde la raíz y con la contraseña de su instancia de laboratorio en AFORO_PERF_DB_PASSWORD, configura K6_LINUX_BIN como ruta del binario Linux 2.4.0 de la publicación oficial de Grafana, después de comprobar el SHA-256 publicado.

```powershell
$linuxBin = (Resolve-Path $env:K6_LINUX_BIN).Path
$dist = (Resolve-Path backend/dist).Path
$load = (Resolve-Path backend/load).Path
$out = Join-Path (Get-Location) 'specs/019-concurrency-scalability-availability/evidence/linux-reproduction'
New-Item -ItemType Directory -Force $out | Out-Null
$env:AFORO_LINUX_LAB = '1'
$env:AFORO_LAB_REPLICAS = '2'
$env:AFORO_LAB_REPETITIONS = '3'
docker run --rm --pull never --network aforo-perf-019_default --cpus 2 --memory 768m --entrypoint node --env AFORO_PERF_DB_PASSWORD --env AFORO_LINUX_LAB --env AFORO_LAB_REPLICAS --env AFORO_LAB_REPETITIONS --mount "type=bind,src=$dist,dst=/app/backend/dist,readonly" --mount "type=bind,src=$load,dst=/app/backend/load,readonly" --mount "type=bind,src=$linuxBin,dst=/k6-fixture,readonly" --mount "type=bind,src=$out,dst=/evidence" ghcr.io/cardbell96/aforo-api-core:v1.0.6 load/linux-local.cjs
```

La imagen local aporta Node y dependencias nativas de Linux. La aplicación ejecutada sale del dist compilado del workspace y montado en solo lectura. El contenedor no publica puertos. Dos puentes de loopback apuntan únicamente a los servicios postgres y redis de la red de laboratorio. El informe distingue este presupuesto de 2 CPU y 768 MiB de la ejecución directa en Windows.

Para validación paralela del caos después de la resistencia, configura AFORO_LAB_RESILIENCE=1 y AFORO_LAB_CHAOS_K6=1. El tráfico de lectura k6 termina después de las inyecciones de réplica, Redis y PostgreSQL. Las respuestas esperadas de indisponibilidad pueden provocar salida 99 en k6 y se conservan. Ejecuta solo contra el Compose aislado.
Para reproducir el ensayo con límite de operaciones por réplica, añadir AFORO_LAB_INFLIGHT_LIMIT=20, AFORO_LAB_PROBE_FAILURES=2 y AFORO_LAB_PROXY_TIMEOUT_MS=10000 al entorno y pasarlas por nombre mediante --env en docker run. Para validar la semántica del proxy aislado: node --test backend/load/proxy.test.cjs, con los puertos 4381 y 4382 libres.
