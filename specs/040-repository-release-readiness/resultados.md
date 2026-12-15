# Resultados — Spec Kit 040: Reorganización Profesional y Preparación de Entrega Definitiva

- **Fase**: `040-repository-release-readiness`
- **Fecha de cierre**: 2026-12-15
- **Rama activa**: `dev` (sin commits, pushes ni merges automáticos; pendiente de autorización expresa)
- **Estado**: **COMPLETADA Y VERIFICADA EN PRODUCCIÓN**

---

## 1. Resumen ejecutivo

Se reorganizó profesionalmente el monorepositorio AFORO agrupando los tres clientes web independientes bajo `apps/` (`apps/web/`, `apps/studio/`, `apps/access/`), conservando `backend/` como API Core monolito modular hexagonal y `lab/` separado del producto. Se limpió la raíz de archivos temporales, se auditó la seguridad del workspace y del historial Git (`0` secretos reales expuestos), se auditaron y endurecieron atómicamente las optimizaciones de concurrencia de la Fase 039, se revalidó el requisito de **5.000 peticiones simultáneas** sobre la imagen candidata final `aforo-api-core:v1.1.1`, se resolvió la brecha de pruebas de `AFORO Access` (`5/5` passing), se renovaron `README.md` y `docs/README.md`, y se publicó la versión candidata final en **Azure Container Apps** y **Vercel**, verificando en vivo los tres dominios públicos.

---

## 2. Comparación de estructura del repositorio (antes vs. después)

| Área | Antes (pre-040) | Después (040) | Estado |
| --- | --- | --- | --- |
| Portal público Web | `frontend/` | `apps/web/` | Migrado y verificado (`97/97` tests) |
| Consola de organizadores y Admin Plus | `studio/` | `apps/studio/` | Migrado y verificado (`51/51` tests) |
| Escáner QR de admisión | `access/` | `apps/access/` | Migrado y verificado (`5/5` tests — resuelve pendiente de Fase 038) |
| API Core (Monolito Modular Hexagonal) | `backend/` | `backend/` | Conservado y endurecido (`v1.1.1`, `79/79` tests) |
| Documentación académica e índice | `docs/01..04`, `complementos/`, `diagramas-exportados/` sin índice maestro; `AFORO_CONTEXTO_ACTUAL.md` suelto en raíz | `docs/README.md` + `docs/academic/AFORO_CONTEXTO_SPRINT01_HISTORICO.md` + preservación íntegra de `docs/01..04`, `complementos/` y `diagramas-exportados/` | Organizado con trazabilidad histórica intacta |
| Residuos locales en raíz y backend | `debug.log`, `dist/` huérfano, 5 archivos `backend/.env.identity-*` | Eliminados del working tree; `.gitignore` y `.dockerignore` depurados | Limpio |
| Scripts y herramientas | `scripts/`, `lab/`, `tests/`, `.github/`, `.specify/`, `.agents/` | Conservados y actualizados a `apps/` | Sin referencias activas rotas |

---

## 3. Auditoría y endurecimiento de concurrencia (Fase 039 → Fase 040)

### 3.1 Hallazgo auditado y corrección aplicada

En la auditoría de `backend/src/modules/reservations/infrastructure/postgres.ts` y `backend/src/modules/reservations/application/facade.ts` se comprobó que `catalog(db).sector(...)` (lectura de precio y estado del sector) se ejecutaba antes de adquirir `SELECT ... FOR UPDATE` en `sector_inventory`. Bajo concurrencia extrema con edición simultánea de precios o cierre de sector, esa ventana podía permitir leer una versión previa al lock.

