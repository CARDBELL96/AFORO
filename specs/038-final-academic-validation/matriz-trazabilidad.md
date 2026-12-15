# Matriz de Trazabilidad Final · Spec Kit 038 (AFORO)

- **Fecha de cierre**: 2026-12-15
- **Asignatura**: IS-488 Arquitectura de Software (UNSCH)
- **Referencia histórica preservada**: [`docs/complementos/09-matriz-trazabilidad.md`](../../docs/complementos/09-matriz-trazabilidad.md) (`v1.1.0`, 2026-10-21 — sin alteración retrospectiva)

> **Nota de Honestidad Técnica (Principio IV)**: En octubre de 2026 (`v1.1.0`), `AFORO Studio`, `AFORO Access` y `API Core Backend` se encontraban en estado `[DISEÑO PROPUESTO]`. La presente matriz contrasta fielmente aquellos requisitos originales con su estado verificado al cierre de la Fase 038, distinguiendo siempre el procesamiento financiero **DEMO/académico** (sin cobros reales de producción) de las capacidades transaccionales y criptográficas realmente ejecutadas.

---

## 1. Trazabilidad por Ejes Fundacionales

| Eje Académico | Objetivos / Requisitos Originales | Implementación Verificada | Evidencia Experimental (Fase 038) | Estado Final |
| :--- | :--- | :--- | :--- | :--- |
| **Eje 1: Adquisición concurrente con disponibilidad limitada e integridad transaccional** | `RF-WEB-12`, `RF-COR-02..05`, `RF-COR-07`, `RN-01..08`, `RNF-PE-05`, `RNF-RE-02`, `RNF-SE-01..02`, `EAC-02..06`, `ADR-003..005` | `backend/src/modules/reservations/infrastructure/postgres.ts` (`SELECT ... FOR UPDATE`, `pg_advisory_xact_lock`, CTE expiración), `payments/infrastructure/postgres.ts` (idempotencia + Outbox), `tickets/` (firma Ed25519), `access/infrastructure/postgres.ts` (`ON CONFLICT DO NOTHING`) | `CP-01` a `CP-08` en [`concurrency-038-report.json`](evidencias/concurrency-038-report.json) (`7/7` invariantes SQL = `0` sobreventas, `0` negativos, `0` duplicados, `1` admisión/QR); evidencia visual [`cp01-visual/`](evidencias/cp01-visual/); `backend` `79/79` tests (`84.13%` líneas) | **VERIFICADO** *(pagos en modo académico DEMO)* |
| **Eje 2: Descubrimiento y visibilidad regional (Ayacucho y Escena Local)** | `RF-WEB-01..05`, `RNF-US-01..03`, `ADR-009` | `frontend/src/pages/LocalScenePage.tsx`, `frontend/src/pages/Events.tsx`, `frontend/src/components/FloatingDiscover.tsx`, `FloatingDiscoverWidget.tsx`, `backend/src/modules/catalog/` (`/api/v1/catalog/published`, `/api/v1/catalog/discover`) | [`ayacucho-regional-report.json`](evidencias/ayacucho-regional/ayacucho-regional-report.json) (`200` eventos publicados, `9` en Ayacucho/Huanta, Discover `mode: "generative"` con enlace `Explorar Escena Local · Ayacucho`); `frontend` `97/97` tests | **VERIFICADO** *(cartelera DEMO/académica; sin afirmación de impacto comercial real)* |

---

## 2. Matriz Detallada Requisitos → Arquitectura → Código → Pruebas

