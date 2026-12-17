<p align="center">
  <img src="apps/web/public/favicon.svg" alt="aforo" width="64" height="64" />
</p>

<h1 align="center">aforo</h1>

<p align="center">
  <strong>Plataforma integral de descubrimiento cultural, venta concurrente, emisión criptográfica y control de acceso de entradas para eventos y conciertos en vivo en el Perú.</strong>
</p>

<p align="center">
  <img alt="Arquitectura" src="https://img.shields.io/badge/Arquitectura-Monolito%20Modular%20%2B%20Hexagonal-14161b?style=flat-square" />
  <img alt="Stack" src="https://img.shields.io/badge/Stack-React%2019%20%C2%B7%20Node%2022%20%C2%B7%20PostgreSQL%2016%20%C2%B7%20Redis%207-ff5538?style=flat-square" />
  <img alt="Concurrencia" src="https://img.shields.io/badge/Lab%20Concurrencia-5.000%20req%20%C2%B7%200%20sobreventas-5ce09e?style=flat-square" />
  <img alt="Curso" src="https://img.shields.io/badge/UNSCH-IS--488%20Arquitectura%20de%20Software-d8f36a?style=flat-square" />
</p>

---

## 1. Descripción y Problemática Original

**AFORO** es el proyecto final de la asignatura **IS-488 Arquitectura de Software** (Universidad Nacional de San Cristóbal de Huamanga — UNSCH). Aborda dos ejes estructurales del ecosistema de eventos y conciertos en vivo en el Perú:

1. **Adquisición concurrente de entradas con disponibilidad limitada**: bajo ráfagas simultáneas sobre un mismo sector, las plataformas sin aislamiento transaccional estricto sufren sobreventas, inventarios negativos, cobros duplicados ante reintentos de red y reingresos con códigos QR clonados.
2. **Descubrimiento cultural y visibilidad regional (con foco en Ayacucho)**: los eventos, artistas, recintos y escenarios locales de regiones como Ayacucho (Huamanga, Huanta) y el interior del Perú carecen de visibilidad territorial estructurada y herramientas de descubrimiento modernas.

### Objetivos Arquitectónicos
- Garantizar **cero sobreventas** ($S + H \le C$), **cero inventarios negativos**, **idempotencia estricta** en pagos/reservas y **admisión única por boleto QR** firmado con **Ed25519**.
- Visibilizar eventos y recintos locales mediante **Escena Local** y el asistente conversacional flotante **AFORO Discover** (fundamentado exclusivamente en el catálogo publicado).
- Operar con un **Monolito Modular** bajo **Arquitectura Hexagonal (Puertos y Adaptadores)** que atiende a tres aplicaciones cliente especializadas desde una única API central compartida.

---

## 2. Ecosistema y Dominios Públicos

| Aplicación | Ruta en el Repo | Dominio Público | Propósito |
|---|---|---|---|
| **AFORO Web** | [`apps/web/`](apps/web/) | https://aforo.tech | Descubrimiento editorial, **Escena Local** (Ayacucho y 26 territorios), **AFORO Discover** flotante, mapa SVG de sectores, compra DEMO y **Digital Wallet** mobile-first con QR descargable. |
| **AFORO Studio** *(incluye Administrador Plus)* | [`apps/studio/`](apps/studio/) | https://studio.aforo.tech | Portal para organizadores: constructor de eventos en 8 etapas, diseñador de recintos, analítica de ventas, **AFORO Intelligence (Creative Workspace)** y rol integrado **Administrador Plus** para gobierno global. |
| **AFORO Access** | [`apps/access/`](apps/access/) | https://access.aforo.tech | PWA de control de acceso en molinetes: lectura óptica QR, verificación criptográfica **Ed25519**, admisión atómica online, rechazo de duplicados/QR externos y bitácora offline. |
| **API Core** | [`backend/`](backend/) | Azure Container Apps (`aforo-api-core`) | Monolito Modular Hexagonal (`catalog`, `reservations`, `payments`, `tickets`, `access`, `identity`), PostgreSQL 16, Redis 7, Transactional Outbox, Open Graph dinámico y adaptador Gemini. |