**Corrección aplicada en `backend/src/modules/reservations/application/facade.ts`**:
- Se adquiere primero `repo.lockSector(...)` (`SELECT ... FOR UPDATE` sobre `sector_inventory`).
- Si el sector no tiene cupo disponible (`soldCount + activeHoldsCount + qty > capacity`), se retorna `409 SECTOR_CAPACITY_EXCEEDED` inmediatamente dentro del lock sin realizar lecturas redundantes a `catalog` ni a `ownedQuantity`.
- Únicamente cuando existe cupo disponible, se consulta `this.catalog(db).sector(...)` (precio/estado vigente) y `repo.ownedQuantity(...)` **dentro de la misma transacción protegida por el lock**, preservando estrictamente las fronteras modulares hexagonales (cero joins SQL entre módulos).

### 3.2 Aclaración metodológica sobre el diagnóstico TCP de Fase 039

Las fallas `NETWORK_ERROR` reproducidas en Fase 038 y diagnosticadas en Fase 039 correspondieron a la configuración de la estación de trabajo **Windows 11 Desktop** empleada en el experimento (límite efectivo de cola de sockets Winsock `SOMAXCONN=200` en loopback local y límite de puertos efímeros). Esta observación **no se generaliza a todas las configuraciones de Windows Server** ni a despliegues balanceados detrás de reverse proxies/gateways dedicados.

### 3.3 Revalidación de 5.000 peticiones simultáneas sobre `aforo-api-core:v1.1.1`

Ejecutada el `2026-12-15` directamente dentro del contenedor `aforo-api-core:v1.1.1` (4 réplicas API Core, pool `max=20` por réplica, 4 `worker_threads` con barrera `SharedArrayBuffer` + `Atomics`, PostgreSQL 16 + Redis 7 en red Docker Linux aislada, `--sysctl net.core.somaxconn=65535 --ulimit nofile=65535:65535`). Evidencia en [`evidencias/concurrency-v111-verify.json`](evidencias/concurrency-v111-verify.json).

| Escenario (v1.1.1) | Solicitudes | Recibidas servidor | Dispersión TX / RX | HTTP 200 | 409 (`SECTOR_CAPACITY_EXCEEDED`) | Errores técnicos | Throughput | p50 | p95 | p99 | Invariantes SQL |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **A** — 5.000 lecturas catálogo | 5.000 | 5.000 | 377 ms / 745 ms | **5.000** | 0 | **0** | 2.415,89 req/s | 1.453 ms | 1.791 ms | 1.836 ms | N/A |
| **B** — 5.000 reservas / 500 cupos | 5.000 | 5.000 | 278 ms / 743 ms | **500** | **4.500** | **0** | 471,94 req/s | 6.752 ms | 10.002 ms | 10.253 ms | **7/7 PASS** |
| **C** — 5.000 reservas / 1 cupo | 5.000 | 5.000 | 262 ms / 444 ms | **1** | **4.999** | **0** | 702,21 req/s | 3.639 ms | 6.680 ms | 6.839 ms | **7/7 PASS** |

**Nota transparente sobre latencias y capacidad**:
- Las latencias de cola (`p95 = 10,0 s` en Escenario B y `6,68 s` en Escenario C) reflejan la serialización estricta exigida por `SELECT ... FOR UPDATE` sobre una única fila caliente (`sector_inventory`) cuando 5.000 transacciones compiten simultáneamente, priorizando consistencia fuerte (`0` sobreventas) sobre baja latencia.
- Estas cifras corresponden a **capacidad demostrada en laboratorio Docker Linux (4 réplicas)** y **no deben equipararse** a la capacidad del despliegue académico público (réplica acotada en Azure Container Apps + planes gratuitos de Neon PostgreSQL y Upstash Redis).
- Se conservan íntegros `specs/039-concurrent-capacity-validation/reporte-5000.html`, sus métricas originales (con 3 repeticiones de A, B y C) y los scripts reproducibles.

---

## 4. Resultados completos de pruebas y validaciones (post-reorganización)

