# Spec Kit 035 · AFORO Discover, Identidad Visual Unificada y Social Experience · Resultados

**Fecha:** 14 de diciembre de 2026  
**Rama:** `dev` (sin `git commit`, `git push` ni `git merge`)  
**Continuidad:** Spec Kit 033 (Motion Studio) y Spec Kit 034 (AFORO Intelligence en producción)

---

## 1. Resumen ejecutivo y cumplimiento arquitectónico

Se implementó y verificó integralmente **Spec Kit 035** preservando el **monolito modular** ([ADR-001](../../docs/complementos/adrs/ADR-001-seleccion-estilo-monolito-modular.md)), la **arquitectura hexagonal** ([ADR-002](../../docs/complementos/adrs/ADR-002-adopcion-arquitectura-hexagonal.md)), **PostgreSQL 16 autoritativo** ([ADR-003](../../docs/complementos/adrs/ADR-003-concurrencia-integridad-inventario.md)), los avances de rendimiento y diseño de Spec Kit 028–034 y las políticas de seguridad multiusuario sin contratar servicios adicionales ni crear infraestructura nueva.

1. **AFORO Discover (compradores · Web)**: implementado en API Core (módulo `Catalog`) reutilizando `geminiProvider` (`gemini-3.1-flash-lite`) y el secreto protegido `GEMINI_API_KEY`, con contrato JSON estricto, motor determinista sobre `core.published()`, cero eventos inventados, cuotas públicas por IP y presupuesto diario, sanitización de PII, `Cache-Control: private, no-store` y experiencia visual dedicada en AFORO Web con carga diferida (`React.lazy`, fuera del bundle inicial).
2. **Sistema de identidad visual unificado**: renovada la marca `aforo` en minúsculas con isotipo de cinco ondas sonoras y variantes diferenciadas por producto/rol (`aforo`, `aforo STUDIO`, `aforo ACCESS`, `aforo PLUS` como rol Administrador Plus dentro de Studio, `aforo intelligence` y `aforo discover`), incluyendo favicons SVG/ICO, Apple Touch Icons, manifests con iconos 192/512, logos de autenticación, plantillas HTML de correos en Resend, microanimación de carga respetando `prefers-reduced-motion` e imágenes sociales `1200×630` para los tres frontends.
3. **Social Sharing y Open Graph**: publicada función ligera Build Output v3 en Vercel (`eventos.func`) que entrega los 16 metadatos exigidos en el HTML inicial sin JavaScript para los **200 eventos publicados**, junto con imágenes sociales `1200×630` JPEG optimizadas con invalidación por `?v=<versionHash>` y acciones de compartir mediante WhatsApp, Web Share API y copiar enlace.

---

## 2. Contratos API y seguridad incorporados

| Operación | Ruta | Propósito y controles |
| --- | --- | --- |
| `getDiscoverStatus` | `GET /api/v1/catalog/discover/status` | Informa disponibilidad (`generative` / `fallback`) y límites de longitud/turnos sin exponer secretos. |
| `queryDiscover` | `POST /api/v1/catalog/discover/query` | Interpreta intención JSON estructurada vía Gemini y consulta determinísticamente `core.published()`. Límites: 8 req/min y 40 req/h por IP, 2 concurrentes/IP, 6 concurrentes globales, presupuesto diario 1200 llamadas / 600k tokens, body ≤ 8 KiB, query ≤ 400 chars, historial ≤ 6 turnos, timeout 18 s, `Cache-Control: private, no-store`, sanitización de PII. |
| `getEventSocialMeta` | `GET /api/v1/catalog/meta?slug=` | Metadatos sociales del evento publicado + `version` hash (invalidación ante cambios de título, portada, descripción, fecha o estado). Devuelve `404` para borradores/privados. |
| `getEventOgImage` | `GET /api/v1/catalog/og-image?slug=&v=` | Imagen JPEG `1200×630` vía `sharp` sobre portadas verificadas (allowlist local o UUID en `catalog_media`, anti-SSRF). Caché `immutable` cuando coincide `v`. |

---

## 3. Verificación y resultados de pruebas