> **Nota sobre Administrador Plus**: es un rol integrado dentro de **AFORO Studio** (`apps/studio/`), no una cuarta aplicación independiente.

---

## 3. Arquitectura del Sistema

AFORO implementa el estilo **Monolito Modular** ([ADR-001](docs/complementos/adrs/ADR-001-seleccion-estilo-monolito-modular.md)) con **Arquitectura Hexagonal** ([ADR-002](docs/complementos/adrs/ADR-002-adopcion-arquitectura-hexagonal.md)):

```mermaid
flowchart TB
    subgraph Clientes["Aplicaciones Cliente (Vercel)"]
        WEB["AFORO Web SPA<br/>aforo.tech"]
        STU["AFORO Studio + Admin Plus<br/>studio.aforo.tech"]
        ACC["AFORO Access PWA<br/>access.aforo.tech"]
    end

    subgraph Core["API Core — Monolito Modular Hexagonal (Azure Container Apps)"]
        HTTP["Adaptadores Primarios REST / OpenAPI / OG"]
        CAT["Catalog<br/>Eventos, Escena Local, Discover"]
        RES["Reservations<br/>FOR UPDATE · TTL 600s · Tope 4"]
        PAY["Payments<br/>Idempotencia · Outbox · Sandbox"]
        TIK["Tickets<br/>Emisión · Firma Ed25519"]
        ACS["Access<br/>Admisión Atómica · Puertas"]
        IDN["Identity<br/>Sesiones HttpOnly · RBAC"]
        HTTP --> CAT & RES & PAY & TIK & ACS & IDN
    end

    subgraph Datos["Persistencia y Servicios Externos"]
        PG[("PostgreSQL 16<br/>Única Fuente de Verdad")]
        RD[("Redis 7<br/>Caché Catálogo · Cuotas")]
        GEM["Gemini API<br/>(Solo Backend)"]
        MAIL["Resend<br/>Correo Transaccional"]
    end

    WEB & STU & ACC --> HTTP
    CAT & RES & PAY & TIK & ACS & IDN --> PG
    CAT & RES --> RD
    CAT --> GEM
    IDN --> MAIL
```

- **Regla de fronteras**: los 6 módulos nunca acoplan sus adaptadores secundarios entre sí; toda colaboración inter-modular se realiza en memoria mediante fachadas explícitas (`I<Module>Facade`).
- **Integridad de inventario** ([ADR-003](docs/complementos/adrs/ADR-003-concurrencia-integridad-inventario.md)): `pg_advisory_xact_lock` + `SELECT ... FOR UPDATE` sobre `sector_inventory` + CTE atómico de liberación de reservas vencidas + restricciones `CHECK` en PostgreSQL 16.
- **Pagos e idempotencia** ([ADR-004](docs/complementos/adrs/ADR-004-idempotencia-pagos-webhooks.md)): `Idempotency-Key`, bloqueo transaccional por reserva/clave y **Transactional Outbox** (`outbox_events`).
- **Seguridad QR** ([ADR-005](docs/complementos/adrs/ADR-005-criptografia-entradas-qr.md), [ADR-006](docs/complementos/adrs/ADR-006-persistencia-operacion-offline-access.md)): firma asimétrica **Ed25519** y `INSERT INTO access_admissions ... ON CONFLICT DO NOTHING`.

---

## 4. Estructura del Monorepositorio

