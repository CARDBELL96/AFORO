# Plan Técnico · Spec Kit 035 · AI Discovery, Brand Identity & Social Experience

## 1. Arquitectura de la solución

### 1.1 AFORO Discover en API Core (Módulo `Catalog`, Hexagonal)
- `backend/src/modules/catalog/application/discover-contracts.ts`: Contratos v1 de solicitud (`DiscoverRequest`), intención estructurada (`DiscoverIntent`), respuesta determinista (`DiscoverResponse`), validación sin HTML/PII y límites de entrada.
- `backend/src/modules/catalog/application/discover-quota.ts`: Protección pública contra abuso (`DiscoverQuota`): tasa por IP (8/min, 40/h), concurrencia por IP (2) y global (6), presupuesto diario de llamadas/tokens (1200 llamadas / 600k tokens estimados), caché LRU anónima (60 s) y deduplicación en vuelo.
- `backend/src/modules/catalog/application/discover.ts`: Caso de uso puro de descubrimiento (`discoverEvents`) que:
  1. Invoca el puerto generativo (`AIProvider` reutilizando `geminiProvider`) para interpretar intención estructurada.
  2. Ejecuta filtrado, presupuesto por persona/plan, detección de gratuitos/fin de semana, coincidencia territorial (Escena Local) y comparación determinista exclusivamente sobre los eventos publicados (`PublishedCatalogEvent[]`).
  3. Ofrece fallback determinista automático cuando Gemini no está configurado, agota cuota o falla.
- `backend/src/modules/catalog/infrastructure/discover-http.ts`: Adaptador HTTP para `GET /api/v1/catalog/discover/status` y `POST /api/v1/catalog/discover/query`, con cabeceras `Cache-Control: private, no-store`, extracción sanitizada de IP y telemetría `discover_ai` sin PII.

### 1.2 Open Graph y Social Image en API Core + Vercel Build Output v3
- `backend/src/modules/catalog/application/social-meta.ts`: Proyección determinista de metadatos sociales por slug (`buildEventSocialMeta`), cálculo de `versionHash` (invalidación ante cambios de título, descripción, fecha, portada o estado) y resolución segura de origen de portada (allowlist de rutas estáticas o UUID de `catalog_media`, cero SSRF).
- `backend/src/modules/catalog/infrastructure/og-image.ts`: Generador de imágenes sociales JPEG 1200×630 (`sharp` + composición SVG con tipografía embebida/sistema + caché LRU por `slug:versionHash`), validando estrictamente tamaños y sin aceptar URLs arbitrarias.
- Endpoints en API Core (`http-contract.ts`, `http.ts`, `openapi.ts`):
  - `GET /api/v1/catalog/meta?slug=<slug>`: metadatos sociales + `versionHash` del evento publicado (404 si es borrador/archivado/inexistente).
  - `GET /api/v1/catalog/og-image?slug=<slug>&v=<hash>`: imagen JPEG 1200×630 verificada y cacheable.
- Vercel (`scripts/vercel-config.mjs`, `scripts/cloud/Stage-AforoVercel.ps1`, `scripts/cloud/vercel-event-og.mjs`):
  - Función ligera Node.js 22 (`.vercel/output/functions/eventos.func`) en `aforo-web` que atiende `/eventos/:slug`, obtiene metadatos de API Core e inyecta el `<head>` completo (OG + Twitter + Canonical + `noindex, follow`) en el `index.html` compilado de Vite sin migrar de framework ni depender del DOM cliente.
  - Fallback seguro a 404 para borradores/privados/inexistentes.

### 1.3 Sistema de identidad visual unificado
- Generador determinista de activos (`scripts/brand/generate-brand-assets.mjs`): genera los SVG optimizados, `favicon.ico` (16/32px), `apple-touch-icon.png` (180px), `icon-192.png`, `icon-512.png`, manifests (`site.webmanifest`, `studio.webmanifest`, `access.webmanifest`) y las 3 imágenes sociales generales 1200×630 (`og-web.jpg`, `og-studio.jpg`, `og-access.jpg`).
- Componentes de marca por app:
  - Web: `frontend/src/components/Brand.tsx` (renovado con familia SVG de 5 ondas, `DiscoverMark`, `loading` animado, modos claro/oscuro) + `frontend/src/styles/brand-identity.css`.
  - Studio: `studio/src/components/AforoBrand.tsx` (`studio`, `plus`, `intelligence`, horizontal e isotipo, claro/oscuro, loading) aplicado en `App.tsx`, `CoreWorkspace.tsx`, `AdminOverview.tsx`, `AdminSettingsSection.tsx`, `Builder.tsx`, `EventIntelligence.tsx`, `VenueIntelligence.tsx`, `SalesIntelligence.tsx`.
  - Access: `access/src/brand.ts` y aplicación en `access/src/main.ts` y `access/src/style.css` (isotipo ondas en visor QR cyan + wordmark `aforo ACCESS`).
  - Correos: `backend/src/modules/identity/infrastructure/mail.ts` actualizado con cabecera SVG/HTML compatible para verificación, recuperación e invitación a Studio.

### 1.4 AFORO Discover UI & Share Experience en AFORO Web
- `frontend/src/components/DiscoverBar.tsx`: disparador ligero en `Home.tsx` y `Events.tsx` (mantiene bundle inicial mínimo).
- `frontend/src/components/DiscoverPanel.tsx` (cargado vía `React.lazy`): experiencia conversacional completa, chips rápidos, selector opcional de preferencias autorizadas (`city`/`genres`), tarjetas con `<Photo />` real, comparación en tabla, estados reales de generación con isotipo animado, botón Cancelar y recuperación/enlace a búsqueda clásica y Escena Local.
- `frontend/src/components/ShareActions.tsx`: acciones de compartir por WhatsApp, Web Share API y copiar enlace con fallbacks, integrado en `EventDetail.tsx` y `EventQuickModal.tsx`.
- `frontend/src/styles/discover.css`: estilos aislados sin tocar archivos protegidos por regresión US1.

## 2. Compuertas de calidad (Protocolo 020)
- **G01**: Spec, plan, tareas y criterios trazados en `specs/035-discover-identity-social/`.
- **G02**: `tsc --noEmit` y builds de `backend`, `frontend`, `studio` y `access`.
- **G03**: Suites unitarias existentes + nuevas pruebas de Discover, cuotas, anti-alucinación, meta/OG anti-SSRF, identidad y correos.
- **G04**: Pruebas de integración contra API Core y consulta real controlada a Gemini API.
- **G05**: Playwright E2E en 6 resoluciones (360, 390, 768, 1024, 1440, 1920), verificación de `https://aforo.tech/eventos/los-vaguens` sin JS y auditoría automatizada de los 200 eventos publicados.
- **G06**: Seguridad (anti-SSRF, no PII a Gemini, no borradores en OG, rate limits, `private, no-store`, cero fugas de secretos).
- **G07**: Revisión de impacto en ADR y C4 (documentar ADR-009 si aplica por incorporación de Discover + Vercel Function OG y actualizar C2/C3).
- **G08**: Medición de bundle inicial antes vs después (verificando lazy loading de Discover) y latencias.
- **G09**: Validación visual en capturas de las 6 resoluciones y `prefers-reduced-motion: reduce`.
- **G10**: Consolidación de `resultados.md`, evidencias, versiones, hashes y limitaciones de caché social.
