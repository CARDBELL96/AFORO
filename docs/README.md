# Índice Maestro de Documentación — AFORO

Este índice organiza toda la documentación oficial del repositorio **AFORO** (IS-488 Arquitectura de Software · UNSCH) diferenciando documentos **vigentes**, **históricos preservados** y **trazabilidad operativa** en GitHub Spec Kit, sin duplicar contenidos ni alterar las rutas históricas de `docs/01..04`.

> **Política de preservación**: las carpetas `01-analisis-de-sistema/`, `02-arquitectura-software/`, `03-diseño-de-software/`, `04-modelo-c4/`, `complementos/` y `diagramas-exportados/` conservan intactas sus rutas y fechas originales conforme a `AGENTS.md §6.4` y `§8`.

---

## 1. Arquitectura y Decisiones (Vigente)
- **Estilo Arquitectónico (Monolito Modular)**: [`02-arquitectura-software/estilo-arquitectonico.md`](02-arquitectura-software/estilo-arquitectonico.md) · [`ADR-001`](complementos/adrs/ADR-001-seleccion-estilo-monolito-modular.md)
- **Enfoque Arquitectónico (Hexagonal — Puertos y Adaptadores)**: [`02-arquitectura-software/enfoque-aquitectonico.md`](02-arquitectura-software/enfoque-aquitectonico.md) · [`ADR-002`](complementos/adrs/ADR-002-adopcion-arquitectura-hexagonal.md)
- **Componentes y Contratos API**: [`02-arquitectura-software/componentes-arquitectonicos.md`](02-arquitectura-software/componentes-arquitectonicos.md) · [`02-arquitectura-software/API-CONTRACTS.md`](02-arquitectura-software/API-CONTRACTS.md)
- **Diseño Interno, Patrones y Principios SOLID**: [`03-diseño-de-software/diseño-interno/diseño-interno-de-modulos.md`](03-diseño-de-software/diseño-interno/diseño-interno-de-modulos.md) · [`patrones-de-diseño.md`](03-diseño-de-software/diseño-interno/patrones-de-diseño.md) · [`principios-de-diseño.md`](03-diseño-de-software/diseño-interno/principios-de-diseño.md)
- **Modelo C4 (Niveles 1 a 4)**:
  - [C1 · Contexto del Sistema](04-modelo-c4/Nivel1-DiagramadeContextodelSistema.md)
  - [C2 · Contenedores](04-modelo-c4/Nivel2-DiagramadeContenedores.md)
  - [C3 · Componentes](04-modelo-c4/Nivel3-Diagrama-de-Componentes.md)
  - [C4 · Código](04-modelo-c4/Nivel4-DiagramadeCodigo.md)
  - Diagramas exportados: [`diagramas-exportados/`](diagramas-exportados/)
- **Catálogo Completo de ADRs (`ADR-001` a `ADR-009`)**: [`complementos/adrs/`](complementos/adrs/)

## 2. Análisis del Sistema y Documentación Académica (Histórico Preservado + Cierre)
- **Análisis Original (Sprint 01, 2026-10-21 — histórico preservado)**: [`01-analisis-de-sistema/`](01-analisis-de-sistema/) (`01-actores.md` a `08-escenarios-atributos-calidad.md`), [`complementos/03-reglas-de-negocio.md`](complementos/03-reglas-de-negocio.md) y [`complementos/09-matriz-trazabilidad.md`](complementos/09-matriz-trazabilidad.md).
- **Transferencia Histórica Sprint 01 (reubicada desde raíz en Fase 040)**: [`academic/AFORO_CONTEXTO_SPRINT01_HISTORICO.md`](academic/AFORO_CONTEXTO_SPRINT01_HISTORICO.md) *(marcado como snapshot histórico del 2026-10-30)*.
- **Expediente de Cierre Académico y Matriz Final (Vigente)**: [`../specs/038-final-academic-validation/cierre-academico.md`](../specs/038-final-academic-validation/cierre-academico.md) y [`matriz-trazabilidad.md`](../specs/038-final-academic-validation/matriz-trazabilidad.md).