| Suite / Verificación | Comando ejecutado | Resultado | Detalle |
| --- | --- | --- | --- |
| **AFORO Web** (unitarias + regresión + TS + build + readiness) | `npm run check:web` | **PASS (97/97)** | `tsc --noEmit`, `node --test`, `vite build` (`index-DePWEfJG.js` = `48,14 kB` gzip; `FloatingDiscoverWidget` lazy = `6,43 kB` gzip) |
| **AFORO Studio** (unitarias + TS + build) | `npm run check:studio` | **PASS (51/51)** | `tsc -b`, `node --test`, `vite build` (`index-CoV0G5UU.js` = `81,26 kB` gzip) |
| **AFORO Access** (unitarias + `jsQR` + TS + build) | `npm run check:access` | **PASS (5/5)** | Resuelve pendiente de Fase 038 (`index-8ed_FHKQ.js` = `9,78 kB` gzip; `jsQR` = `47,46 kB` gzip) |
| **API Core Backend** (integración real PG16 + Redis7 + Jest) | `npm --prefix backend test` | **PASS (13/13 suites, 79/79 tests)** | Cobertura global: `84,14%` líneas, `87,92%` funciones (`98,18%` líneas en `reservations/application/facade.ts`, `100%` en `reservations/domain/rules.ts` e `infrastructure/postgres.ts`) |
| **Gobernanza de checkpoints** | `node --test scripts/governance/checkpoint.test.cjs` | **PASS (5/5)** | Flujo de persistencia, bloqueo y reanudación |
| **Compilación Docker `v1.1.1`** | `docker build --tag ghcr.io/cardbell96/aforo-api-core:v1.1.1 .` | **PASS** | Usuario no-root `uid=1000(node)`, `dist/server.js`, `schema.sql`, `migrations/`, `apps/web/public/img` (`218` archivos en `national-024`) |
| **Revalidación 5.000 reqs (`v1.1.1`)** | `verify-5000-release-candidate.cjs` en Linux Docker | **PASS (A/B/C + 7/7 SQL)** | `0` errores técnicos, `0` sobreventas |
| **Auditoría de dependencias (`--omit=dev`)** | `npm audit --omit=dev` (`backend`, `apps/web`, `apps/studio`) | **PASS (0 vulnerabilidades)** | `0` info, `0` low, `0` moderate, `0` high, `0` critical en los 3 paquetes (`evidencias/audit-*.json`) |
| **Auditoría de secretos (workspace + historial Git)** | Escaneo de patrones + `git log --all` | **PASS (0 secretos reales)** | Solo `.env.example` versionados y cadenas locales de laboratorio Docker `postgres:5432/aforo_test` |
| **Smoke E2E Playwright en producción** | `playwright-prod-smoke-040.cjs` | **PASS (3/3 dominios, 0 errores JS)** | Evidencia en `evidencias/playwright-prod-smoke-040.json` |

**Total pruebas automatizadas ejecutadas en Fase 040**: `97 (Web) + 51 (Studio) + 5 (Access) + 79 (Backend) + 5 (Gobernanza) = 237/237 PASS` (`0` fallos).

---

## 5. Publicación y verificación en producción

### 5.1 Versiones y digests publicados

| Componente | Destino | Versión / ID | Digest / Referencia | Rollback preservado |
| --- | --- | --- | --- | --- |
| **API Core** | GHCR + Azure Container Apps (`rg-aforo/aforo-api-core`) | `v1.1.1` (`provisioningState: Succeeded`, `Healthy`) | `ghcr.io/cardbell96/aforo-api-core@sha256:9cf1fd538f4131fa5a6344905e5349fdf36d4aa44182b15fa0121bacfc326878` | `v1.1.0` (`sha256:eea39a885fae06cb994aed5bb3250df64ff3c04f35a6291d8e24fb4126765f2f`) |
| **AFORO Web** | Vercel (`cardbell/aforo-web`) | `dpl_A2EpabjJdMFk2cppr5B7NeEieCxf` (`READY`) | `https://aforo.tech` (`200` imágenes OG generadas, `220` slugs) | `dpl_29wbwa43qQ24wymYwuLsAQxnMvsr` |
| **AFORO Studio** | Vercel (`cardbell/aforo-studio`) | `dpl_CPGeM4ZEG8p6PDMp9jj8bbfYWtSr` (`READY`) | `https://studio.aforo.tech` | `dpl_qcHUAm8Pbb8ZDUgxUNCzpfXzphWJ` |
| **AFORO Access** | Vercel (`cardbell/aforo-access`) | `dpl_DcggiWA8v5gJsp8UJtcoVUeaohuD` (`READY`) | `https://access.aforo.tech` | `dpl_gks4tHKtxsZnCr8Vtoo2xTVZXWqz` |