### 3.1 Pruebas unitarias, compilación y regresión local
- **AFORO Web (`npm run check`)**: **88/88 pruebas pasando** (`tsc --noEmit`, `node --test`, `vite build`, `verify-readiness.mjs`, incluyendo regresión de inmutabilidad CSS US1 y nuevas pruebas de Discover).
- **AFORO Studio (`npm --prefix studio run build && npm --prefix studio test`)**: **46/46 pruebas pasando**, compilación limpia.
- **AFORO Access (`npm run check:access`)**: **5/5 pruebas pasando**, `tsc` y build limpios.
- **API Core Backend (Integración completa con `AFORO_REQUIRE_INTEGRATION=1` sobre PostgreSQL 16 + Redis 7.4 locales)**: **13/13 suites, 79/79 pruebas pasando** (`79.65 %` statements, `84.13 %` lines, cero omisiones), incluyendo:
  - Cuotas distribuidas compartidas en **Redis 7.4** entre dos instancias independientes de `DiscoverQuota` (`RedisDistributedQuota`).
  - Ciclo completo de actualización dinámica de metadatos e imágenes Open Graph `1200×630` JPEG sobre **PostgreSQL 16 + Redis 7.4** (borrador `404` → publicación `200` con portada de `catalog_media` → edición con invalidación de caché y nuevo `versionHash` e imagen distinta → archivado `404`).
  - Validación de `ecosystem`, `identity`, `cache`, `core`, `deploy`, `perf-028`, `readiness`, `openapi`, `intelligence`, `studio-access-authorization`, `mercado-pago-order`, `discover` y `social-og`.

### 3.2 Prueba real contra Gemini API (`verify-gemini-discover.cjs`)
Evidencia: [evidencias/gemini-discover-real.json](evidencias/gemini-discover-real.json) — modelo `gemini-3.1-flash-lite` sobre los 200 eventos reales de `https://aforo.tech/api/v1/catalog/published`:

| Caso real | Modo | Latencia | Tokens aprox. | Resultados reales / Inventados |
| --- | --- | ---: | ---: | --- |
| Pareja en Ayacucho · presupuesto S/ 150 entre dos | `generative` | 3085 ms | 919 | 6 / 0 inventados (`partySize=2`, `maxTotalBudgetPen=150`) |
| Eventos gratuitos en Perú | `generative` | 5071 ms | 902 | 6 / 0 inventados (`freeOnly=true`, eventos S/ 0 reales) |
| Fin de semana + comparación rock/indie | `generative` | 8843 ms | 911 | 6 / 0 inventados (`hasComparison=true`, `weekendOnly=true`) |
| Escena Local · folclore en Cusco | `generative` | 10902 ms | 913 | 6 / 0 inventados (`localSceneFocus=true`, Cusco/Urubamba) |
| Cancelación en vuelo (`AbortController` 35 ms) | `cancelled` | — | — | Propagada correctamente (`code: "cancelled"`) |

