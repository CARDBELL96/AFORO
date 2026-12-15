# Resultados Experimentales · Spec Kit 039 (5.000 Peticiones Simultáneas)

- **Fecha**: 2026-12-15 (`2026-12-15T15:16Z`)
- **Rama**: `dev` (sin commits, pushes ni merges)
- **Veredicto**: **CUMPLIDO EN LABORATORIO AISLADO (`0` errores técnicos, `0` sobreventas, `7/7` invariantes SQL en todas las corridas de 5.000 solicitudes simultáneas)**

---

## 1. Diagnóstico Experimental de `CP-04` (Causa Raíz de los `684 NETWORK_ERROR`)

Se reprodujo `CP-04` (`1.000` solicitudes simultáneas sobre `100` cupos) con instrumentación completa en [`diagnose-cp04.cjs`](diagnose-cp04.cjs) ([`evidencias/diagnose-cp04.json`](evidencias/diagnose-cp04.json)) comparando `fetch` (`undici`) y `node:http` (`maxSockets: 1024`) sobre Windows 11 host:

| Variante Cliente (Host Windows) | Enviadas | Recibidas por API Core | Nunca llegaron al servidor | Error Exacto del OS | `200 OK` | `409` | `eventLoopP99` | `maxPoolWaiting` |
|---|---:|---:|---:|---|---:|---:|---:|---:|
| `fetch()` (undici default) | `1.000` | `282` | `718` | `connect ECONNREFUSED 127.0.0.1` | `100` | `182` | `29.29 ms` | `262` |
| `node:http` (`maxSockets: 1024`) | `1.000` | `232` | `768` | `connect ECONNREFUSED 127.0.0.1` | `100` | `132` | `36.08 ms` | `212` |

### Hallazgo Comprobado
1. **Cuello de botella principal de red (Sistema Operativo Host)**: Windows Workstation recorta el parámetro TCP `SOMAXCONN` de Winsock a **`200`** conexiones pendientes por socket de escucha (incluso pasando `backlog: 4096`), provocando `ECONNREFUSED` en ~75 % de las conexiones simultáneas **antes de alcanzar API Core o PostgreSQL**. Ninguna petición que ingresó al servidor produjo error `500` ni corrupción.
2. **Cuello de botella secundario en aplicación (retención de lock `FOR UPDATE`)**: en `backend/src/modules/reservations/application/facade.ts` y `infrastructure/postgres.ts`, `hold()` realizaba 2 round-trips secuenciales en `lockBuyer`, consultaba `catalog.sector` dentro del lock `FOR UPDATE` y ejecutaba `releaseExpired` + `ownedQuantity` incluso cuando el sector ya estaba agotado.

---

## 2. Optimizaciones Aplicadas (Preservando Monolito Modular + Hexagonal + PostgreSQL)

1. **Optimización quirúrgica de aplicación** (`backend/src/modules/reservations/`):
   - [`postgres.ts`](../../backend/src/modules/reservations/infrastructure/postgres.ts): `lockBuyer` consolidado en **1 único round-trip SQL** (`SELECT pg_advisory_xact_lock(...), pg_advisory_xact_lock(...)`).
   - [`facade.ts`](../../backend/src/modules/reservations/application/facade.ts): consulta de `catalog.sector` movida **antes** de `lockSector` (`FOR UPDATE`), `releaseExpired` ejecutado solo cuando `sold + held + qty > capacity && held > 0`, y cortocircuito inmediato de `SECTOR_CAPACITY_EXCEEDED` sin consultar `ownedQuantity` cuando el sector ya no tiene aforo.
   - Regresión verificada: **`79/79` pruebas (`13/13` suites)** pasando (`84.14 %` líneas).
