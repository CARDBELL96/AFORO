# Plan Técnico — Spec 022: AFORO Web 2.0 (Integración y Despliegue)

**Fecha:** 2026-12-07 · **Rama:** `dev`

## 1. Constitution Check

- **Principio I (Monolito Modular + Hexagonal)**: Aprobado. No se introduce ningún microservicio ni se alteran capas de dominio/aplicación/infraestructura del backend. AFORO Web sigue siendo un cliente independiente que consume `/api/v1` vía proxy del mismo origen.
- **Principio II (Integridad Transaccional e Invariantes)**: Aprobado. Se preservan íntegramente `confirmSelection`, `CoreCheckout`, `/reservations/hold`, idempotencia de pagos (`/payments/demo`, `/payments/mercado-pago`) y QR Ed25519 sin alteraciones visuales sobre el bloque QR.
- **Principio III (Proporción Nativa y Calidad Visual)**: Aprobado. Se conserva `regression.test.ts` (`base.css`, `editorial.css`, `explore.css`, `home.css` inmutables; `0` usos de `zoom:`) aplicando la capa editorial Web 2.0 en `src/styles/web20.css`.
- **Principio IV (Honestidad Técnica)**: Aprobado. En producción (`VITE_AFORO_PUBLISHED_CATALOG=1`) se muestran únicamente eventos publicados reales de API Core (sin importar los 400 eventos sintéticos); el carrusel se etiqueta como *Selección editorial*; Google Maps sin clave usa fallback claramente identificado y las coordenadas sin calle verificada no muestran enlaces falsos de indicaciones.
- **Principio V (SDD y Trazabilidad)**: Aprobado. Documentado en `specs/022-aforo-web-2-0-integration-deploy/` y sincronizado con la matriz `specs/021-final-project-closure/matrix.md`.

## 2. Estrategia de Integración en `frontend/`

1. **Dependencia y activos**:
   - Instalar `gsap@3.13.0` en `frontend/package.json`.
   - Copiar activos multimedia de `lab/public/media/` y `lab/public/creditos.html` a `frontend/public/` (preservando `frontend/public/img/` y `frontend/public/fonts/`).
   - Añadir `frontend/.env.example` para `VITE_GOOGLE_MAPS_KEY` y `VITE_GOOGLE_MAPS_MAP_ID`.
2. **Capa de datos territoriales reales (`frontend/src/data/`)**:
   - Crear `peru-territory.ts` (26 unidades oficiales de `TERRITORY_QUOTAS`, resolución dinámica de departamento/provincia/unidad/UBIGEO para eventos reales de API Core y Studio, selección de Hero y Carrusel Editorial sobre `events` reales sin los 400 sintéticos).
   - Migrar `region-media.ts`, `territorial-directory.ts`, `peru-regions-geo.ts`, `peru-provinces-geo.ts`, `peru-city-coords.ts` (priorizando coordenadas reales `event.coordinates` de Studio/Core cuando existan).
   - Migrar `lib/experience-themes.ts`, `lib/geolocation.ts`, `lib/location-pref.ts`, `lib/google-maps-adapter.ts` y `vendor/react-bits/CircularCarousel.{tsx,css}`.
3. **Componentes y páginas (`frontend/src/`)**:
   - Migrar `CinematicHero.tsx`, `FeaturedCarouselSection.tsx`, `TerritorialPanoramaStrip.tsx`, `CityStripsSection.tsx`, `PeruInteractiveMap.tsx`, `CartographicCityMap.tsx` y `pages/LocalScenePage.tsx` (carga diferida).
   - Integrar `Chrome.tsx` (preservando `.account-menu`, `.account-guest`, `Carrito (N entrada/s)` y sesiones reales de `useSession()`), `CartDrawer.tsx` (preservando `.cart-line` y `Continuar con la compra →`), `TicketsModal.tsx` y `DigitalTicket.tsx` (QR Ed25519 real + estilo Carbon/3D), `Home.tsx` y `EventDetail.tsx` (identidad individual sobre ficha productiva).
   - Actualizar `router.tsx`, `App.tsx`, `lib/seo.ts`, `vite.config.ts`, `public/_headers` y `scripts/vercel-config.mjs` para ruta `/escena-local` y `geolocation=(self)`.
   - Añadir `frontend/src/styles/web20.css` importado al final de `src/styles/index.css` manteniendo inmutables `base.css`, `editorial.css`, `explore.css` y `home.css`.
4. **Verificación iterativa**:
   - `npm --prefix frontend run check` (unitarias + TS + build + metadata).
   - Suite Playwright E2E dedicada (`frontend/tests/web20-e2e.mjs`) validando 6 resoluciones, 10 ciclos Hero, 3 presets carrusel, estilos computados del directorio unificado, Escena Local, compra completa hasta Wallet + decodificación QR con `jsQR`, teclado, `reduced-motion` y comparación visual contra `lab/`.
   - Medición de rendimiento/accesibilidad (Lighthouse / Web Vitals + reporte de bundles).
   - Pruebas del backend/ecosistema si aplica para confirmar cero regresiones.
5. **Despliegue en Vercel (`cardbell/aforo-web`)**:
   - Construir artefacto prebuilt solo para `web` con `VITE_AFORO_CORE=1`, `VITE_AFORO_IDENTITY=1`, `VITE_AFORO_PUBLISHED_CATALOG=1`, `VITE_AFORO_UNVERIFIED_BUYER_MODE=1` y origen API Core `https://aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io`.
   - Publicar **Preview Deployment** (`vercel deploy --prebuilt --scope cardbell`), validar HTTPS, rutas, multimedia, proxy `/api/v1/catalog/published`, CORS y visual en navegador sin mutar producción.
   - Publicar **Producción** (`vercel deploy --prebuilt --prod --scope cardbell`), verificar `https://aforo-web-coral.vercel.app`, registrar ID de despliegue nuevo y procedimiento de rollback a `dpl_3oMfznmdmr4Y7Z9t7Cuc8nDD1CMi`.
