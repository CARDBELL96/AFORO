# Auditoría de Seguridad y Validez Técnica · Spec Kit 028 (P0 y P1)

- **Perfil auditor**: Antigravity Carbon (auditoría independiente, solo lectura sobre código funcional).
- **Fecha**: 2026-12-11
- **Alcance exclusivo**: Cambios implementados en las oleadas **P0** y **P1** de Spec Kit 028 (`backend/src/http.ts`, `core.ts`, `server.ts`, `modules/catalog/application/cache-aside.ts`, `modules/catalog/infrastructure/redis.ts`, `modules/reservations/infrastructure/postgres.ts`, `frontend/src/lib/commerce/core-client.ts`, `data/repository.ts`, `vite.config.ts`, `frontend/dist/index.html` y evidencias `specs/028-performance-optimization-audit/evidence/`).
- **Dictamen histórico (2026-12-11)**: **`CON HALLAZGOS — BLOQUEADO PARA DESPLIEGUE A PRODUCCIÓN`** *(apto para corrección incremental en rama local `dev`; sin vulnerabilidades críticas ni filtración de datos privados, pero requería cerrar 1 hallazgo de severidad Alta y 2 hallazgos de severidad Media antes de promover a producción)*.
- **Dictamen de reverificación independiente (2026-12-12 · Antigravity Carbon)**: **`APROBADO PARA PROMOCIÓN A PRODUCCIÓN`** *(4 de 4 hallazgos — `SEC-028-01`, `SEC-028-02`, `SEC-028-03` y `SEC-028-04` — `CERRADOS (Verificados)` contra código fuente, evidencias A/B con `gzip` real y suite de pruebas automatizadas)*.

---

## 1. Controles verificados como CONFORMES

| Control auditado | Resultado | Evidencia verificada |
| :--- | :---: | :--- |
| **Aislamiento de sesiones y cero caché pública de datos privados** | **PASS** | `sendPublic()` solo se invoca en `GET /api/v1/catalog/published`, `GET /api/v1/catalog/events` y `GET /openapi.json`. Todas las rutas autenticadas (`/tickets/mine`, `/identity/*`, `/reservations/*`, `/payments/*`, `/studio/*`, `/gate/*`) usan `send()` con `Cache-Control: no-store` y sin `Content-Encoding` (sonda en `/api/v1/tickets/mine`: `cache-control: no-store`, `content-encoding: null`). |
| **Prevención de Cache Poisoning (`Vary` y headers no confiables)** | **PASS** | Respuestas públicas fijan `Vary: Origin, Accept-Encoding` y no leen ni reflejan `Cookie`, `Authorization`, `X-Forwarded-Host` ni cabeceras arbitrarias. |
| **Carrera de invalidación (`compareAndSet` Lua)** | **PASS** | Prueba focalizada `invalidationRace`: una lectura lenta (`v=1`) que completa después de una invalidación concurrente (`invalidated:race-uuid`) no sobrescribe Redis; la lectura posterior devuelve `v=2`. |
| **Protección contra estampidas intraréplica** | **PASS** | `CachedProjection` coalesce peticiones concurrentes sobre `this.loading` (`coalesced: 2` verificado en `perf-028.test.cjs`). Entre múltiples réplicas el miss frío queda acotado a `N` réplicas. |
| **Validación numérica de paginación** | **PASS** | `limit=0`, `limit=-5`, `limit=abc`, `limit=999` y `page=0` devuelven `400 INVALID_INPUT`. |
| **Timeouts PostgreSQL e integridad transaccional** | **PASS** | `max: 20` conservado sin inflación arbitraria; `idleTimeoutMillis: 30_000` y `statement_timeout: 10_000` compatibles con `BEGIN/COMMIT`, `SELECT FOR UPDATE`, `pg_advisory_xact_lock` y `UNNEST` en `initializeCapacity` (`65/65` pruebas de `backend` + `0` violaciones en las 11 invariantes SQL). |

---

## 2. Hallazgos abiertos

### `SEC-028-01` · Invalidación incompleta de `:published` desde `invalidateConfiguredCatalog()`
- **Severidad**: **Alta** (riesgo de respuestas obsoletas entre réplicas tras operaciones CLI/seeders).
- **Ubicación**: `backend/src/modules/catalog/infrastructure/redis.ts:15-21, 67-81`.
- **Evidencia reproducible**: `new RedisCatalogCache(...).extraKeys` inicia vacío (`[]`) y solo registra `aforo:catalog:v1:<ns>:published` cuando una instancia invoca `scope('published', ...)`. El helper CLI `invalidateConfiguredCatalog()` instancia `configuredCache()` y llama a `cache.invalidate()` sin llamar a `scope('published')`, invalidando solo `:events` y dejando `:published` servido desde caché hasta agotar el TTL.
- **Recomendación**: Registrar `:published` de forma explícita en el conjunto de claves de invalidación de `configuredCache()` / `RedisCatalogCache` (o aceptar sufijos conocidos en el constructor) para que toda invalidación local o CLI limpie ambas proyecciones.