2. **Arquitectura de laboratorio Linux Docker (`run-5000-linux.cjs`)**:
   - **Entorno**: Docker Linux WSL2 (`linux 6.6.87.2-microsoft-standard-WSL2 x64`, `8` CPUs, `7.67 GB` RAM, `Node v22.24.0`), `--sysctl net.core.somaxconn=65535 --ulimit nofile=65535:65535`.
   - **Escalamiento horizontal del mismo Monolito Modular**: **4 réplicas independientes** de `API Core` (puertos `4101–4104`, `pool max=20` por réplica = `80` conexiones totales) compartiendo la única instancia de **PostgreSQL 16** (`postgres:5432/aforo_test`) y **Redis 7.4** (`redis:6379`).
   - **Generador distribuido con barrera real**: **4 workers `worker_threads`** sincronizados mediante `SharedArrayBuffer` + `Atomics.wait`/`Atomics.notify` y `http.Agent({ keepAlive: true, maxSockets: 2048 })`.

---

## 3. Validación Progresiva (`100` → `5.000` Solicitudes Simultáneas)

Evidencia bruta en [`evidencias/benchmark-5000-report.json`](evidencias/benchmark-5000-report.json):

| Nivel | Cupo | Enviadas / Recibidas | `200 OK` | `409` Comercial | Errores Técnicos | Dispersión TX / RX (ms) | Duración (ms) | Throughput (req/s) | p50 / p95 / p99 (ms) | SQL 7/7 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `100` | `10` | `100 / 100` | `10` | `90` | **`0`** | `143 / 683` | `4.204` | `23.79` | `3802 / 4079 / 4121` | **PASS** |
| `500` | `50` | `500 / 500` | `50` | `450` | **`0`** | `337 / 1052` | `3.761` | `132.94` | `2606 / 3375 / 3407` | **PASS** |
| `1.000` | `100` | `1000 / 1000` | `100` | `900` | **`0`** | `126 / 936` | `6.450` | `155.03` | `4608 / 6157 / 6298` | **PASS** |
| `2.500` | `250` | `2500 / 2500` | `250` | `2.250` | **`0`** | `902 / 1386` | `15.003` | `166.64` | `10639 / 13864 / 14036` | **PASS** |
| `5.000` | `500` | `5000 / 5000` | `500` | `4.500` | **`0`** | `1325 / 2874` | `33.668` | `148.51` | `22442 / 31600 / 32625` | **PASS** |

---

## 4. Escenarios Obligatorios (`A`–`E`, con 3 Repeticiones en `A`, `B` y `C`)

### Escenario A — 5.000 Lecturas Concurrentes de Catálogo (Redis + gzip, 3×)
| Corrida | Recibidas | `200 OK` | Errores Técnicos | TX / RX Spread (ms) | Duración (ms) | Throughput (req/s) | p50 / p95 / p99 (ms) | `poolW` | RSS 4 réplicas |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **#1** | `5.000` | `5.000` | **`0`** | `1145 / 3422` | `4.757` | `1.050.98` | `2594 / 3725 / 3866` | `0` | `648.5 MB` |
| **#2** | `5.000` | `5.000` | **`0`** | `680 / 2148` | `3.575` | `1.398.53` | `2229 / 2720 / 2826` | `0` | `655.5 MB` |
| **#3** | `5.000` | `5.000` | **`0`** | `635 / 1933` | `3.159` | **`1.582.66`** | `1939 / 2578 / 2704` | `0` | `659.4 MB` |

### Escenario B — 5.000 Reservas Concurrentes sobre 500 Entradas (3×)
| Corrida | Recibidas | `200 OK` (meta `500`) | `409` Comercial (meta `4.500`) | Errores Técnicos | TX / RX Spread (ms) | Duración (ms) | Throughput (req/s) | p50 / p95 / p99 (ms) | `elP99` | SQL 7/7 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **#1** | `5.000` | **`500`** | **`4.500`** | **`0`** | `712 / 1326` | `27.848` | `179.54` | `19334 / 26298 / 26816` | `32.29 ms` | **PASS** |
| **#2** | `5.000` | **`500`** | **`4.500`** | **`0`** | `1136 / 1661` | `28.793` | `173.65` | `19991 / 27060 / 27504` | `29.21 ms` | **PASS** |
| **#3** | `5.000` | **`500`** | **`4.500`** | **`0`** | `989 / 1146` | `29.325` | `170.50` | `19543 / 27857 / 28389` | `35.29 ms` | **PASS** |

