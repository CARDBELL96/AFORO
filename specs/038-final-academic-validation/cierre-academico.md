# Expediente de Cierre Académico — AFORO (IS-488 Arquitectura de Software · UNSCH)

- **Proyecto**: AFORO — Plataforma integral de descubrimiento, compra, emisión y validación de entradas para eventos y conciertos en vivo en el Perú
- **Asignatura**: IS-488 Arquitectura de Software (Universidad Nacional de San Cristóbal de Huamanga)
- **Docente**: Ing. Lizbeth Jaico Quispe
- **Fecha de cierre experimental**: 2026-12-15
- **Especificación de cierre**: `specs/038-final-academic-validation/`

---

## 1. Problemática y Objetivos Originales
La problemática formulada en la fase de análisis del sistema (`docs/01-analisis-de-sistema/`, octubre 2026) identificó dos deficiencias centrales en el ecosistema de eventos en vivo en el Perú, con especial énfasis en regiones fuera de Lima como **Ayacucho**:
1. **Integridad bajo alta contención en la venta de entradas**: la competencia simultánea por cupos limitados suele provocar sobreventas, reservas fantasma, cobros duplicados por reintentos de red y reingresos con códigos QR clonados.
2. **Baja visibilidad y descubrimiento regional**: los eventos, artistas, recintos y escenarios culturales locales (como Ayacucho/Huamanga y Huanta) carecen de una plataforma estructurada de descubrimiento territorial y experiencia editorial de calidad.

El objetivo arquitectónico del proyecto fue diseñar, implementar y validar experimentalmente un sistema de software capaz de garantizar invariantes transaccionales estrictos sin renunciar a la simplicidad operativa ni a una experiencia de descubrimiento moderna.

---

## 2. Arquitectura Implementada y Decisiones Justificadas (ADR-001 a ADR-009)
AFORO preservó íntegramente sus decisiones arquitectónicas ratificadas:
- **Monolito Modular (`ADR-001`)**: `API Core` encapsula 6 módulos de dominio delimitados (`catalog`, `reservations`, `payments`, `tickets`, `access`, `identity`) comunicados en memoria mediante fachadas explícitas (`I<Module>Facade`), evitando la sobrecarga operativa y de transacciones distribuidas propia de microservicios.
- **Arquitectura Hexagonal (`ADR-002`)**: separación estricta entre `domain/` (reglas puras), `application/` (casos de uso y puertos) e `infrastructure/` (adaptadores primarios REST y secundarios PostgreSQL, Redis, Gemini, Resend y Mercado Pago Sandbox).
- **Integridad de Inventario (`ADR-003`)**: PostgreSQL 16 como única fuente de verdad transaccional mediante `SELECT ... FOR UPDATE`, `pg_advisory_xact_lock`, CTE atómico de expiración (TTL `600 s`) y restricciones `CHECK`.
- **Idempotencia y Transactional Outbox (`ADR-004`)**: claves `Idempotency-Key`, bloqueo por reserva/clave y despacho garantizado en `outbox_events`.
- **Criptografía Asimétrica Ed25519 (`ADR-005`) y Operación Offline (`ADR-006`)**: firma asimétrica de boletos QR verificable en AFORO Access con unicidad atómica online (`ON CONFLICT DO NOTHING`) y bitácora de reconciliación offline (asumiendo explícitamente el compromiso CAP inter-puerta).
- **Despliegue Académico (`ADR-007`), Dominios (`ADR-008`) e IA Generativa / Open Graph (`ADR-009`)**: `aforo.tech`, `studio.aforo.tech`, `access.aforo.tech` en Vercel y `aforo-api-core:v1.1.0` en Azure Container Apps, con Gemini (`gemini-3.1-flash-lite`) encapsulado únicamente en backend para **AFORO Intelligence** (Studio) y **AFORO Discover** (Web flotante).

---

## 3. Tecnologías y Despliegue
- **Frontend (3 aplicaciones SPA)**: React 19, TypeScript, Vite 6, CSS modular nativo, `qrcode-generator`, `jsQR`, desplegadas en **Vercel** (`aforo.tech`, `studio.aforo.tech`, `access.aforo.tech`).
- **Backend (`API Core v1.1.0`)**: Node.js 22, TypeScript, HTTP nativo con OpenAPI/Swagger, `pg`, Redis, Ed25519 (`node:crypto`), Gemini API, desplegado en **Azure Container Apps** (`westus`, imagen GHCR con digest verificado).
- **Persistencia**: PostgreSQL 16 (Neon en producción; Docker local en experimentos aislados) y Redis 7 (Upstash en producción; Docker local en experimentos aislados).

---

## 4. Metodología de Evaluación Experimental
Para evitar confundir concurrencia real con peticiones secuenciales rápidas y no afectar la infraestructura en producción, los escenarios **`CP-01` a `CP-08`** se ejecutaron sobre un entorno aislado local (PostgreSQL 16 + Redis 7 + API Core HTTP real sobre esquema efímero) utilizando **barreras de sincronización** (`createBarrier()` + `Promise.all`) y auditoría SQL posterior sobre 7 invariantes de integridad. La validación funcional, visual, responsive y regional se ejecutó con **Playwright** en Chromium y WebKit, y las pruebas unitarias/integración mediante `jest` y `node --test`.

---