```text
AFORO-Fusion/
├── .agents/                  # Skills personalizadas y modelo multiagente
├── .github/workflows/        # CI (sprint2.yml: pruebas, auditoría y Docker build)
├── .specify/                 # Constitución y plantillas GitHub Spec Kit
├── apps/
│   ├── web/                  # AFORO Web SPA (React 19, Vite 6, TS)
│   ├── studio/               # AFORO Studio SPA + Admin Plus + Intelligence
│   └── access/               # AFORO Access PWA (escaneo QR Ed25519)
├── backend/                  # API Core (Node 22, TS, Monolito Modular Hexagonal, SQL)
├── docs/                     # Documentación oficial (Análisis, Arquitectura, Diseño, C4, ADRs)
├── lab/                      # Espacio experimental separado del producto
├── scripts/                  # Herramientas de desarrollo, marca, despliegue cloud y gobernanza
├── specs/                    # GitHub Spec Kit (001 a 044: specs, planes, tareas, evidencias)
├── tests/                    # Pruebas E2E Playwright de exhibición
├── Dockerfile                # Imagen multi-stage non-root de API Core
├── package.json              # Scripts raíz de orquestación (sin Nx/Turborepo)
└── playwright.config.cjs     # Configuración Playwright
```

### Separación de artefactos (Repositorio público vs. Entrega local)

| Categoría | Ubicación | Distribución | Contenido |
|---|---|---|---|
| **Producto funcional (`v1.1.1`)** | [`apps/`](apps/) y [`backend/`](backend/) | Público en GitHub | AFORO Web, AFORO Studio (+ Admin Plus), AFORO Access y API Core. |
| **Documentación técnica** | [`docs/`](docs/) | Público en GitHub | Análisis, arquitectura, diseño interno, Modelo C4 y `ADR-001` a `ADR-009`. |
| **Evidencias experimentales y SDD** | [`specs/`](specs/) (`001`–`044`) y [`lab/`](lab/) | Público en GitHub | Especificaciones, pruebas de concurrencia 5.000 req, reportes y trazabilidad. |
| **Entrega académica local** | `ENTREGA_FINAL_AFORO/01_INFORME/`, `02_VIDEO/`, `05_EVIDENCIAS/` | **Solo local** (`.gitignore`) | Informe Word/PDF (138 pág.), video académico con voz humana, grabaciones y evidencias consolidadas. |
| **Material audiovisual comercial** | `ENTREGA_FINAL_AFORO/03_PRODUCT_SHOWCASE/` | **Solo local** (`.gitignore`) | *AFORO — The Experience* (máster 4K y copia Full HD, proyecto editable, audio y control de calidad). |

---

## 5. Stack Tecnológico e Infraestructura Cloud

- **Frontend**: React 19, TypeScript 5.7, Vite 6, CSS nativo modular (`@layer`, Container Queries, `prefers-reduced-motion`), `qrcode-generator`, `jsQR`.
- **Backend**: Node.js 22, TypeScript, servidor HTTP nativo con OpenAPI/Swagger, `pg`, `redis`, `sharp`, `@node-rs/argon2`, `node:crypto` (Ed25519).
- **Infraestructura Académica Publicada**:
  - **Vercel**: `aforo.tech`, `studio.aforo.tech`, `access.aforo.tech` (re-escrituras seguras hacia API Core + Open Graph dinámico 1200×630 para los 200 eventos publicados).
  - **Azure Container Apps (`westus`)**: imagen inmutable en GHCR (`ghcr.io/cardbell96/aforo-api-core`), con revisión anterior conservada para rollback.
  - **Neon PostgreSQL 16**, **Upstash Redis 7**, **Resend** (correo) y **Google Gemini (`gemini-3.1-flash-lite`)** encapsulado exclusivamente en servidor.

---

## 6. Instalación y Ejecución Local

### Requisitos previos
- Node.js `>= 22.x` y `npm`
- Docker Desktop (para PostgreSQL 16 y Redis 7 locales en pruebas de integración y concurrencia)

### Instalación reproducible
```bash
npm ci
npm ci --prefix apps/web
npm ci --prefix apps/studio
npm ci --prefix backend
```

### Variables de entorno
Cada componente incluye su plantilla `.env.example` sin secretos reales:
- [`backend/.env.example`](backend/.env.example) (`DATABASE_URL`, `REDIS_URL`, `AFORO_SECRET`, `AFORO_OPERATOR_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`)
- [`apps/web/.env.example`](apps/web/.env.example) (`VITE_AFORO_CORE`, `VITE_AFORO_IDENTITY`, `VITE_AFORO_PUBLISHED_CATALOG`)
- [`apps/studio/.env.example`](apps/studio/.env.example) (`VITE_AFORO_STUDIO_CORE`)

