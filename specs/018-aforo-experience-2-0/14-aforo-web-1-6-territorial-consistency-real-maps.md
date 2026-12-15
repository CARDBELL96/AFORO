# 14 — AFORO Web 1.6 — Territorial Visual Consistency & Real Maps

**Fecha:** 2026-12-06  
**Rama:** `dev`  
**Entorno aislado:** `lab/` (`http://127.0.0.1:4180/web-1-1.html`)  
**Estado:** Implementado y verificado en laboratorio (`24/24` pruebas unitarias + `WEB16_BROWSER_OK` en Chromium `360–1920 px` + grabación `.webm`). **Bloqueo externo documentado**: `VITE_GOOGLE_MAPS_KEY` y `VITE_GOOGLE_MAPS_MAP_ID` no están configurados en el entorno local, por lo que **Google Maps Platform real NO se declara validado en vivo** hasta recibir dichas credenciales restringidas del Product Owner.

---

## 1. Decisiones y Alcance Respetado

- **Arquitectura preservada**: monolito modular ([ADR-001](../../docs/complementos/adrs/ADR-001-seleccion-estilo-monolito-modular.md)) y arquitectura hexagonal ([ADR-002](../../docs/complementos/adrs/ADR-002-adopcion-arquitectura-hexagonal.md)). No hubo cambios arquitectónicos que ameriten modificar ADRs o diagramas C4.
- **Sin cambios en producción ni componentes fuera de alcance**: `frontend/`, `studio/`, `access/`, `backend/`, `package.json` raíz, `lab/package.json`, `CinematicHero.tsx`, `TicketsModal.tsx`, `CartDrawer.tsx` y `Checkout.tsx` intactos.
- **Preservación histórica (`AGENTS.md` §8)**: se conservan íntegras las evidencias `lab/test-results/web-1-1/` a `web-1-5/`.

---

## 2. Directorio Territorial Panorámico Unificado

> [!NOTE]
> **Actualizado por AFORO Web 1.6.1 (2026-12-07)**: las condiciones de aceptación de esta sección que establecían una variante `compact` (`110–150 px`), encabezado independiente y buscador intermedio fueron **reemplazadas** en [`15-aforo-web-1-6-1-unified-territorial-directory.md`](15-aforo-web-1-6-1-unified-territorial-directory.md) por un directorio panorámico completamente unificado (sin diferenciación `featured`/`compact`, sin encabezado ni buscador intermedio, con botón centrado «Descubre más destinos del Perú» / «Mostrar menos destinos» y cero duplicados entre los 6 destacados y los 20 territorios restantes). Se conserva este registro histórico conforme a `AGENTS.md` §8.

- **Componente compartido**: [`TerritorialPanoramaStrip.tsx`](../../lab/src/web11/components/TerritorialPanoramaStrip.tsx) con variantes `variant="featured"` (6 ciudades destacadas) y `variant="compact"` (departamentos secundarios, altura real medida de **`138 px`** en escritorio, dentro del rango objetivo `110–150 px`).
- **Eliminación completa de tarjetas administrativas / miniaturas laterales**: `0` nodos `.w13-city-card` y `0` nodos `.w15-dir-strip`. Toda la presentación usa fotografía panorámica a ancho completo, overlay equilibrado, tipografía editorial grande, contador de eventos, expansión animada de provincias/ciudades y buscador territorial con revelación progresiva.
- **UBIGEO y códigos internos ocultos en la UI comercial**: conservados en los datos (`web11-catalog.ts`) y atributos `data-ubigeo` del DOM, eliminados de los rótulos visibles comerciales (verificado por prueba automática).
- **26 fotografías territorialmente correctas y diferenciadas** ([`region-media.ts`](../../lab/src/web11/data/region-media.ts), `0` reutilización entre regiones, todas registradas en [`lab/public/creditos.html`](../../lab/public/creditos.html)):
  - **6 panorámicas previas** (`/media/claude/`): Ayacucho, Lima Metropolitana, Cusco, Arequipa, La Libertad (Trujillo/Huanchaco), Loreto (Iquitos).
  - **13 panorámicas regionales generadas académicamente** (`/media/regions/`): Amazonas, Áncash, Apurímac, Cajamarca, Huancavelica, Huánuco, Ica, Lima Provincias, Madre de Dios, Moquegua, Pasco, Tumbes y Ucayali.
  - **7 fotografías verificadas de Wikimedia Commons** (`/media/regions/`): Callao (`CC BY-SA 2.0`), Junín (`Dominio Público`), Lambayeque (`CC BY-SA 3.0`), Piura (`CC BY 2.0`), Puno (`CC BY-SA 4.0`), San Martín (`CC BY 3.0`) y Tacna (`CC BY-SA 4.0`).

---

## 3. CircularCarousel sin `Wheel` y Migración Segura

En [`FeaturedCarouselSection.tsx`](../../lab/src/web11/components/FeaturedCarouselSection.tsx):