## 5. Síntesis de Resultados (Concurrencia, Funcionales y de Calidad)
- **Integridad Transaccional (`CP-01` a `CP-08`)**: **`0` sobreventas**, **`0` inventarios negativos**, **`0` pagos o emisiones duplicadas**, **`15/15` reservas expiradas recuperadas** concurrentemente, y **`1/20` admisión única por QR Ed25519** (`p95 = 143.40 ms`, cumpliendo `RNF-PE-06 < 350 ms`). En carga sostenida (`CP-08`, `701` solicitudes en `5.3 s`), `0` errores técnicos y `p50 = 12.26 ms`.
- **Calidad de Código y Pruebas**: `227/227` pruebas automatizadas pasando (`79` backend con `84.13%` líneas + `97` Web + `51` Studio), `0` errores de TypeScript y `4/4` hallazgos `SEC-028-01..04` cerrados y verificados.
- **Experiencia y Rendimiento Web**: `index-DePWEfJG.js = 48.14 kB` gzip (`FloatingDiscoverWidget` lazy `6.43 kB` gzip cargado solo al abrir), Wallet móvil verificado en `8` resoluciones (`320`–`1440 px`) y Floating Discover en `8` resoluciones (`320`–`1920 px`) en Chromium y WebKit con `0` recortes.
- **Descubrimiento Regional (Ayacucho)**: `200` eventos publicados en catálogo (`9` en Ayacucho/Huanta), Escena Local operativa y Floating Discover respondiendo en modo `generative` real con enlace directo a Ayacucho.

---

## 6. Limitaciones Honestas y Conclusiones Sustentadas
1. **Límite de saturación en ráfaga extrema (`CP-04`, 1000 sockets simultáneos)**: sobre una sola réplica con `pool max=20` en loopback Windows, las 100 entradas se asignaron con `0` sobreventa y `216` rechazos `409`, pero `684` solicitudes sufrieron `NETWORK_ERROR` en el cliente por saturación de cola/sockets. Esto demuestra que el bloqueo pesimista preserva la integridad incluso bajo colapso, pero alcanzar la meta de diseño `RNF-PE-05` (`1500–2500 req/s` sin rechazos de red) requeriría escalado horizontal controlado, PgBouncer y cola de admisión en picos masivos.
2. **Modo de pago académico (`DEMO` / Sandbox)**: los flujos de compra y webhooks se validan en modo demostración/sandbox sin procesar transacciones financieras reales ni habilitar facturación comercial.
3. **Datos regionales académicos**: la cartelera de 200 eventos y las fichas de Ayacucho corresponden a datos académicos de demostración; no se atribuye impacto comercial ni social real medido.
4. **Capacidad generativa visual**: `gemini-3.1-flash-lite` genera texto/JSON estructurado (dirección artística y descubrimiento), no fotografías sintéticas; Studio lo explicita de forma transparente.

**Conclusión**: El ecosistema AFORO demuestra experimentalmente que un **Monolito Modular con Arquitectura Hexagonal** respaldado por **PostgreSQL transaccional** satisface rigurosamente los invariantes críticos de venta de entradas bajo concurrencia real, integrando simultáneamente capacidades modernas de descubrimiento regional y experiencia móvil con plena trazabilidad académica.

---

## 7. Inventario de Figuras, Tablas, Capturas y Evidencias
- **Experimentos de concurrencia (`CP-01`..`CP-08`)**: [`run-concurrency-038.cjs`](run-concurrency-038.cjs) · [`evidencias/concurrency-038-report.json`](evidencias/concurrency-038-report.json)
- **Demostración visual `CP-01` (para video académico)**: [`capture-cp01-visual.cjs`](capture-cp01-visual.cjs) · [`evidencias/cp01-visual/cp01-01-initial.png`](evidencias/cp01-visual/cp01-01-initial.png) · [`cp01-02-result.png`](evidencias/cp01-visual/cp01-02-result.png) · [`cp01-demo.webm`](evidencias/cp01-visual/cp01-demo.webm) · [`cp01-visual-summary.json`](evidencias/cp01-visual/cp01-visual-summary.json)
- **Validación regional Ayacucho**: [`verify-ayacucho-regional.cjs`](verify-ayacucho-regional.cjs) · [`evidencias/ayacucho-regional/ayacucho-regional-report.json`](evidencias/ayacucho-regional/ayacucho-regional-report.json) · [`ayacucho-escena-local-1440.png`](evidencias/ayacucho-regional/ayacucho-escena-local-1440.png) · [`ayacucho-eventos-1440.png`](evidencias/ayacucho-regional/ayacucho-eventos-1440.png) · [`ayacucho-discover-1440.png`](evidencias/ayacucho-regional/ayacucho-discover-1440.png)
- **Evidencias complementarias de fases 035–037**: `specs/035-discover-identity-social/resultados.md`, `specs/036-creative-intelligence-wallet/resultados.md` (incluye hotfix móvil 036.1), `specs/037-floating-discover/resultados.md`.
- **Diagramas C4 y ADRs oficiales**: `docs/04-modelo-c4/`, `docs/diagramas-exportados/`, `docs/complementos/adrs/ADR-001..009`.

---

## 8. Referencias Técnicas Verificables
- Bass, L., Clements, P., & Kazman, R. *Software Architecture in Practice* (SEI Quality Attribute Scenarios).
- ISO/IEC 25010:2011 — *Systems and software Quality Requirements and Evaluation (SQuaRE)*.
- Cockburn, A. — *Hexagonal Architecture (Ports and Adapters)*.
- PostgreSQL 16 Documentation — *Explicit Locking (`SELECT ... FOR UPDATE`, Advisory Locks)* y *INSERT ON CONFLICT*.
- RFC 8032 — *Edwards-Curve Digital Signature Algorithm (EdDSA / Ed25519)*.
- RFC 9110 — *HTTP Semantics (`ETag`, `If-None-Match`, `304 Not Modified`)*.
