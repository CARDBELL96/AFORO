# Resultados Experimentales y Consolidación Técnica · Spec Kit 038

- **Fecha de ejecución**: 2026-12-15 (`2026-12-15T14:41Z` – `14:55Z`)
- **Rama**: `dev` (sin commits, pushes ni merges automáticos)

---

## 1. Estado Final del Sistema (Producción y Entorno Local)

### 1.1 Verificación en Vivo de Producción
| Servicio / Dominio | Estado HTTP | Latencia Sonda | Despliegue / Versión Activa |
|---|---:|---:|---|
| **AFORO Web** (`https://aforo.tech`) | `200 OK` | `503 ms` | `dpl_29wbwa43qQ24wymYwuLsAQxnMvsr` (Fase 037 · Floating Discover + Wallet 036.1) |
| **AFORO Studio** (`https://studio.aforo.tech`) | `200 OK` | `366 ms` | `dpl_qcHUAm8Pbb8ZDUgxUNCzpfXzphWJ` (Fase 036 · Creative Workspace) |
| **AFORO Access** (`https://access.aforo.tech`) | `200 OK` | `643 ms` | `dpl_gks4tHKtxsZnCr8Vtoo2xTVZXWqz` (Fase 035 · Admisión QR Ed25519) |
| **API Core** (`aforo-api-core...azurecontainerapps.io/health`) | `200 OK` | `709 ms` | `v1.1.0` (`sha256:eea39a885fae06cb994aed5bb3250df64ff3c04f35a6291d8e24fb4126765f2f`, modo `academic-demo`) |
| **Catálogo Publicado** (`https://aforo.tech/api/v1/catalog/published`) | `200 OK` | `1441 ms` | **`200` eventos publicados intactos** |

### 1.2 Suites Automatizadas Consolidadas
| Componente | Comando Ejecutado | Pruebas | Cobertura / Resultado |
|---|---|---:|---|
| **API Core (`backend/`)** | `npm --prefix backend test` (PostgreSQL 16 + Redis 7 reales) | **`79/79` (`13/13` suites)** | `0` fallos · `84.13 %` líneas (`100 %` en `reservations/domain/rules.ts`, `payments/application/facade.ts`, `tickets/infrastructure/postgres.ts`, `access/infrastructure/postgres.ts`) |
| **AFORO Web (`frontend/`)** | `npm run check` (`tsc`, `node --test`, `vite build`, `verify-readiness`) | **`97/97`** | `0` fallos · `index-DePWEfJG.js = 48.14 kB` gzip (`FloatingDiscoverWidget` lazy `6.43 kB` gzip) |
| **AFORO Studio (`studio/`)** | `npm --prefix studio run build && npm --prefix studio test` | **`51/51`** | `0` fallos · `index.js = 81.26 kB` gzip |
| **Seguridad `SEC-028-01..04`** | Verificado en `perf-028.test.cjs` y `cache.test.cjs` | **`4/4` cerrados** | Sin migraciones pendientes ni bloqueadores abiertos |

---

## 2. Validación Experimental de Concurrencia (`CP-01` a `CP-08`)

### 2.1 Condiciones Experimentales (Infraestructura Aislada)
- **Host**: `win32 x64`, `8` CPUs, `15.84 GB` RAM, `Node.js v22.20.0`.
- **PostgreSQL 16**: contenedor Docker local `aforo-closure-local-postgres-1` (`127.0.0.1:55432`, esquema aislado `exp038_619ec2248f92`, pool `max=20`, `statement_timeout=15000ms`).
- **Redis 7**: contenedor Docker local `aforo-closure-local-redis-1` (`127.0.0.1:56379`).
- **Sincronización**: barrera real `createBarrier()` (`Promise.all` con preparación previa de tokens de sesión y disparo simultáneo en una única microtarea contra `httpServer` real, `backlog=4096`).
- **Evidencia bruta**: [`evidencias/concurrency-038-report.json`](evidencias/concurrency-038-report.json) y script reproducible [`run-concurrency-038.cjs`](run-concurrency-038.cjs).

### 2.2 Tabla de Resultados Experimentales
| Escenario | Descripción | Solicitudes | Éxitos (`200`) | Rechazos Comerciales Esperados | Errores Técnicos | Throughput (req/s) | p50 (ms) | p95 (ms) | p99 (ms) | Duración (ms) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **CP-01** | 2 compradores → 1 entrada | `2` | `1` | `1` (`409 SECTOR_CAPACITY_EXCEEDED`) | `0` | `25.66` | `66.45` | `76.29` | `76.29` | `78` |
| **CP-02** | 10 compradores → 1 entrada | `10` | `1` | `9` (`409 SECTOR_CAPACITY_EXCEEDED`) | `0` | `46.76` | `161.37` | `211.28` | `211.28` | `214` |
| **CP-03** | 100 compradores → 10 entradas | `100` | `10` | `90` (`409 SECTOR_CAPACITY_EXCEEDED`) | `0` | `73.10` | `772.25` | `1291.43` | `1328.79` | `1368` |
| **CP-04** | 1000 compradores → 100 entradas (1 pulso) | `1000` | `100` | `216` (`409 SECTOR_CAPACITY_EXCEEDED`) | `684` (`NETWORK_ERROR` cliente)* | `187.90` | `799.02` | `4797.36` | `5159.03` | `5322` |
| **CP-05** | 25 reintentos concurrentes de pago DEMO | `25` | `25` (`1` orden / `1` boleto) | `0` | `0` | `48.70` | `341.11` | `498.77` | `508.60` | `513` |
| **CP-06** | Expiración 15 reservas (5 workers) + re-reserva | `15 + 15` | `15` liberadas / `15` re-reservadas | `0` | `0` | — | — | — | — | `722` |
| **CP-07** | 20 escaneos simultáneos del mismo QR Ed25519 | `20` | `1` (`admitted: true`) | `19` (`admitted: false`) | `0` | `136.55` | `140.37` | `143.40` | `143.69` | `146` |
| **CP-08** | Carga sostenida 5 s (25 workers: lecturas + holds) | `701` | `451` lecturas + `25` holds | `225` (`409`) | `0` | `131.34` | `12.26` | `708.78` | `840.11` | `5337` |