- **Eliminado `Wheel`** del selector público; se conservan exclusivamente **`Cylinder`**, **`Orbit`** y **`Panorama`** con sus geometrías originales de React Bits, aprovechando mejor el escenario (`cardWidth` ampliado).
- **Migración automática de preferencias persistidas**: `normalizeCarouselPreset()` migra silenciosamente cualquier valor persistido `'wheel'` en `localStorage` (`aforo-web-carousel-preset`) hacia `'cylinder'` sin errores (verificado en Chromium inyectando `'wheel'` previo a la carga).
- Se preservan autoplay, pausa/reanudar, arrastre con inercia, teclado, navegación circular, fallback en `reduced-motion` y ausencia de duplicados (Madre de Dios: `01/06`).

---

## 4. Integración Cartográfica Real (Google Maps Platform) y Bloqueo Externo

En [`google-maps-adapter.ts`](../../lab/src/web11/lib/google-maps-adapter.ts), [`CartographicCityMap.tsx`](../../lab/src/web11/components/CartographicCityMap.tsx), [`LocalScenePage.tsx`](../../lab/src/web11/pages/LocalScenePage.tsx) y [`lab/.env.example`](../../lab/.env.example):

- **Integración completada en el adaptador existente** (mismo contrato que `studio/src/geography.ts`, sin crear adaptadores redundantes):
  - Carga bajo demanda (singleton) únicamente al ingresar a Ciudad/Recinto.
  - Marcadores personalizados de precios (`AdvancedMarkerElement`), agrupación espacial sensible al zoom (`zoom_changed`), ajuste automático de cámara (`fitBounds`), sincronización bidireccional `mapa ↔ tarjetas`, vista previa flotante y «Buscar en esta zona» sobre `getBounds()`.
  - Experiencia escritorio simultánea (Airbnb) y **panel inferior móvil expandible/colapsable** (`.w16-mobile-sheet`) verificado en `390 px`.
  - Coordenadas sintéticas DEMO claramente diferenciadas (`verifiedStreet: false`) sin presentarlas nunca como direcciones reales de calle.
- **Estado de credenciales y bloqueo externo**:
  - Se comprobó (sin exponer valores) que `VITE_GOOGLE_MAPS_KEY` y `VITE_GOOGLE_MAPS_MAP_ID` no existen actualmente en el entorno.
  - Se dejó preparada la plantilla [`lab/.env.example`](../../lab/.env.example) con instrucciones de restricción por referente HTTP (`http://127.0.0.1:4180/*`, `http://localhost:4180/*`), API (`Maps JavaScript API`) y cuotas diarias.
  - **Honestidad técnica**: `googleMapsRealValidated: false` en `report.json`. Google Maps Platform real queda **pendiente de validación en vivo** en cuanto el Product Owner proporcione ambas variables en `lab/.env.local`. Mientras tanto opera únicamente el fallback honesto.

---

## 5. Resultados de Quality Gates y Evidencias (`lab/test-results/web-1-6/`)

- **`npm --prefix lab run check`**: **24 / 24 pruebas unitarias aprobadas**, `0` fallidas, `tsc --noEmit` sin errores, `vite build` limpio (`web11-*.js` = `199.25 kB` / `53.16 kB` gzip; `CartographicCityMap` diferido en `15.22 kB`).
- **`node lab/tests/web11-browser.mjs` (Chromium)**: **`WEB16_BROWSER_OK`**, `0` errores de consola/página, `0` peticiones externas:
  - Corrección iterativa real aplicada tras el primer fallo de compuerta: la franja panorámica secundaria midió `188 px` por `min-height` heredado en `.w12-strip__bar`; se ajustó a **`138 px`** (verificado dentro de `110–150 px`).
  - **Desborde horizontal**: **`0 px`** en **360, 390, 768, 1024, 1440 y 1920 px**.
  - Regresiones verificadas: Hero (10 ciclos + retorno a 0), Carrito Carbon, Checkout y Wallet 3D con QR `#ffffff`/`#000000` (`128 px`).
- **Evidencias preservadas**: `01-carousel-cylinder-desktop.png`, `02-carousel-orbit-desktop.png`, `03-carousel-panorama-desktop.png`, `04-directorio-panoramico-desktop.png`, `05-directorio-panoramico-expandido-desktop.png`, `06-escena-ciudad-desktop.png`, `07-escena-marcador-preview-desktop.png`, `08-directorio-panoramico-360-mobile.png`, `09-escena-mobile-sheet-390.png`, `recorrido-web-1-6.webm` y `report.json`.

---

## 6. Pendientes

1. **Activación y validación en vivo de Google Maps Platform**: requiere que el Product Owner coloque `VITE_GOOGLE_MAPS_KEY` y `VITE_GOOGLE_MAPS_MAP_ID` (restringidos por origen, API y cuota) en `lab/.env.local` y autorice una corrida de verificación con red hacia Google Maps.
2. **Aprobación artística final** del Product Owner y revisión independiente de seguridad (Carbon) antes de migrar a `frontend/`.
