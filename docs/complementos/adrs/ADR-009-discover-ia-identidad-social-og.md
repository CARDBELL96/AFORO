# ADR-009: AFORO Discover (IA para Compradores), Identidad Visual Unificada y Open Graph en Borde

- **Estado**: Aceptado y desplegado en producción (`aforo-api-core` `v1.1.0` digest `sha256:eea39a885fae06cb994aed5bb3250df64ff3c04f35a6291d8e24fb4126765f2f` en Azure Container Apps y los tres frontends en Vercel: `aforo.tech`, `studio.aforo.tech`, `access.aforo.tech`)
- **Fecha**: 2026-12-14
- **Contexto**: [Spec Kit 034](../../../specs/034-intelligence-production/resultados.md), [Spec Kit 035](../../../specs/035-discover-identity-social/spec.md), [ADR-001](ADR-001-seleccion-estilo-monolito-modular.md), [ADR-002](ADR-002-adopcion-arquitectura-hexagonal.md), [ADR-003](ADR-003-concurrencia-integridad-inventario.md), [ADR-008](ADR-008-dominios-personalizados-aforo-tech.md).

## Contexto y Problema

Tras activar **AFORO Intelligence** para organizadores en Studio (Spec Kit 034), el ecosistema requiere:

1. Un asistente de descubrimiento inteligente para compradores en **AFORO Web** (**AFORO Discover**) diferenciado de AFORO Intelligence, sin crear microservicios ni exponer `GEMINI_API_KEY` al navegador y sin permitir que el modelo invente eventos, precios, recintos ni disponibilidad ni ejecute SQL o mutaciones comerciales.
2. Unificar el sistema de identidad visual en Web, Studio, Access, Administrador Plus (rol en Studio), Intelligence y Discover con activos completos (SVG, ICO, Apple Touch Icon, manifests, correos e imágenes sociales).
3. Entregar metadatos Open Graph y Twitter Cards completos en el HTML inicial (sin ejecutar JavaScript) junto con imágenes sociales `1200×630` JPEG para todos los eventos publicados en `aforo.tech/eventos/<slug>`, sin migrar el frontend React/Vite a otro framework ni contratar infraestructura adicional.

## Decisión

1. **AFORO Discover dentro del módulo `Catalog` de API Core**:
   - Se incorporan `discover-contracts.ts`, `discover-quota.ts`, `discover.ts` y `discover-http.ts` dentro del módulo `Catalog`, reutilizando `geminiProvider` (`gemini-3.1-flash-lite`) y el secreto protegido `gemini-key` de API Core.
   - El modelo generativo interpreta únicamente una intención JSON estructurada (`DiscoverIntent`). Toda selección, cálculo de presupuesto por persona/grupo, comparación y disponibilidad se ejecuta determinísticamente sobre `core.published()` (PostgreSQL 16 + caché auxiliar).
   - Se aplican límites públicos por IP (8/min, 40/h, 2 concurrentes), globales (6 concurrentes, presupuesto diario de 1200 llamadas / 600k tokens estimados), sanitización de PII y cabecera `Cache-Control: private, no-store` para no compartir respuestas personalizadas en cachés públicas.
   - En **AFORO Web**, `DiscoverPanel` se carga bajo demanda con `React.lazy` fuera del bundle inicial y conserva la búsqueda clásica y un respaldo determinista operativo si Gemini no está disponible.
2. **Open Graph dinámico con Vercel Build Output API v3 + API Core**:
   - Se mantiene el frontend en React 19 / Vite 6 sin migración de framework.
   - Se añade una función ligera Node.js 22 (`.vercel/output/functions/eventos.func`) en `aforo-web` que intercepta `/eventos/:slug`, consulta el catálogo publicado (`GET /api/v1/catalog/meta` con respaldo en `/api/v1/catalog/published`) e inyecta los 16 metadatos exigidos en el HTML inicial, devolviendo `404` para borradores o slugs inexistentes y preservando `noindex, follow`.
   - Las imágenes sociales `1200×630` JPEG se generan mediante `sharp` (anti-SSRF: solo rutas relativas en allowlist local o UUIDs en `catalog_media`), con parámetro de versión `?v=<hash>` para invalidación ante cambios de portada, título, descripción, fecha o estado.
3. **Sistema de identidad visual unificado**:
   - Se conserva la marca `aforo` en minúsculas con isotipo de cinco ondas sonoras musicales y variantes diferenciadas por producto/rol (`aforo`, `aforo STUDIO`, `aforo ACCESS`, `aforo PLUS` como rol en Studio, `aforo intelligence` y `aforo discover`), incluyendo microanimaciones de carga opt-in bajo `@media (prefers-reduced-motion: no-preference)`.

## Consecuencias

- **Positivas**: Cero microservicios nuevos, cero costos adicionales, 200/200 eventos publicados verificados con HTML inicial sin JS e imágenes `1200×630` JPEG accesibles, aislamiento total de credenciales y preservación de las fronteras hexagonales.
- **Compensaciones**: Las plataformas sociales externas (WhatsApp, Facebook, Telegram, Discord) mantienen cachés propias de previsualizaciones; el parámetro `?v=<versionHash>` garantiza URLs distintas ante cambios, pero el refresco inmediato de URLs ya compartidas depende del re-scrape de cada plataforma.
