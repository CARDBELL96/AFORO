# Resultados A/B · Fase 028 (Oleadas P0 y P1)

**Fecha**: 2026-12-10  
**Escenario A/B local equivalente**: `aforo-perf-027` (`2× api-c` 1,5 vCPU / 1 GiB, `proxy-c` 0,5 vCPU, PostgreSQL 18, Redis 7.4), `1 000 VU`, `60 s`, `PACE_SEC=10`, `START_SPREAD_SEC=15`, `AFORO_LAB_STARTUP_SEC=20`, clon limpio de `aforo_national_test` (`stockHash: d8360d08c6764d03655a4698e3574060`).

---

## 1. Comparativa A/B medida (Baseline → Post-P0 → Post-P1 → Post-P1 con `gzip` real)

| Métrica | Baseline (`ab-baseline`) | Post-P0 (`ab-p0`) | Post-P1 sin gzip (`ab-p1`) | **Post-P1 + `gzip` real (`ab-p1-gzip`)** | Variación total |
| :--- | ---: | ---: | ---: | ---: | :---: |
| Solicitudes / RPS | `4 697` / `65,52` | `4 923` / `69,49` | `4 949` / `69,72` | **`4 955` / `69,92`** | `+6,7 %` |
| Tráfico total `data_received` (`B/req`) | `175,25 MB` (`37 311`) | `179,88 MB` (`36 538`) | `180,79 MB` (`36 530`) | **`23,56 MB` (`4 754`)** | **`-87,0 %`** |
| `read_ms p95` (global / estable) | `2 949,4 / 85,9 ms` | `32,3 / 21,3 ms` | `9,6 / 5,4 ms` | **`10,4 / 5,1 ms`** | **`-99,6 %` / `-94,1 %`** |
| `transaction_ms p95` (global / estable) | `3 826,3 / 198,4 ms` | `99,8 / 93,5 ms` | `33,1 / 22,4 ms` | **`32,8 / 18,8 ms`** | **`-99,1 %` / `-90,5 %`** |
| `catalog-published p95` | `3 609,6 ms` | `145,0 ms` | `25,1 ms` | **`32,4 ms`** | **`-99,1 %`** |
| `catalog-cache p95` | `181,4 ms` | `15,6 ms` | `4,6 ms` | **`4,8 ms`** | **`-97,4 %`** |
| Errores técnicos | `0,000 %` | `0,000 %` | `0,000 %` | **`0,000 %`** | Estable |
| Espera en pool PG (`pg_pool_wait`) | `77` | `0` | `0` | **`0`** | **`-100 %`** |
| Event Loop Lag p95 | `247,6 ms` | `44,4 ms` | `36,5 ms` | **`29,1 ms`** | **`-88,2 %`** |
| CPU pico PG / `api-c1` / `proxy-c` | `204,7 %` / `218,5 %` / `81,0 %` | `120,8 %` / `48,3 %` / `48,8 %` | `25,5 %` / `31,4 %` / `18,2 %` | **`29,5 %` / `29,6 %` / `16,7 %`** | **`-85,6 %` / `-86,5 %` / `-79,4 %`** |
| Invariantes SQL (11 comprobaciones) | `0` violaciones | `0` violaciones | `0` violaciones | **`0` violaciones** | **100 % íntegro** |

### Cierre de hallazgos Carbon (`SEC-028-01` a `SEC-028-04`)

- **`SEC-028-01`**: `RedisCatalogCache` registra `:published` por defecto al inicializarse con `:events`, garantizando invalidación conjunta desde API, CLI (`invalidateConfiguredCatalog()`), réplicas y seeders.
- **`SEC-028-02`**: `REDIS_PUBLISHED_TTL_SECONDS` validado como entero estricto en `1–60 s` al arranque en `backend/src/core.ts`.
- **`SEC-028-03`**: (a) `sendPublic()` incorpora caché acotado (LRU máx. 16 entradas) de buffers precomprimidos (`br`/`gzip`) por `ETag`, validado en carga real `ab-p1-gzip` (`-87,0 %` tráfico, `29,6 %` CPU API, `29,1 ms` lag p95); (b) en `frontend/`, `national-media.json` (`128,71 kB`), `EventDetail`, `Events`, `Legal` y `NotFound` pasaron a carga diferida real (`import()`/`React.lazy`), reduciendo la descarga inicial total de JavaScript medida en `frontend/dist/index.html` a **`395,34 kB` raw / `116,45 kB` gz** (`index-cWV0DLN0.js` `47,27 kB` gz + `react-vendor-CvlinnS5.js` `69,19 kB` gz; frente a `560,69 kB` / `137,41 kB` gz previos y `423,89 kB` / `123,06 kB` gz pre-028).
- **`SEC-028-04`**: `If-None-Match` cumple RFC 9110 (soporta listas separadas por coma y `*`), `304` expone `ETag` en `Access-Control-Expose-Headers`, y los filtros `q`/`city`/`genre` tienen tope de `120` caracteres (`400 INVALID_INPUT` si excede).