*\*Nota transparente sobre `CP-04`: Al disparar 1000 sockets TCP simultáneos desde un único proceso Node (`undici`) en loopback Windows contra una sola réplica con pool PostgreSQL `max=20`, exactamente `100` reservas tuvieron éxito (`active_holds_count = 100 === capacity`, **`0` sobreventas**), `216` recibieron `409 SECTOR_CAPACITY_EXCEEDED` y `684` fallaron en el cliente HTTP (`NETWORK_ERROR`) por saturación de sockets/cola. No hubo ningún error `500` ni corrupción de datos, evidenciando honestamente tanto la integridad inviolable bajo contención extrema como el límite de concurrencia de una réplica única con `pool max=20`.*

### 2.3 Auditoría SQL Directa en PostgreSQL (7/7 Invariantes = `PASS`)
| Invariante SQL Verificada | Resultado Medido | Estado |
|---|---:|---|
| Sectores con sobreventa (`sold_count + active_holds_count > capacity`) | `0` | **PASS** |
| Sectores con inventario negativo (`sold_count < 0 OR active_holds_count < 0`) | `0` | **PASS** |
| Desfase `active_holds_count` vs suma de `reservations PENDING_PAYMENT` | `0` | **PASS** |
| Desfase `sold_count` vs suma de `reservations CONFIRMED` | `0` | **PASS** |
| Pagos duplicados por reserva (`GROUP BY reservation_id HAVING count(*) > 1`) | `0` | **PASS** |
| Consistencia boletos emitidos vs `quantity` confirmada (`1 === 1`) | `consistent: true` | **PASS** |
| Admisiones duplicadas por boleto (`access_admissions` y `access_attempts`) | `0` (`1 === 1`) | **PASS** |

### 2.4 Mecanismos Reales Auditados en el Código Fuente
- **Reservas** (`backend/src/modules/reservations/infrastructure/postgres.ts`): `pg_advisory_xact_lock` sobre `hold-key:<buyer>:<key>` y `buyer-event:<buyer>:<event>` + `SELECT ... FROM sector_inventory ... FOR UPDATE` + CTE atómico de expiración + `CHECK` constraints de aforo en `schema.sql`.
- **Pagos y Outbox** (`backend/src/modules/payments/infrastructure/postgres.ts`): `pg_advisory_xact_lock` sobre `payment-key` y `payment-reservation` + inserción transaccional en `payments` y `outbox_events` + consumo idempotente con `SELECT ... FROM outbox_events WHERE id=$1 FOR UPDATE`.
- **Admisión QR** (`backend/src/modules/access/infrastructure/postgres.ts`): verificación Ed25519 + `FOR SHARE` en `access_gate_assignments` + `pg_advisory_xact_lock('scan:<attemptId>')` + `INSERT INTO access_admissions(ticket_id) VALUES ($1) ON CONFLICT DO NOTHING`.

---

## 3. Evidencia Visual `CP-01` y Validación Regional de Ayacucho

- **Demostración visual `CP-01`** ([`evidencias/cp01-visual/`](evidencias/cp01-visual/)):
  - Comprador A (`200 OK`, boleto DEMO emitido vía Yape, QR/firma enmascarados) vs Comprador B (`409 SECTOR_CAPACITY_EXCEEDED`), inventario final `capacity=1, sold_count=1, active_holds_count=0`, `oversold=0, negative=0, payments=1, tickets=1`.
  - Artefactos generados: `cp01-01-initial.png`, `cp01-02-result.png`, `cp01-demo.webm` y `cp01-visual-summary.json`.
- **Descubrimiento regional — Ayacucho** ([`evidencias/ayacucho-regional/ayacucho-regional-report.json`](evidencias/ayacucho-regional/ayacucho-regional-report.json)):
  - Verificado en vivo en `https://aforo.tech`: `200` eventos publicados en catálogo, `9` eventos de Ayacucho/Huanta, navegación operativa en `/escena-local`, `/eventos?city=Ayacucho` y ficha comercial, y consulta real en **Floating Discover** (`"Conciertos y eventos culturales en Ayacucho"` → `HTTP 200`, `mode: "generative"`, `6` recomendaciones y enlace directo `Explorar Escena Local · Ayacucho`).
  - Capturas: `ayacucho-escena-local-1440.png`, `ayacucho-eventos-1440.png`, `ayacucho-discover-1440.png`.
  - Todos los eventos son parte de la cartelera académica/DEMO publicada; no se afirma impacto comercial o social empírico no medido.
