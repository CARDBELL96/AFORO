# Spec 018 — AFORO Experience 2.0 (Fase 00: Investigación y Dirección Artística)

**Estado:** Fase 00 completada + Validación de seguridad aprobada con condiciones (`SECURITY-AUDIT.md`) + Prototipos experimentales **AFORO Web 1.1** (`09`), **1.2** (`10`), **1.3** (`11`), **1.4** (`12`), **1.5** (`13`), **1.6** (`14`) y **1.6.1 — Unified Territorial Directory** (`15`) completados en `lab/`, pendientes de credenciales Google Maps en vivo y aprobación artística final  
**Fecha:** 2026-12-05  
**Agentes participantes:** Antigravity — Perfil Neon (Fase 00) y Antigravity — Perfil Carbon (Validación de Seguridad)  
**Rama de trabajo:** `dev`  
**Numeración verificada:** Siguiente correlativo tras `specs/017-admin-management-and-access-redesign/`  
**Cumplimiento constitucional:** [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md) (Principios I–V) y [`.agents/MULTIAGENT_MODEL.md`](../../.agents/MULTIAGENT_MODEL.md) (Nivel 4 — Flujo Completo).

---

## 1. Propósito de la Fase 00

Sentar la base técnica, artística, arquitectónica y de gobernanza para **AFORO Experience 2.0**, transformando la experiencia pública de **AFORO Web**, creando la sección geográfica independiente **Escena Local**, diseñando un motor declarativo seguro de **Event Experience** integrado en **AFORO Studio + AFORO Intelligence**, y preservando la velocidad operativa de **AFORO Access**.

Esta fase **no modifica código funcional, interfaces, base de datos, infraestructura ni despliegues**, ni instala dependencias o skills externas sin evaluación y aprobación previa del Product Owner.

---

## 2. Mapa de Entregables