### 3.3 Playwright en 6 resoluciones y `prefers-reduced-motion` (`verify-playwright.cjs`)
Evidencia: [evidencias/playwright-report.json](evidencias/playwright-report.json) y capturas en [evidencias/playwright/](evidencias/playwright/).
- **18/18 viewports verificados** (`360×800`, `390×844`, `768×1024`, `1024×900`, `1440×900`, `1920×1080` en **Web**, **Studio** y **Access**): `overflowX = 0`, `errors = []`, `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, manifest y nueva identidad verificados en todos los anchos.
- **Carga diferida confirmada**: `DiscoverPanel` **no** se descarga en el pintado inicial (`discoverInInitial: false` en los 6 viewports) y se carga bajo demanda al interactuar (`discoverLazyLoaded: true`, `discoverInteractionOk: true`).
- **Acciones de compartir y accesibilidad**: `shareActionsOk: true` (WhatsApp + copiar enlace + Web Share API condicional), `reducedMotionOk: true`.

### 3.4 Rendimiento (Antes vs Después — bundle AFORO Web)

| Métrica | Antes (Baseline 034) | Después (Spec Kit 035) | Variación |
| --- | ---: | ---: | ---: |
| Chunk inicial `index-*.js` (gzip) | 47.26 kB | 48.86 kB | +1.60 kB (+3.39 %) |
| Chunk diferido `DiscoverPanel-*.js` (gzip) | — | 4.54 kB *(lazy, 0 kB inicial)* | Cargado solo al usar Discover |
| Hoja de estilos `index-*.css` (gzip) | 37.52 kB | 39.53 kB | +2.01 kB |
| `react-vendor-*.js` (gzip) | 69.19 kB | 69.19 kB | 0.00 kB |
| Peso promedio imagen OG `1200×630` JPEG (200 eventos) | WebP sin composición | ~53 KB JPEG (10.72 MB / 200) | Compatible universal WhatsApp/OG |

---

## 4. Publicación en producción, hashes y verificación en vivo

### 4.1 Despliegues publicados en Vercel (`READY`, 14 de diciembre de 2026)

| Aplicación | Dominio verificado | Deployment ID | Asset principal (`entry`) | SHA-256 verificado (remoto = local) |
| --- | --- | --- | --- | --- |
| **AFORO Web** | `https://aforo.tech` | `dpl_8AuDihwfKdMakQZsHG11CMnzuwnE` | `/assets/index-BqRYq74P.js` | `e9e65631614e21a3459751936fad835566ad0e20c4c9bf6ae858f0c71e0ed304` |
| **AFORO Studio** | `https://studio.aforo.tech` | `dpl_7udVDc61Dw2SpehVZUDoeD6hqSfh` | `/assets/index-lnwG27Hr.js` | `6f8c5d86644d81eeb24fcb99e7f991aa4a9287641b877226276c4fbbf7f9cc1e` |
| **AFORO Access** | `https://access.aforo.tech` | `dpl_gks4tHKtxsZnCr8Vtoo2xTVZXWqz` | `/assets/index-8ed_FHKQ.js` | `f7bd4262799902761925141e72c4c9eabd942f2d928fcd009163d017b9586a18` |

Evidencia Playwright en vivo de los 3 dominios: [evidencias/publicado/live-domains-report.json](evidencias/publicado/live-domains-report.json) (HTTP 200, favicons SVG/ICO, Apple Touch Icons, manifests HTTP 200, 0 fugas de secretos, 0 errores, `discoverLiveOk: true`, `vaguensShareLiveOk: true`).

### 4.2 Verificación específica de `https://aforo.tech/eventos/los-vaguens` y auditoría de los 200 eventos publicados
Evidencia completa: [evidencias/audit-200-events.json](evidencias/audit-200-events.json).

- **`https://aforo.tech/eventos/los-vaguens` (HTML inicial sin JS, `User-Agent: WhatsApp/2.24.0`)**:
  - HTTP `200`, `X-Robots-Tag: noindex, nofollow`.
  - **16/16 etiquetas presentes**: `title` (`Los Vaguens | AFORO`), `description`, `canonical`, `og:title`, `og:description`, `og:image` (`https://aforo.tech/og/eventos/los-vaguens.jpg?v=BGu-cIQvZtmf`), `og:image:width` (`1200`), `og:image:height` (`630`), `og:image:alt`, `og:url`, `og:type` (`website`), `og:site_name` (`AFORO`), `twitter:card` (`summary_large_image`), `twitter:title`, `twitter:description`, `twitter:image`.
  - Imagen OG verificada: HTTP `200`, `image/jpeg`, **`1200×630`**, `31 139 bytes`.
- **Auditoría automatizada de los 200 eventos publicados**: **200/200 eventos pasando (`failedCount: 0`)**.
- **Protección de borradores/inexistentes**: `GET https://aforo.tech/eventos/borrador-inexistente-035` → HTTP **`404`** sin exposición de datos privados.
- **Imágenes sociales generales**:
  - `https://aforo.tech/og-web.jpg` → HTTP `200`, `image/jpeg`, `1200×630`, `43 802 B`.
  - `https://studio.aforo.tech/og-studio.jpg` → HTTP `200`, `image/jpeg`, `1200×630`, `43 141 B`.
  - `https://access.aforo.tech/og-access.jpg` → HTTP `200`, `image/jpeg`, `1200×630`, `44 916 B`.

---

## 5. Limitaciones de caché en plataformas sociales externas