## 3. Desarrollo, Instalación y Gobernanza (Vigente)
- **Guía de inicio rápido e instalación**: [`../README.md`](../README.md)
- **Constitución SDD**: [`../.specify/memory/constitution.md`](../.specify/memory/constitution.md)
- **Guía de agentes y reglas de repositorio**: [`../AGENTS.md`](../AGENTS.md) · [`../CLAUDE.md`](../CLAUDE.md)
- **Mapa de migración de rutas (`frontend/`→`apps/web/`, `studio/`→`apps/studio/`, `access/`→`apps/access/`)**: [`../specs/040-repository-release-readiness/mapa-migracion-rutas.md`](../specs/040-repository-release-readiness/mapa-migracion-rutas.md)

## 4. Despliegue y Operaciones Cloud (Vigente)
- **ADR de despliegue y dominios**: [`ADR-007`](complementos/adrs/ADR-007-despliegue-academico-consumption.md) · [`ADR-008`](complementos/adrs/ADR-008-dominios-personalizados-aforo-tech.md) · [`ADR-009`](complementos/adrs/ADR-009-discover-ia-identidad-social-og.md)
- **Scripts operativos (Azure, GHCR, Vercel, Neon, Upstash, Resend, DPAPI)**: [`../scripts/cloud/`](../scripts/cloud/)
- **Contenedor API Core**: [`../Dockerfile`](../Dockerfile) · [`../.github/workflows/sprint2.yml`](../.github/workflows/sprint2.yml)

## 5. Seguridad, Pruebas y Evidencias Experimentales (Vigente)
- **Auditoría de Seguridad y Rendimiento (`SEC-028-01..04` cerrados)**: [`../specs/028-performance-optimization-audit/SECURITY-AUDIT.md`](../specs/028-performance-optimization-audit/SECURITY-AUDIT.md)
- **Concurrencia de 5.000 Peticiones Simultáneas (Fase 039)**: [`../specs/039-concurrent-capacity-validation/resultados.md`](../specs/039-concurrent-capacity-validation/resultados.md) · [Reporte Visual HTML](../specs/039-concurrent-capacity-validation/reporte-5000.html)
- **Validación Definitiva CP-01..CP-08 y Ayacucho (Fase 038)**: [`../specs/038-final-academic-validation/resultados.md`](../specs/038-final-academic-validation/resultados.md)
- **Evolución de Producto (Fases 035–037)**:
  - [`specs/035-discover-identity-social/`](../specs/035-discover-identity-social/) (Identidad visual, Open Graph 200 eventos, Discover)
  - [`specs/036-creative-intelligence-wallet/`](../specs/036-creative-intelligence-wallet/) (Creative Workspace, Digital Wallet + Hotfix móvil 036.1)
  - [`specs/037-floating-discover/`](../specs/037-floating-discover/) (Floating Discover lazy-loaded)
  - [`specs/040-repository-release-readiness/`](../specs/040-repository-release-readiness/) (Migración a `apps/`, release `v1.1.1` y verificación CI)
- **Entregables Académicos, Audiovisuales y Depuración Final (Fases 041–044)**:
  - [`specs/041-academic-report/`](../specs/041-academic-report/) (Informe final académico — archivos DOCX/PDF conservados localmente en `ENTREGA_FINAL_AFORO/01_INFORME/`)
  - [`specs/042-video-academico/`](../specs/042-video-academico/) (Video académico — archivos MP4 y narración conservados localmente en `ENTREGA_FINAL_AFORO/02_VIDEO/`)
  - [`specs/043-product-showcase/`](../specs/043-product-showcase/) (Product Showcase 4K/FHD — conservado localmente en `ENTREGA_FINAL_AFORO/03_PRODUCT_SHOWCASE/`)
  - [`specs/044-final-repository-cleanup/`](../specs/044-final-repository-cleanup/) (Reorganización final del repositorio, política de publicación pública y sincronización de `dev` y `main`)