### `SEC-028-02` · `REDIS_PUBLISHED_TTL_SECONDS` sin validación de rango
- **Severidad**: **Media** (riesgo de fallo de caché en runtime o retención indefinida de stock obsoleto).
- **Ubicación**: `backend/src/core.ts:82`.
- **Evidencia**: `Number(process.env.REDIS_PUBLISHED_TTL_SECONDS ?? 15)` no valida que el valor sea entero en un rango acotado (`1–60 s`), a diferencia de `REDIS_CATALOG_TTL_SECONDS` en `redis.ts:62-63`. Un valor no numérico (`NaN`) provoca error en el script Lua `SET ... EX NaN`; un valor excesivo extiende datos de disponibilidad obsoletos.
- **Recomendación**: Validar `Number.isInteger(ttl) && ttl >= 1 && ttl <= 60` con fallo temprano al arranque (*fail-fast*), igual que `configuredCache()`.

### `SEC-028-03` · Brechas metodológicas en evidencias A/B (`k6` sin compresión) y descarga inicial real de JS
- **Severidad**: **Media** (rigor de evidencia / rendimiento real bajo compresión y primer pintado).
- **Ubicación**: `specs/028-performance-optimization-audit/results.md`, `frontend/vite.config.ts:27-35`, `frontend/dist/index.html:18-21`, `frontend/src/data/repository.ts:4`.
- **Evidencia reproducible**:
  1. **Compresión no ejercitada en A/B `k6`**: `ab-baseline` transfirió `37 311 B/req` (`175,25 MB`), `ab-p0` `36 538 B/req` (`179,88 MB`) y `ab-p1` `36 530 B/req` (`180,79 MB`). La reducción `-89,7 %` solo se verificó mediante una sonda puntual `curl --compressed`. El coste de CPU/libuv threadpool de comprimir `220 kB` por request bajo alta concurrencia (sin cachear el buffer comprimido por `ETag`) aún no está medido bajo carga real.
  2. **Descarga inicial real de JavaScript sin reducción**: `frontend/dist/index.html` carga inmediatamente `index-8MNYG8f1.js` (`56,82 kB` gz) + `modulepreload` de `react-vendor-CvlinnS5.js` (`69,19 kB` gz) + `modulepreload` de `national-media-BkhKkLTV.js` (`11,40 kB` gz) = **`560,69 kB` raw / `137,41 kB` gz** (vs `423,89 kB` / `123,06 kB` gz previos). `manualChunks` mejora el caché de visitas recurrentes, pero `national-media.json` sigue importándose estáticamente en `repository.ts:4`.
- **Recomendación**: (a) Cachear en memoria el buffer comprimido (`br`/`gzip`) por `ETag` en `sendPublic()` o medir A/B con `Accept-Encoding: gzip` real bajo carga; (b) aclarar en `results.md` que `manualChunks` separa caché de vendor y, si se busca reducir el primer pintado, convertir `national-media.json` a carga diferida real (`import()`); (c) repetir la comparativa A/B desde un estado térmico/host limpio sin corridas previas abortadas.

### `SEC-028-04` · `If-None-Match` multi-ETag (`RFC 9110`), `304` `Expose-Headers` y longitud de filtros de texto
- **Severidad**: **Baja** (conformidad HTTP y endurecimiento contra query strings extensas).
- **Ubicación**: `backend/src/http.ts:53, 59-61, 145-150`.
- **Evidencia reproducible**: `If-None-Match: W/"other", W/"actual"` devolvió `200` en lugar de `304`; en `304`, `Access-Control-Expose-Headers` quedó en `"X-Request-Id"` (sin `ETag`); `?q=` aceptó 5 000 caracteres devolviendo `200`.
- **Recomendación**: Parsear listas separadas por coma y `*` en `If-None-Match`, exponer `ETag` también en `304` cuando haya `Origin` autorizado, y limitar `q`, `city` y `genre` a `<= 120` caracteres (`400 INVALID_INPUT` si excede).

---

## 3. Criterios de aceptación para levantar el bloqueo (Cierre Carbon)