- **WhatsApp / Facebook (Meta)**: cachean la tarjeta Open Graph por URL exacta durante días. Aunque el HTML inicial ahora entrega `og:image` con parámetro de versión `?v=<versionHash>` (que invalida instantáneamente el CDN y los nuevos rastreos cuando cambia portada, título, descripción o estado), un enlace compartido *antes* de esta actualización puede requerir forzar re-scrape en [Meta Sharing Debugger](https://developers.facebook.com/tools/debug/) o añadir un query param inocuo al compartir de nuevo.
- **Telegram**: almacena vistas previas en caché de servidor; puede refrescarse mediante el bot oficial `@WebpageBot`.
- **Discord**: cachea embeds durante varias horas por URL exacta; las nuevas versiones de `?v=<hash>` se recogen al re-rastrear la página.

---

## 6. Despliegue de API Core `v1.1.0` en Azure Container Apps y verificación integral en los 3 dominios

- **Imagen construida y probada en Docker (`Test-AforoImage.ps1`)**: `ghcr.io/cardbell96/aforo-api-core:v1.1.0` (`linux/amd64`), `Health`, `OpenAPI`, migraciones idempotentes (2 corridas) y Redis verificados dentro de Docker (`0` vulnerabilidades en dependencias de runtime). No se añadieron migraciones nuevas en Spec Kit 035.
- **Digest publicado en GHCR (`Publish-AforoImage.ps1`)**: `ghcr.io/cardbell96/aforo-api-core@sha256:eea39a885fae06cb994aed5bb3250df64ff3c04f35a6291d8e24fb4126765f2f`.
- **Azure Container Apps (`aforo-api-core`, `rg-aforo`, `westus`)**: actualizado con `az containerapp update --image ghcr.io/cardbell96/aforo-api-core@sha256:eea39a885fae06cb994aed5bb3250df64ff3c04f35a6291d8e24fb4126765f2f --revision-suffix v110`, estado `Succeeded` / `Running`, preservando todos los secretos y variables previas (`jwt-secret`, `identity-secret`, `gemini-key`, `redis-url`, `postgres-url`, `resend-key`, `AFORO_CORS_ORIGINS`).
- **Plan de Rollback conservado**:
  ```powershell
  & "$env:LOCALAPPDATA\AforoCloudTools\azure-cli-2.94.0\bin\az.cmd" containerapp update --name aforo-api-core --resource-group rg-aforo --image "ghcr.io/cardbell96/aforo-api-core@sha256:95fad53e27360a5764c250a548b6d8a8d3e87eb4a89da3426f29674501c7b03b"
  ```
- **Verificación en producción de los 3 dominios sobre `v1.1.0`**:
  1. **`https://aforo.tech`**:
     - `GET /api/v1/catalog/discover/status` → `{"version":1,"mode":"generative","limits":{"maxQueryLength":400,"maxHistoryTurns":6}}`.
     - `POST /api/v1/catalog/discover/query` → HTTP `200`, `Cache-Control: private, no-store`, `mode: "generative"` (Gemini real), `6` recomendaciones reales en Ayacucho dentro del presupuesto S/ 150 entre dos.
     - `GET /eventos/los-vaguens` (sin JS) y auditoría **200/200 eventos** ([evidencias/audit-200-events.json](evidencias/audit-200-events.json)): `og:image` conmutado automáticamente a `/api/v1/catalog/og-image?slug=los-vaguens&v=nrSpab3dfoq5` (`200`, `image/jpeg`, `1200×630`, `32 077 B`, `Cache-Control: public, max-age=31536000, immutable`), `failedCount: 0`, `nonExistentStatus: 404`.
  2. **`https://studio.aforo.tech`** (`verify-prod.cjs` de 034):
     - `statusMode: "generative"`, **4/4 capacidades generativas** pasando (`eventsProposal` 15 campos + estado `busy`, `eventsRefineAndHumanApproval`, `venuesSuggest` 3000 plazas exactas, `salesInsights` DEMO sin PII), aislamiento entre organizaciones `403`, `35/35` assets SHA-256 coincidentes, `0` fugas, `0` errores.
  3. **`https://access.aforo.tech`** ([evidencias/publicado/access-prod-report.json](evidencias/publicado/access-prod-report.json)):
     - Operador autenticado (`55` asignaciones), compra simulada de pase Ed25519 en `aforo.tech` (`fresh-demo-purchase`), primer escaneo en `Puerta Principal` (`firstAdmitted: true`), idempotencia de `attemptId` (`idempotentMatch: true`), segundo escaneo duplicado rechazado (`duplicateAdmitted: false`), QR arbitrario rechazado (`422 INVALID_TICKET`).
- **Pendientes reales**: ninguno bloqueante; únicamente revisión visual artística y autorización explícita del Product Owner antes de ejecutar `git commit` / `git push` sobre `dev`.

---

## 7. Balance de archivos (Política de Preservación Histórica)

- **Creados**:
  - `backend/src/modules/catalog/application/discover-contracts.ts`
  - `backend/src/modules/catalog/application/discover-quota.ts`
  - `backend/src/modules/catalog/application/discover.ts`
  - `backend/src/modules/catalog/infrastructure/discover-http.ts`
  - `backend/src/modules/catalog/application/social-meta.ts`
  - `backend/src/modules/catalog/infrastructure/og-image.ts`
  - `backend/tests/discover.test.cjs`
  - `backend/tests/social-og.test.cjs`
  - `scripts/brand/generate-brand-assets.mjs`
  - `scripts/brand/generate-event-og-images.mjs`
  - `scripts/cloud/vercel-event-og.mjs`
  - `frontend/src/lib/discover/client.ts`
  - `frontend/src/lib/discover/client.test.ts`
  - `frontend/src/components/DiscoverBar.tsx`
  - `frontend/src/components/DiscoverPanel.tsx`
  - `frontend/src/components/ShareActions.tsx`
  - `frontend/src/styles/brand-identity.css`
  - `frontend/src/styles/discover.css`
  - `frontend/public/{favicon.ico,apple-touch-icon.png,icon-192.png,icon-512.png,site.webmanifest,og-web.jpg}`
  - `studio/src/components/AforoBrand.tsx`
  - `studio/src/styles/brand-identity.css`
  - `studio/public/{favicon.ico,apple-touch-icon.png,icon-192.png,icon-512.png,studio.webmanifest,og-studio.jpg}`
  - `access/src/brand.ts`
  - `access/public/{favicon.ico,apple-touch-icon.png,icon-192.png,icon-512.png,og-access.jpg}`
  - `docs/complementos/adrs/ADR-009-discover-ia-identidad-social-og.md`
  - `specs/035-discover-identity-social/{spec.md,plan.md,tasks.md,resultados.md,verify-gemini-discover.cjs,verify-playwright.cjs,audit-200-events.cjs,verify-live-domains.cjs}` y evidencias bajo `specs/035-discover-identity-social/evidencias/`
- **Modificados**:
  - `Dockerfile`, `backend/package.json`, `backend/package-lock.json`, `backend/scripts/export-demo.ts`, `backend/src/core.ts`, `backend/src/http-contract.ts`, `backend/src/http.ts`, `backend/src/openapi.ts`, `backend/src/modules/identity/infrastructure/mail.ts`
  - `frontend/index.html`, `frontend/public/favicon.svg`, `frontend/vite.config.ts`, `frontend/src/styles/index.css`, `frontend/src/components/Brand.tsx`, `frontend/src/components/Chrome.tsx`, `frontend/src/components/Icon.tsx`, `frontend/src/lib/format.ts`, `frontend/src/lib/seo.ts`, `frontend/src/pages/Home.tsx`, `frontend/src/pages/Events.tsx`, `frontend/src/pages/EventDetail.tsx`
  - `studio/index.html`, `studio/public/favicon.svg`, `studio/src/main.tsx`, `studio/src/App.tsx`, `studio/src/CoreWorkspace.tsx`, `studio/src/pages/AdminOverview.tsx`, `studio/src/pages/EventIntelligence.tsx`, `studio/src/pages/SalesIntelligence.tsx`, `studio/src/pages/VenueIntelligence.tsx`
  - `access/index.html`, `access/public/favicon.svg`, `access/public/access.webmanifest`, `access/src/main.ts`, `access/src/style.css`
  - `scripts/vercel-config.mjs`, `scripts/cloud/Stage-AforoVercel.ps1`
  - `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md`, `docs/04-modelo-c4/Nivel3-Diagrama-de-Componentes.md`
- **Conservados**:
  - Todos los ADRs previos (001–008), historial de diagramas C4, archivos protegidos por regresión CSS (`base.css`, `editorial.css`, `explore.css`, `home.css`), Spec Kits 001–034 y trabajo previo en `dev`. No se ejecutaron `git commit`, `git push` ni `git merge`.