### Escenario C — 5.000 Reservas Concurrentes sobre 1 Única Entrada (3×)
| Corrida | Recibidas | `200 OK` (meta `1`) | `409` Comercial (meta `4.999`) | Errores Técnicos | TX / RX Spread (ms) | Duración (ms) | Throughput (req/s) | p50 / p95 / p99 (ms) | `elP99` | SQL 7/7 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **#1** | `5.000` | **`1`** | **`4.999`** | **`0`** | `1237 / 1957` | `18.927` | `264.18` | `10414 / 17327 / 17691` | `35.78 ms` | **PASS** |
| **#2** | `5.000` | **`1`** | **`4.999`** | **`0`** | `803 / 1441` | `21.397` | `233.68` | `10791 / 19606 / 20327` | `44.47 ms` | **PASS** |
| **#3** | `5.000` | **`1`** | **`4.999`** | **`0`** | `1264 / 1527` | `17.486` | **`285.94`** | `9866 / 15864 / 16166` | `39.45 ms` | **PASS** |

### Escenario D (5.000 Mixtas) y Escenario E (Carga Sostenida 15 s)
- **Escenario D** (`3.500` catálogo + `1.200` reservas sobre `200` cupos + `200` pagos DEMO + `100` escaneos QR Ed25519): **`5.000/5.000`** contabilizadas (`4.000` `200 OK`, `1.000` `409`, **`0` errores técnicos**), `626.78 req/s`, `p50 = 3.01 s`, `p95 = 6.82 s`, `SQL 7/7 PASS`.
- **Escenario E** (`15 s`, `200` flujos concurrentes sostenidos: 80 % catálogo / 20 % reservas sobre `300` cupos): **`13.345` solicitudes**, `10.818` `200 OK` + `2.527` `409`, **`0` errores técnicos**, **`861.01 req/s`**, **`p50 = 4.81 ms`**, `p95 = 1.296 ms`, `elP99 = 25.30 ms`, `SQL 7/7 PASS`.

---

## 5. Auditoría SQL de Integridad y Distinción Laboratorio vs Producción

- **Auditoría SQL final tras las >58.000 solicitudes de la suite**:
  - `oversoldSectors = 0`, `negativeInventorySectors = 0`, `holdsCountMismatch = 0`, `soldCountMismatch = 0`, `duplicatePaymentsPerReservation = 0`, `confirmedQtyVsIssuedTickets = true`, `duplicateAdmissionsPerTicket = 0`, `admissionsVsAdmittedAttempts = true`.
- **Laboratorio vs Producción (Transparencia Obligatoria)**:
  - Las cifras anteriores corresponden a **laboratorio aislado en Docker Linux** (`4` réplicas locales de API Core + PostgreSQL 16 + Redis 7 en red local, sin latencia WAN).
  - La instancia académica actual en **Azure Container Apps (`Consumption`) + Neon Free + Upstash Free** opera con `1` réplica base y límites de plan gratuito adecuados para demostración académica, **no** para absorber picos sostenidos de 5.000 conexiones simultáneas sin escalar réplicas ni PgBouncer.
  - Para replicar esta capacidad en nube comercial ante un lanzamiento real (sin cambiar el Monolito Modular): `4` réplicas Azure Container Apps (`1 vCPU / 2 GB` c/u, ~USD 45–65/mes en modo autoscale), PostgreSQL Flexible Server con PgBouncer (`Standard_D2s_v3`, ~USD 95/mes) y Redis gestionado (~USD 15–30/mes).

---

## 6. Reporte Visual y Balance de Archivos
- **Reporte HTML interactivo para el docente**: [`reporte-5000.html`](reporte-5000.html)
- **Modificados (aplicación)**: [`backend/src/modules/reservations/infrastructure/postgres.ts`](../../backend/src/modules/reservations/infrastructure/postgres.ts), [`backend/src/modules/reservations/application/facade.ts`](../../backend/src/modules/reservations/application/facade.ts).
- **Creados (Spec Kit 039)**: `specs/039-concurrent-capacity-validation/{spec.md,plan.md,tasks.md,resultados.md,reporte-5000.html,diagnose-cp04.cjs,replica-server.cjs,worker-load.cjs,run-5000-linux.cjs}` y `evidencias/{diagnose-cp04.json,benchmark-5000-report.json}`.