> **Nota sobre directorios raíz en Vercel**: Se inspeccionaron los 3 proyectos (`prj_pZY18YvRnA9AU8gqlFW0F2twNGBX`, `prj_NhoqkpXAkaisLdzPg31W5ZJA6QjJ`, `prj_d5NDOtEIof9sdKIFYUke3GKvaDGy`). Ninguno está enlazado a builds automáticos por Git (`Git Repository: Not connected`, `Root Directory: .`); los tres despliegan artefactos precompilados (`vercel deploy --prebuilt --prod`) generados por `scripts/cloud/Stage-AforoVercel.ps1`, el cual fue actualizado a `apps/web`, `apps/studio` y `apps/access`.

### 5.2 Verificación directa en vivo (`evidencias/prod-verification-040.json` y `evidencias/playwright-prod-smoke-040.json`)

- **`API Core /health`**: `HTTP 200` (`{"service":"aforo-api-core","mode":"academic-demo"}`).
- **Catálogo público**: `HTTP 200`, **200 eventos publicados**, **9 con referencia directa a Ayacucho**.
- **Discover generativo (`/api/v1/catalog/discover/status`)**: `HTTP 200`, `mode: "generative"`, `maxQueryLength: 400`, `maxHistoryTurns: 6`.
- **Social Sharing / Open Graph (`https://aforo.tech/eventos/los-vaguens`)**: `HTTP 200` sin JavaScript con `og:title`, `og:image`, `twitter:card`, `canonical`; `https://aforo.tech/og/eventos/los-vaguens.jpg` devuelve `HTTP 200 image/jpeg` (`31.139` bytes).
- **Seguridad Access (`/api/v1/access/validate-entry` sin token)**: `HTTP 401`.
- **Playwright en vivo**:
  - `https://aforo.tech`: `hasDiscoverLauncher: true`, `hasAyacuchoInLocalScene: true`, `hasLosVaguensDetail: true`, `0` errores de página.
  - `https://studio.aforo.tech`: renderizado íntegro con identidad Studio, `0` errores de página.
  - `https://access.aforo.tech`: renderizado íntegro en viewport móvil (`390×844`) con identidad Access, `0` errores de página.

---

## 6. Impacto arquitectónico (ADR y C4)

La reorganización física de `frontend/`, `studio/` y `access/` hacia `apps/` **no modifica** el estilo arquitectónico (Monolito Modular), ni el enfoque interno (Arquitectura Hexagonal con puertos y adaptadores), ni los límites entre módulos, ni la fuente de verdad transaccional (PostgreSQL 16). Por consiguiente, **no corresponde alterar ADR ni diagramas C4 existentes**, preservando la trazabilidad histórica solicitada en la Constitución.

---

## 7. Bloqueadores, limitaciones reales y pendientes de versionar

1. **Git**: Todos los cambios de la Fase 040 permanecen sin confirmar en la rama local `dev` por política explícita de no ejecutar `git commit`, `git push` ni `git merge` sin autorización del usuario.
2. **Pagos y entorno cloud**: Las pasarelas operan en modo `[DEMO / SIMULADO]` sin cargos reales; los límites de capacidad pública en Neon/Upstash/Azure académicos son inferiores al clúster Docker Linux de 4 réplicas usado en la prueba de 5.000 peticiones.
3. **Dependencia del despliegue Vercel**: Al desplegar mediante artefactos precompilados (`--prebuilt`), cualquier futura conexión de auto-deploy desde Git deberá configurar explícitamente `Root Directory` en `apps/web`, `apps/studio` y `apps/access`.