| ID | Requisito / Escenario Original | Mecanismo Real Implementado | Evidencia / Prueba Automatizada | Cumplimiento |
| :--- | :--- | :--- | :--- | :--- |
| **RF-WEB-01..09** | Catálogo, filtros, búsqueda `/`, ficha editorial, mapa interactivo de sectores, tope 4 entradas, carrito sincronizado | `frontend/src/pages/{Home,Events,EventDetail,LocalScenePage}.tsx`, `VenueStageMap.tsx`, `CartDrawer.tsx`, `lib/store.tsx` | `npm run check` (`97/97` tests, regresión US1 CSS, `verify-readiness.mjs`) | **Cumplido** |
| **RF-WEB-10 / 11** | Billetera digital «Mis Entradas» + transparencia DEMO | `DigitalTicket.tsx`, `TicketsModal.tsx`, `lib/commerce/qr.ts` (mobile-first 036.1 + `jsQR` scan en SVG descargado) | `wallet-experience.test.ts`, `verify-mobile-wallet-036-1.cjs` (`8` resoluciones Chromium + `5` WebKit) | **Cumplido** |
| **RF-WEB-12 / RF-COR-02** | Reserva temporal con TTL 600 s y prevención de sobreventa (`EAC-02`, `RN-01..04`) | `PgReservations.lockBuyer` (`pg_advisory_xact_lock`) + `lockSector` (`SELECT ... FOR UPDATE`) + `sector_inventory` `CHECK` constraints | `CP-01..04` (`0` sobreventas hasta 1000 req concurrentes), `core.test.cjs` | **Cumplido** *(saturación de sockets en CP-04 documentada)* |
| **RF-COR-03** | Liberación determinista de reservas expiradas (`EAC-03`) | CTE atómico `UPDATE reservations SET status='EXPIRED' ... RETURNING quantity` en `PgReservations.releaseExpired` + barrido `core.maintain()` cada 2 s | `CP-06` (`15/15` liberadas por 5 workers concurrentes sin doble decremento, `15/15` re-reservables) | **Cumplido** |
| **RF-WEB-13 / RF-COR-04** | Pagos idempotentes y tolerancia a reintentos (`EAC-04`, `RN-05`) | `PgPayments.lock` (`pg_advisory_xact_lock`) + `UNIQUE` por `idempotency_key`/`reservation_id` + `outbox_events` transaccional + adaptador Mercado Pago Sandbox | `CP-05` (`25/25` reintentos concurrentes → `1` orden, `1` pago, `1` outbox), `mercado-pago-order.test.cjs` | **Cumplido (Modo DEMO/Sandbox)** |
| **RF-COR-05 / RNF-SE-01** | Emisión atómica y firma asimétrica QR (`ADR-005`) | Firma criptográfica **Ed25519** (`backend/src/modules/tickets/`), verificación de integridad y rechazo de tokens alterados | `core.test.cjs` (alteración de firma → `422 INVALID_TICKET`), `wallet-experience.test.ts` (`jsQR`) | **Cumplido** |
| **RF-ACC-01..06 / RF-COR-07** | Control de acceso en puerta, prevención de reingreso (`EAC-05..06`, `RNF-PE-06 < 350 ms`) | `PgAdmissions.admit`: `FOR SHARE` en asignación + `pg_advisory_xact_lock('scan:'+attemptId)` + `INSERT INTO access_admissions ... ON CONFLICT DO NOTHING` | `CP-07` (`20` escaneos simultáneos → `1` admitido, `19` rechazados, `p95 = 143.40 ms < 350 ms`); `verify-access-prod.cjs` en `https://access.aforo.tech` | **Cumplido** *(modo offline sujeto a reconciliación CAP documentada)* |
| **RF-STU-01..06** | Gestión de organizadores, eventos, recintos, fases, taquilla e Intelligence | `studio/src/` (Builder 8 etapas, VenueDesigner, SalesAnalytics, Admin Plus, Creative Workspace 036) | `npm --prefix studio test` (`51/51` tests), `verify-prod-036.cjs` en `https://studio.aforo.tech` | **Cumplido** |
| **RNF-MA-01 / 02** | Monolito modular + Arquitectura Hexagonal (`ADR-001`, `ADR-002`) | 6 módulos delimitados (`catalog`, `reservations`, `payments`, `tickets`, `access`, `identity`) con capas `domain/`, `application/`, `infrastructure/` | `ecosystem.test.cjs`, `studio-access-authorization.test.cjs`, auditoría de código | **Cumplido** |
| **SEC-028-01..04** | Caché Redis, TTL validado, compresión `br`/`gzip`, `If-None-Match` RFC 9110 | `backend/src/modules/catalog/infrastructure/redis.ts`, `backend/src/core.ts`, `backend/src/http.ts` | `perf-028.test.cjs`, `cache.test.cjs` (`PASS`), dictamen Carbon `APROBADO` | **Cerrado (Verificado)** |