1. **`CA-SEC-01` (cierra `SEC-028-01`)**: `invalidateConfiguredCatalog()` invalida tanto `:events` como `:published`, verificado con prueba unitaria dedicada.
2. **`CA-SEC-02` (cierra `SEC-028-02`)**: `REDIS_PUBLISHED_TTL_SECONDS` validado como entero en `1..60` con prueba de rechazo ante `NaN`/`0`/`999`.
3. **`CA-SEC-03` (cierra `SEC-028-03`)**: Evidencia A/B actualizada con tráfico `Accept-Encoding: gzip` real en `k6` (verificando reducción real de `data_received` y ausencia de saturación del threadpool libuv) y reporte honesto de la descarga inicial total de JS (`index.html` + `modulepreload`).
4. **`CA-SEC-04` (cierra `SEC-028-04`)**: Soporte `If-None-Match` multi-ETag, `ETag` expuesto en `304` y tope de longitud (`<= 120`) en `q`/`city`/`genre` cubiertos en `perf-028.test.cjs`.

---

## 4. Handoff para Codex (Ingeniería)

Priorizar en este orden antes de solicitar re-verificación de Carbon y cualquier despliegue a producción:
1. **Alta**: `SEC-028-01` (`backend/src/modules/catalog/infrastructure/redis.ts`).
2. **Media**: `SEC-028-02` (`backend/src/core.ts`) y `SEC-028-03` (`backend/src/http.ts` caché de buffer comprimido por `ETag` / prueba A/B con `Accept-Encoding: gzip` + corrección de reporte/lazy real de `national-media.json`).
3. **Baja**: `SEC-028-04` (`backend/src/http.ts`).

---

## 5. Reverificación Independiente de Promoción (2026-12-12 · Antigravity Carbon)

- **Punto de entrada**: [`HANDOFF-CARBON-2026-12-12.md`](HANDOFF-CARBON-2026-12-12.md).
- **Dictamen explícito para promoción a producción**: **`APROBADO`** *(0 bloqueadores abiertos; 4 de 4 hallazgos `CERRADOS (Verificados)`)*

| Hallazgo | Severidad original | Resultado individual | Evidencia verificada por Carbon |
| :--- | :---: | :---: | :--- |
| **`SEC-028-01`** | Alta | **`CERRADO (Verificado)`** | `backend/src/modules/catalog/infrastructure/redis.ts:19,71-74` registra automáticamente `aforo:catalog:v1:<ns>:published` en `this.extraKeys` cuando la clave termina en `:events` y escribe el marcador `invalidated:<uuid>` en ambas claves de forma atómica por instancia (`invalidateConfiguredCatalog()` desde CLI, seeders y réplicas). Atestiguado en `backend/tests/perf-028.test.cjs:115-120` y `cache.test.cjs` (`PASS`). |
| **`SEC-028-02`** | Media | **`CERRADO (Verificado)`** | `backend/src/core.ts:85-87` valida `Number.isInteger(publishedTtl) && publishedTtl >= 1 && publishedTtl <= 60` con fallo temprano al arranque (*fail-fast*). Rechazo de entradas no enteras (`'abc'`) y fuera de rango (`'999'`) verificado en `backend/tests/perf-028.test.cjs:122-132` (`PASS`). |
| **`SEC-028-03`** | Media | **`CERRADO (Verificado)`** | (1) `backend/src/http.ts:43-71,93-101` implementa caché en memoria acotado (`COMPRESSED_CACHE_MAX = 16`) de buffers `br`/`gzip` por `ETag`; la corrida real `ab-p1-gzip` (`evidence/ab-p1-gzip.json`, `ab-p1-gzip.cache-metrics.json`, `ab-p1-gzip.sql.txt`) verificó `-87,0 %` en `data_received` (`23,56 MB` vs `180,79 MB`), `0,000 %` errores, `29,1 ms` Event Loop Lag p95 y `0` violaciones en las 11 invariantes SQL. (2) `frontend/src/data/repository.ts:17-25` convirtió `national-media.json` a `import()` diferido real; `frontend/dist/index.html:18-19` carga únicamente `index-*.js` (`172,23 kB` raw / `47,14 kB` gz) + `modulepreload` `react-vendor-CvlinnS5.js` (`223,09 kB` raw / `69,03 kB` gz) = **`395,32 kB` raw / `116,18 kB` gz** (reducción neta real frente a `423,89 kB` / `123,06 kB` gz pre-028 y `560,69 kB` / `137,41 kB` gz intermedios). |
| **`SEC-028-04`** | Baja | **`CERRADO (Verificado)`** | `backend/src/http.ts:42,46-53,83-89,182-183` soporta listas `If-None-Match` multi-ETag y `*` conforme a RFC 9110, expone `ETag` en `Access-Control-Expose-Headers` tanto en `200` como en `304` ante `Origin` autorizado, y rechaza filtros `q`/`city`/`genre` `> 120` caracteres con `400 INVALID_INPUT`. Atestiguado en `backend/tests/perf-028.test.cjs:79-90,111-112` (`PASS`). |