| Archivo | Entregables Cubiertos |
| :--- | :--- |
| [`01-auditoria-diseno-actual.md`](01-auditoria-diseno-actual.md) | Auditoría técnica y visual de AFORO Web, Studio y Access; estado de Google Maps/Places, AFORO Intelligence y personalización por evento; evidencias visuales reales. |
| [`02-catalogo-skills-y-recursos.md`](02-catalogo-skills-y-recursos.md) | Catálogo verificado de **Agent Skills**, **Bibliotecas de Ejecución** y **Proyectos/Estudios de Referencia** + **Benchmark visual y funcional**. |
| [`03-direccion-artistica-y-sistema-diseno-2-0.md`](03-direccion-artistica-y-sistema-diseno-2-0.md) | **Propuesta de Dirección Artística** y **Estrategia de Sistema de Diseño 2.0** (tokens, tipografía, movimiento, diferenciación por cliente). |
| [`04-arquitectura-escena-local-y-event-experience.md`](04-arquitectura-escena-local-y-event-experience.md) | **Propuesta arquitectónica de Escena Local**, **Motor declarativo Event Experience** e integración en **AFORO Studio** con **AFORO Intelligence**. |
| [`05-laboratorio-roadmap-riesgos-y-calidad.md`](05-laboratorio-roadmap-riesgos-y-calidad.md) | **Estrategia del Laboratorio Creativo**, **Roadmap de implementación**, **Matriz de riesgos, dependencias y costos**, y **Estrategia de rendimiento, seguridad y accesibilidad**. |
| [`SECURITY-AUDIT.md`](SECURITY-AUDIT.md) | **Validación independiente de seguridad (Perfil Carbon)**: auditoría de Agent Skills y dependencias npm, hallazgos `SEC-018-01..07`, procedimiento seguro de instalación y criterios para iniciar `lab/`. |
| [`06-expansion-nacional-y-matriz-400-eventos.md`](06-expansion-nacional-y-matriz-400-eventos.md) | **Informe demográfico y cultural** (INEI, MINCUL, MINCETUR, UBIGEO) y **Matriz exacta de 400 eventos demostrativos** en las 25 regiones (26 unidades con Lima Metropolitana y Lima Provincias). |
| [`07-catalogo-sintetico-nacional.md`](07-catalogo-sintetico-nacional.md) | **Estrategia reproducible del catálogo sintético** (generador determinista *seeded*, fechas relativas, precios PEN, gratuidad, talento local, coordenadas y `EventExperienceV1`). |
| [`08-motor-descubrimiento-y-escena-local.md`](08-motor-descubrimiento-y-escena-local.md) | **Especificación del buscador en PostgreSQL 16** (`unaccent`, `pg_trgm`, FTS, evaluación PostGIS vs Haversine), **Requisitos de Escena Local**, **Criterios de aceptación** y **Handoff para Codex**. |
| [`09-aforo-web-1-1-evolution-lab.md`](09-aforo-web-1-1-evolution-lab.md) | **AFORO Web 1.1 — Visual Evolution Lab**: inventario de componentes conservados/adaptados/reemplazados/incorporados, trazabilidad con `frontend/src/`, verificación unitaria y Chromium E2E, comparativa y plan de integración futura. |
| [`10-aforo-web-1-2-creative-refinement.md`](10-aforo-web-1-2-creative-refinement.md) | **AFORO Web 1.2 — Creative Refinement**: Hero panorámico dinámico de 10 eventos, CircularCarousel comercial territorial, franjas panorámicas de ciudades, mapa SVG interactivo con 26 geometrías verificadas del INEI, tokens corporativos unificados, comparativa 1.1 vs 1.2 y evidencias `360–1920 px`. |
| [`11-aforo-web-1-3-territorial-discovery.md`](11-aforo-web-1-3-territorial-discovery.md) | **AFORO Web 1.3 — Territorial Discovery & Experience**: Hero automático 7 s con precarga selectiva y transiciones GSAP con máscara, Escena Local en 3 niveles (Perú › Departamento › Ciudad), corrección UBIGEO `LP-15` para Lima Provincias, explorador de las 44 ciudades reales, navegación sin numeración, geolocalización offline Point-in-Polygon y evidencias verificadas. |
| [`12-aforo-web-1-4-experience-refinement.md`](12-aforo-web-1-4-experience-refinement.md) | **AFORO Web 1.4 — Experience Refinement**: consolidación global de tokens Carbon/Coral/Lime/Cream, corrección de causa raíz del Hero automático (10 ciclos consecutivos + retorno a 0 verificados), rediseño completo de Wallet y Carrito en Carbon, Escena Local tipo Airbnb en 5 niveles con 195 provincias INEI diferidas sin solapes, reducción del bundle inicial de `348.61 kB` a `188.16 kB` y evidencias `360–1920 px`. |
| [`13-aforo-web-1-5-territorial-discovery-polish.md`](13-aforo-web-1-5-territorial-discovery-polish.md) | **AFORO Web 1.5 — Territorial Discovery & Experience Polish**: recuperación de los 4 presets originales de CircularCarousel (`Cylinder`, `Orbit`, `Wheel`, `Panorama`) sin duplicar eventos, rediseño del directorio nacional con franjas fotográficas compactas y corrección de UBIGEO en los 420 eventos (25 divisiones oficiales vs 26 unidades internas), transición cartográfica progresiva en 6 pasos en Escena Local (adaptador opcional Google Maps Platform + fallback Mercator interactivo honesto con marcadores de precio, clustering, vista previa y «Buscar en esta zona») y evidencias `360–1920 px`. |
| [`14-aforo-web-1-6-territorial-consistency-real-maps.md`](14-aforo-web-1-6-territorial-consistency-real-maps.md) | **AFORO Web 1.6 — Territorial Visual Consistency & Real Maps**: unificación del directorio territorial con componente panorámico compartido (sección de variante `compact` reemplazada por `15`), 26 panorámicas únicas con procedencia/licencias registradas, UBIGEO oculto en UI comercial, eliminación de `Wheel` en CircularCarousel con migración automática a `Cylinder`, integración completa de Google Maps Platform (`fitBounds`, clustering por zoom, panel móvil Airbnb, `lab/.env.example`) con bloqueo externo de credenciales documentado y evidencias `360–1920 px`. |
| [`15-aforo-web-1-6-1-unified-territorial-directory.md`](15-aforo-web-1-6-1-unified-territorial-directory.md) | **AFORO Web 1.6.1 — Unified Territorial Directory**: corrección puntual del directorio territorial eliminando la variante `compact`, el encabezado independiente y el buscador intermedio; botón centrado «Descubre más destinos del Perú» / «Mostrar menos destinos», continuación panorámica 100 % idéntica en estilos computados (36 propiedades verificadas en `360–1920 px`), partición sin duplicados por identificador interno (`6 + 20 = 26`) y evidencias antes/después de expandir. |

---

## 3. Trazabilidad Arquitectónica y Cumplimiento de ADRs

| Decisión / Principio | Impacto en AFORO Experience 2.0 |
| :--- | :--- |
| **ADR-001 (Monolito Modular)** | Escena Local y Event Experience se integran dentro del módulo `Catalog` (y extensión controlada de `Studio/AI`) sin crear microservicios. |
| **ADR-002 (Arquitectura Hexagonal)** | La persistencia del esquema declarativo `EventExperienceConfig` y consultas geográficas se exponen vía puertos y adaptadores, sin filtrar detalles de UI al dominio. |
| **ADR-003 / ADR-004 (Integridad y Pagos)** | La capa visual y de animaciones jamás altera los invariantes de aforo ($S + H \le C$), TTL de 600 s ni idempotencia de pagos. |
| **ADR-005 / ADR-006 (QR Ed25519 y Offline)** | La personalización visual de la entrada digital en `Event Experience` se aplica solo a la capa presentacional del pase; el payload firmado Ed25519 y el escaneo en **AFORO Access** permanecen inalterados y sin animaciones disruptivas. |
| **Constitution Principio III** | Toda evolución mantiene proporción nativa al **100 % de zoom**, accesibilidad AA y soporte responsive. |
| **Constitution Principio IV** | Ningún prototipo o dato simulado se presenta como operación productiva real; se distingue siempre diseño propuesto de implementación real. |