---

## 2. Cambios implementados (P0 y P1)

- **P0 — Compresión HTTP asíncrona (`backend/src/http.ts`)**: `sendPublic()` negocia `br` (calidad 4) y `gzip` (nivel 6) vía `node:zlib` asíncrono para respuestas públicas `> 1 024 B` (`GET /api/v1/catalog/events`, `GET /api/v1/catalog/published`, `GET /openapi.json`). Rutas privadas/autenticadas/mutadoras mantienen `send()` con `Cache-Control: no-store` y sin compresión (mitigación BREACH y cero caché pública de datos privados).
- **P0 — Caché Redis pública para `/catalog/published` (`backend/src/modules/catalog/application/cache-aside.ts`, `infrastructure/redis.ts`, `core.ts`)**: nueva clase hexagonal `CachedProjection<T>` con *coalescing* anti-estampida y compare-and-set sobre el mismo cliente Redis (`scope('published', 15)`), con invalidación conjunta entre réplicas al publicar/archivar/cancelar/eliminar en Studio.
- **P0 — `ETag`, `304`, `Vary` y `Cache-Control` (`backend/src/http.ts`)**: `ETag` débil (`W/"..."`), `If-None-Match` → `304 Not Modified`, `Cache-Control: public, max-age=15, stale-while-revalidate=30` y `Vary: Origin, Accept-Encoding` exclusivamente en lecturas públicas.
- **P1 — Pool PG y SQL (`backend/src/server.ts`, `backend/src/modules/reservations/infrastructure/postgres.ts`)**: `idleTimeoutMillis: 30_000` y `statement_timeout: 10_000` (sin inflar `max: 20`), reemplazo de `SELECT *` / `RETURNING *` por columnas explícitas, e inserción masiva con `UNNEST` en `initializeCapacity`.
- **P1 — Paginación/filtros compatibles y `AbortController` (`backend/src/http.ts`, `frontend/src/lib/commerce/core-client.ts`, `frontend/src/data/repository.ts`)**: parámetros opcionales `?limit=&offset=&page=&city=&genre=&q=` en `/api/v1/catalog/published` con `X-Total-Count`, `X-Limit`, `X-Offset` manteniendo compatibilidad 100 % con Web, Studio y Access; soporte `AbortSignal` en `coreRequest` y `fetchEvents`.
- **P1 — División de bundles en `frontend/vite.config.ts`**: separación de `react-vendor` (`223,09 kB` / `69,19 kB` gz) y `national-media` (`128,71 kB` / `11,40 kB` gz), reduciendo el chunk principal `index-*.js` de **`423,89 kB` (`123,06 kB` gz)** a **`208,89 kB` (`56,82 kB` gz)** preservando las 200 portadas, diseño e inmutabilidad SHA-256.

---

## 3. Regresión de los 4 componentes y estado de P2

- **AFORO Web (`npm --prefix frontend run check`)**: **`86 / 86`** pruebas aprobadas, `tsc --noEmit` limpio, `vite build` y `verify-readiness.mjs` en verde.
- **AFORO Studio (`npm --prefix studio run test`)**: **`38 / 38`** aprobadas.
- **AFORO Access (`npm run test:access`)**: **`5 / 5`** aprobadas.
- **AFORO API Core (`npm --prefix backend test`)**: **`65 / 65` pruebas aprobadas en `11 / 11` suites** (incluyendo `perf-028.test.cjs` `3/3`, `readiness.test.cjs`, `ecosystem.test.cjs`, `cache.test.cjs`, `core.test.cjs`, `identity.test.cjs`; cobertura de líneas `85,86 %`).
- **Oleada P2 (pendiente de evaluación)**: despacho asíncrono de correos/tareas no críticas vía `outbox_events` (`T10`) y traslado selectivo de Container Apps a `chilecentral` quedan pendientes de autorización explícita.