### Comandos de desarrollo y verificación
```bash
# Levantar entorno local completo (PostgreSQL + Redis + API Core + 3 clientes)
npm run demo:services
node scripts/run-local.mjs

# Verificar las 4 aplicaciones (typecheck, pruebas unitarias y compilación)
npm run check:all

# Pruebas individuales por aplicación
npm run check:web          # TypeScript + 97 tests + Vite build + readiness
npm run check:studio       # 51 tests + tsc -b + Vite build
npm run check:access       # TypeScript + 5 tests (incl. jsQR) + Vite build
npm run test:backend       # Build + 79 tests de integración (requiere DATABASE_URL y REDIS_URL)
```

---

## 7. Resultados Experimentales de Concurrencia (5.000 Peticiones Simultáneas)

Los experimentos de la [Fase 039](specs/039-concurrent-capacity-validation/resultados.md) se ejecutaron en **laboratorio aislado Docker Linux** (`4` réplicas del mismo Monolito Modular API Core + `1` PostgreSQL 16 + `1` Redis 7.4, `--sysctl net.core.somaxconn=65535`) con **4 workers de carga sincronizados mediante barrera real** (`SharedArrayBuffer` / `Atomics.wait`).

| Escenario (Laboratorio Docker Linux) | Solicitudes | Éxitos (`200`) | Rechazos Comerciales (`409`) | Errores Técnicos | Throughput | p50 / p95 (ms) | Invariantes SQL (7/7) |
|---|---:|---:|---:|---:|---:|---:|---|
| **A · Lectura de catálogo (3×)** | `5.000 × 3` | `5.000` (3/3) | `0` | **`0`** | `1.051 – 1.583 req/s` | `1.939 / 2.578` (#3) | **PASS** |
| **B · 500 cupos mismo sector (3×)** | `5.000 × 3` | **`500`** (3/3) | **`4.500`** (3/3) | **`0`** | `170,5 – 179,5 req/s` | `19.334 / 26.298` (#1) | **PASS** |
| **C · 1 única entrada (3×)** | `5.000 × 3` | **`1`** (3/3) | **`4.999`** (3/3) | **`0`** | `233,7 – 285,9 req/s` | `9.866 / 15.864` (#3) | **PASS** |
| **D · Carga mixta (Cat+Res+Pag+QR)** | `5.000` | `4.000` | `1.000` | **`0`** | `626,8 req/s` | `3.008 / 6.823` | **PASS** |
| **E · Carga sostenida 15 s (200 flujos)** | `13.345` | `10.818` | `2.527` | **`0`** | `861,0 req/s` | `4,81 / 1.296` | **PASS** |

- **Auditoría SQL directa en PostgreSQL 16**: `0` sobreventas, `0` inventarios negativos, `0` desfases en `active_holds_count`/`sold_count`, `0` pagos duplicados, emisión `1:1` exacta y admisión única por boleto QR.
- **Reporte HTML interactivo para sustentación**: [`specs/039-concurrent-capacity-validation/reporte-5000.html`](specs/039-concurrent-capacity-validation/reporte-5000.html).
- **Reproducción del experimento**: ejecutar `specs/039-concurrent-capacity-validation/run-5000-linux.cjs` en contenedor Docker Linux conectado a la red local de PostgreSQL 16 + Redis 7 (ver instrucciones exactas en [`specs/039-concurrent-capacity-validation/resultados.md`](specs/039-concurrent-capacity-validation/resultados.md)).

---

## 8. Limitaciones y Transparencia Académica

En estricto cumplimiento del **Principio IV (Honestidad Técnica)** de la [Constitution](.specify/memory/constitution.md):
1. **Laboratorio vs Producción Pública**: la capacidad de 5.000 peticiones simultáneas se validó en **laboratorio Docker Linux** con 4 réplicas locales; el despliegue público académico (`Azure Consumption` 1 réplica + `Neon/Upstash Free`) está dimensionado para demostración académica y **no** debe someterse a pruebas de saturación.
2. **Latencia bajo contención extrema sobre un único registro**: cuando 5.000 transacciones compiten por la misma fila `sector_inventory` bajo bloqueo pesimista `SELECT ... FOR UPDATE`, PostgreSQL garantiza 0 sobreventas a costa de colas de latencia (`p95 ~16–27 s` en 5.000 simultáneas sobre 1 solo sector).
3. **Modo DEMO / Sandbox**: los pagos y el catálogo de 200 eventos (incluyendo eventos de Ayacucho/Huanta) son de carácter académico/DEMO; no procesan cobros reales ni se afirma impacto comercial medido.
4. **IA Generativa**: `gemini-3.1-flash-lite` genera texto/JSON estructurado (descubrimiento y dirección artística declarativa); no genera fotografías sintéticas.

---

## 9. Documentación, ADRs, C4 y Evaluación Académica

- **Índice maestro de documentación**: [`docs/README.md`](docs/README.md)
- **Constitución del proyecto**: [`.specify/memory/constitution.md`](.specify/memory/constitution.md)
- **Decisiones Arquitectónicas (`ADR-001` a `ADR-009`)**: [`docs/complementos/adrs/`](docs/complementos/adrs/)
- **Modelo C4 (Niveles 1 a 4)**: [`docs/04-modelo-c4/`](docs/04-modelo-c4/) y diagramas en [`docs/diagramas-exportados/`](docs/diagramas-exportados/)
- **Cierre académico y matriz de trazabilidad**: [`specs/038-final-academic-validation/cierre-academico.md`](specs/038-final-academic-validation/cierre-academico.md) y [`matriz-trazabilidad.md`](specs/038-final-academic-validation/matriz-trazabilidad.md)
- **Expediente de entrega y release `v1.1.1` (Fase 040)**: [`specs/040-repository-release-readiness/resultados.md`](specs/040-repository-release-readiness/resultados.md)
- **Consolidación documental, audiovisual y sincronización final (Fases 041–044)**:
  - Informe final académico: [`specs/041-academic-report/resultados.md`](specs/041-academic-report/resultados.md) *(entregable DOCX/PDF conservado localmente en `ENTREGA_FINAL_AFORO/01_INFORME/`)*
  - Video académico: [`specs/042-video-academico/evidencia.md`](specs/042-video-academico/evidencia.md) *(entregable MP4 y locución conservados localmente en `ENTREGA_FINAL_AFORO/02_VIDEO/`)*
  - Product Showcase: [`specs/043-product-showcase/evidencia.md`](specs/043-product-showcase/evidencia.md) *(máster 4K/FHD conservado localmente en `ENTREGA_FINAL_AFORO/03_PRODUCT_SHOWCASE/`)*
  - Reorganización definitiva y política de publicación: [`specs/044-final-repository-cleanup/resultados.md`](specs/044-final-repository-cleanup/resultados.md)

### Procedimiento rápido de evaluación académica
1. Explorar https://aforo.tech (cartelera de 200 eventos, `/escena-local` filtrando **Ayacucho**, asistente flotante **Discover** en esquina inferior derecha, compra DEMO y **Wallet** móvil/escritorio).
2. Revisar https://studio.aforo.tech (**Creative Workspace** con Gemini, constructor de 8 etapas y **Administrador Plus**) y https://access.aforo.tech (admisión QR Ed25519 y rechazo de duplicados).
3. Abrir [`specs/039-concurrent-capacity-validation/reporte-5000.html`](specs/039-concurrent-capacity-validation/reporte-5000.html) y [`specs/038-final-academic-validation/evidencias/cp01-visual/cp01-demo.webm`](specs/038-final-academic-validation/evidencias/cp01-visual/cp01-demo.webm) para auditar la evidencia experimental de concurrencia.
4. Ejecutar localmente `npm run check:all` y `npm run test:backend` (con Docker PostgreSQL + Redis) para reproducir la verificación automatizada.
