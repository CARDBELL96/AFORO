# Tareas · Spec Kit 035

## Fase 1 — Baseline y Especificación
- [x] T01: Inspeccionar estado de rama `dev`, Spec Kits 033–034 y entorno local/cloud.
- [x] T02: Crear `spec.md`, `plan.md` y `tasks.md` en `specs/035-discover-identity-social/`.

## Fase 2 — Backend API Core (AFORO Discover, OG Meta/Image, Correos)
- [x] T03: Implementar contratos, cuotas públicas y motor determinista de **AFORO Discover** (`discover-contracts.ts`, `discover-quota.ts`, `discover.ts`, `discover-http.ts`) reutilizando `geminiProvider`.
- [x] T04: Implementar `social-meta.ts` y `og-image.ts` (1200×630 JPEG anti-SSRF con invalidación por `versionHash` y portadas verificadas del catálogo).
- [x] T05: Registrar rutas en `http-contract.ts`, `http.ts` y `openapi.ts`; añadir favicon en `/docs` y actualizar plantillas HTML de correos en `mail.ts`.
- [x] T06: Actualizar `Dockerfile` para soporte de renderizado OG 1200×630 y escribir pruebas unitarias/seguridad en `backend/tests/discover.test.cjs` y `backend/tests/social-og.test.cjs` (18/18 pasando).

## Fase 3 — Sistema de Identidad Visual Unificado
- [x] T07: Crear script generador y producir activos completos (SVG optimizados, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, manifests, `og-web.jpg`, `og-studio.jpg`, `og-access.jpg`) para Web, Studio y Access.
- [x] T08: Renovar identidad visual y microanimación de carga en **AFORO Web** (`Brand.tsx`, `Chrome.tsx`, `index.html`, `brand-identity.css`).
- [x] T09: Renovar identidad visual en **AFORO Studio**, **Administrador Plus** e **AFORO Intelligence** (`AforoBrand.tsx`, `App.tsx`, `CoreWorkspace.tsx`, `AdminOverview.tsx`, `*Intelligence.tsx`, `index.html`, `brand-identity.css`).
- [x] T10: Renovar identidad visual en **AFORO Access** (`brand.ts`, `main.ts`, `style.css`, `index.html`, `access.webmanifest`).

## Fase 4 — AFORO Discover UI & Social Sharing en AFORO Web
- [x] T11: Implementar `DiscoverBar.tsx`, `DiscoverPanel.tsx` (`React.lazy`), `discover.css` y cliente `lib/discover/client.ts`; integrar en `Home.tsx`, `Events.tsx` y `Chrome.tsx`.
- [x] T12: Implementar `ShareActions.tsx` (WhatsApp, Web Share API y copiar enlace con fallbacks) e integrar en `EventDetail.tsx`.
- [x] T13: Actualizar `frontend/src/lib/seo.ts` y `frontend/vite.config.ts` para metadatos completos (`og:image:width/height/alt`, `og:site_name`, `twitter:card=summary_large_image`, `og-web.jpg`).

## Fase 5 — Social Sharing Dinámico en Vercel
- [x] T14: Implementar Vercel Function ligera `scripts/cloud/vercel-event-og.mjs`, generador de 200 imágenes OG `scripts/brand/generate-event-og-images.mjs` y actualizar `scripts/vercel-config.mjs` y `scripts/cloud/Stage-AforoVercel.ps1`.

## Fase 6 — Verificación, Seguridad, Playwright y Publicación
- [x] T15: Ejecutar suites completas (`backend`, `frontend`, `studio`, `access`), prueba real contra Gemini API (`gemini-3.1-flash-lite`), auditoría de seguridad y Playwright en 6 resoluciones (360, 390, 768, 1024, 1440, 1920).
- [x] T16: Construir `ghcr.io/cardbell96/aforo-api-core:v1.1.0`, publicar en GHCR (`sha256:eea39a885fae06cb994aed5bb3250df64ff3c04f35a6291d8e24fb4126765f2f`), desplegar en Azure Container Apps conservando la revisión previa para rollback y publicar los tres frontends en Vercel (`aforo.tech`, `studio.aforo.tech`, `access.aforo.tech`).
- [x] T17: Verificar en vivo `https://aforo.tech` (Discover generativo real, 200/200 eventos con OG dinámico y `los-vaguens` sin JS), `https://studio.aforo.tech` (4/4 capacidades de Intelligence + aislamiento 403) y `https://access.aforo.tech` (validación QR `admitted: true`, idempotencia y rechazo duplicado `admitted: false`).

## Fase 7 — Trazabilidad y Cierre
- [x] T18: Crear `ADR-009`, actualizar notas de corte en C2 y C3, y consolidar `resultados.md` con métricas, contratos, versiones, hashes, limitaciones de caché social y balance final sin `commit`, `push` ni `merge`.
