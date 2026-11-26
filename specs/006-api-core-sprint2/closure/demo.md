# Guion para defender los requisitos 05 y 06

## Reproducción

Desde la raíz del repositorio en PowerShell. En cualquier equipo con Docker, levanta las dos dependencias con el Compose de backend. En este equipo se usaron PostgreSQL 16.15 y k6 portátiles ya preparados y Redis 7.4.11 del port comunitario, ligado a localhost. Docker y CI usan Redis 7.4.

```powershell
$env:AFORO_DB_PASSWORD = [guid]::NewGuid().ToString('N')
docker compose -f backend/compose.yaml up -d --wait
$env:DATABASE_URL = "postgresql://aforo:$env:AFORO_DB_PASSWORD@127.0.0.1:55432/aforo_demo"
$env:REDIS_URL = 'redis://127.0.0.1:56379'
$env:REDIS_CATALOG_NAMESPACE = 'closure-demo'
$env:AFORO_JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$env:AFORO_OPERATOR_KEY = [guid]::NewGuid().ToString('N')
npm ci --prefix backend
npm ci --prefix frontend
npm --prefix backend run setup
npm --prefix backend run build
npm --prefix backend start
```

Para el clúster portátil preparado, usa `postgresql://aforo@127.0.0.1:55432/aforo_demo` y el [arranque local previo](../quickstart.md). Para Redis portátil, ejecuta `redis-server.exe --bind 127.0.0.1 --port 56379 --save "" --appendonly no` en su propia terminal de laboratorio. Para AFORO Web en otra terminal, fija `$env:VITE_AFORO_CORE='1'` y ejecuta `npm --prefix frontend run dev -- --host 127.0.0.1 --port 4182 --strictPort`. El proxy Web espera la API en 4310. En este cierre las instancias de medición usaron 4312 y 4313 para preservar ese puerto de la sesión previa.

### Mostrar en la exposición

1. En [Swagger](http://127.0.0.1:4310/docs), ejecutar GET catálogo dos veces. GET /metrics/cache muestra un miss con lectura SQL y después un hit. Para forzar la renovación, ejecuta `npm --prefix backend run cache:invalidate` con las mismas variables de la API.
2. En Web, elige The 1975, un sector y una entrada. Reserva, muestra el TTL, confirma un pago simulado y abre Wallet. Usa Ampliar QR. Para validar mediante API, en una terminal con la misma clave de operador ejecuta `node backend/scripts/smoke.cjs`. El nuevo intento sobre el mismo boleto devuelve admitted=false.
3. Abre [PostgreSQL](evidence/postgres-postload.txt) y señala clave primaria, bloqueo de fila, CHECK, índices y liberación atómica. Dibuja la separación entre el listado cacheado y la autorización. Muestra que la prueba de caída conservó el circuito de compra.
4. Abre [SOLID](solid.md). Explica por qué Reservations recibe SectorLookup en lugar del listado público. Muestra la fábrica de ReservationPort inyectada desde core.ts y el adaptador Redis detrás de CatalogCachePort.
5. Cierra con [rendimiento](performance.md). Redis eliminó consultas de listado caliente. La ráfaga sobre un único sector conserva el aforo y queda fuera de la meta de latencia.

### Repetir pruebas y carga

```powershell
npm run check
$env:DATABASE_URL='postgresql://aforo@127.0.0.1:55432/aforo_test'
$env:REDIS_URL='redis://127.0.0.1:56379'
npm --prefix backend test
```

Usa una base dedicada de pruebas con permisos de crear esquemas. Para medir catálogo, levanta la misma versión con la misma base `aforo_demo` en 4312 con REDIS_URL y en 4313 con REDIS_URL ausente. Instala k6 y fija K6_BIN a su ejecutable si no está en PATH.

```powershell
$env:DATABASE_URL = 'postgresql://aforo@127.0.0.1:55432/aforo_demo'
$env:AFORO_PORT = '4312'
Push-Location backend
node load/compare-catalog.cjs
node load/run.cjs
Pop-Location
```

Los scripts crean carpetas de salida con fecha. AFORO_STEPS permite elegir escalones. Para repetir la caída real con la instancia portátil dedicada, fija REDIS_URL, REDIS_CATALOG_NAMESPACE, AFORO_PORT y AFORO_OPERATOR_KEY como en la API y pasa las rutas a `backend/scripts/check-cache-failover.ps1`. Esta prueba detiene y reinicia únicamente la instancia de laboratorio en 56379.
