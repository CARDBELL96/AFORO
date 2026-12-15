# 15 — AFORO Web 1.6.1 — Unified Territorial Directory

**Fecha:** 2026-12-07  
**Rama:** `dev`  
**Entorno aislado:** `lab/` (`http://127.0.0.1:4180/web-1-1.html`)  
**Estado:** Implementado y verificado en laboratorio (`25/25` pruebas unitarias + `WEB161_BROWSER_OK` en Chromium `360–1920 px` + grabación `.webm`). Reemplaza las condiciones de aceptación de Web 1.6 que exigían una variante `compact` (`110–150 px`), encabezado independiente y buscador intermedio para los territorios secundarios.

---

## 1. Problema Corregido y Decisión de Supersesión

En AFORO Web 1.6 ([`14-aforo-web-1-6-territorial-consistency-real-maps.md`](14-aforo-web-1-6-territorial-consistency-real-maps.md)) existían dos tratamientos visuales distintos (`variant="featured"` y `variant="compact"` de `138 px`), además de una sección independiente «Explorar todos los departamentos y ciudades» con encabezado, descripción y buscador intermedio que rompía la continuidad visual y duplicaba las 6 unidades destacadas dentro de la lista inferior.

**Actualización de condiciones de aceptación (supersede la variante `compact` de Web 1.6):**

1. El directorio territorial es **una sola secuencia panorámica continua** bajo `#ciudades`, sin encabezado intermedio, sin descripción adicional y sin buscador intermedio.
2. Inmediatamente debajo de los 6 destinos destacados aparece un botón centrado: **`Descubre más destinos del Perú`**.
3. Al pulsarlo (clic o teclado `Enter`/`Space`), los **20 territorios restantes** se despliegan con transición fluida (`grid-template-rows: 0fr → 1fr` respetando `prefers-reduced-motion`) como continuación directa (`0 px` de separación) usando **exactamente el mismo componente, dimensiones, tipografía, espaciado, alineación, overlay fotográfico, contador de eventos, flecha (`20 px`) y expansión individual**.
4. Se elimina por completo la diferenciación `featured`/`compact` en TSX y CSS.
5. Al estar expandido, el botón centrado cambia a **`Mostrar menos destinos`** y contrae nuevamente el directorio cerrando cualquier franja secundaria abierta.
6. **Cero duplicados por identificador interno**: las 26 unidades de `TERRITORY_QUOTAS` se particionan en [`territorial-directory.ts`](../../lab/src/web11/data/territorial-directory.ts) por `unitId` canónico (`ayacucho`, `lima-metro`, `cusco`, `arequipa`, `la-libertad`, `loreto` en los 6 destacados; las 20 unidades restantes en orden alfabético español, conservando `lima-prov` como unidad diferenciada de `lima-metro`).

---

## 2. Alcance Respetado (Sin Efectos Colaterales)

- **Archivos nuevos**: [`lab/src/web11/data/territorial-directory.ts`](../../lab/src/web11/data/territorial-directory.ts), [`specs/018-aforo-experience-2-0/15-aforo-web-1-6-1-unified-territorial-directory.md`](15-aforo-web-1-6-1-unified-territorial-directory.md).
- **Archivos modificados**: [`TerritorialPanoramaStrip.tsx`](../../lab/src/web11/components/TerritorialPanoramaStrip.tsx), [`CityStripsSection.tsx`](../../lab/src/web11/components/CityStripsSection.tsx), [`web11-evolution.css`](../../lab/src/web11/styles/web11-evolution.css) (solo sección 13), [`web11.test.mjs`](../../lab/tests/web11.test.mjs), [`web11-browser.mjs`](../../lab/tests/web11-browser.mjs), [`14-aforo-web-1-6-territorial-consistency-real-maps.md`](14-aforo-web-1-6-territorial-consistency-real-maps.md), [`README.md`](README.md) y [`tasks.md`](tasks.md).
- **Sin cambios**: Google Maps / Escena Local (`google-maps-adapter.ts`, `CartographicCityMap.tsx`, `LocalScenePage.tsx`), `FeaturedCarouselSection.tsx`, `CinematicHero.tsx`, `TicketsModal.tsx`, `CartDrawer.tsx`, `Checkout.tsx`, `lab/public/creditos.html`, `lab/package.json`, `frontend/`, `studio/`, `access/`, `backend/` y todas las evidencias históricas `lab/test-results/web-1-1/` hasta `web-1-6/`.

---

## 3. Ciclo Iterativo de Verificación y Ajustes

1. **Iteración 1 (Chromium E2E)**: La aserción estricta de 36 propiedades computadas detectó diferencia únicamente en `imgFilter` (`brightness(0.68)` vs `brightness(0.54)`) porque el cursor quedaba posicionado sobre `Amazonas` al desplegarse (`:hover` accidental). Se movió el cursor a `(0, 0)` antes de muestrear estilos en reposo sin debilitar la aserción.
2. **Iteración 2 (Inspección visual de capturas)**: Al revisar `01-directorio-antes-expandir-desktop.png` y `03-directorio-pie-mostrar-menos-desktop.png` se detectó asimetría vertical en el botón centrado (`padding-top: 2.4rem` vs `padding-bottom: 0.4rem` pegado al borde de la siguiente sección). Se corrigió a `padding-block: clamp(1.75rem, 3vw, 2.4rem)`, se recompiló, se reejecutó Chromium y se verificó visualmente la simetría en `1440 px` y `360 px`.

---

## 4. Resultados Medidos y Evidencias (`lab/test-results/web-1-6-1/`)

- **`npm --prefix lab run check`**: **25 / 25 pruebas unitarias aprobadas**, `0` fallidas, `tsc --noEmit` sin errores, `vite build` limpio (`web11-*.js` = `198.79 kB` / `53.11 kB` gzip).
- **`node lab/tests/web11-browser.mjs` (`WEB161_BROWSER_OK`)**: `0` errores de consola, página ni red externa; `seamGapPx: 0`; `featuredCount: 6`, `remainingCount: 20`, `totalCount: 26`, `uniqueTerritoryIds: 26`, `uniquePanoramas: 26`; expansión por teclado (`Enter`), contracción con «Mostrar menos destinos», expansión individual de destino secundario (`Amazonas`) y navegación hacia evento y Escena Local (`Puno`) verificadas.

### Comparativa de estilos computados (Destacada `Cusco` vs Secundaria `Puno` / `Amazonas`)

| Resolución | Overflow antes | Overflow después | Altura destacada | Altura secundaria | `font-size` título | 36 propiedades computadas |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **360 px** | `0 px` | `0 px` | `208 px` | `208 px` | `33.6 px` | Idénticas |
| **390 px** | `0 px` | `0 px` | `208 px` | `208 px` | `33.6 px` | Idénticas |
| **768 px** | `0 px` | `0 px` | `190 px` | `190 px` | `38.4 px` | Idénticas |
| **1024 px** | `0 px` | `0 px` | `154 px` | `154 px` | `51.2 px` | Idénticas |
| **1440 px** | `0 px` | `0 px` | `188 px` | `188 px` | `65.6 px` | Idénticas |
| **1920 px** | `0 px` | `0 px` | `188 px` | `188 px` | `65.6 px` | Idénticas |

- **Evidencias preservadas en `lab/test-results/web-1-6-1/`**:
  - `01-directorio-antes-expandir-desktop.png`
  - `02-directorio-despues-expandir-desktop.png`
  - `03-directorio-pie-mostrar-menos-desktop.png`
  - `04-directorio-secundario-expandido-desktop.png`
  - `05-directorio-antes-360-mobile.png`
  - `06-directorio-despues-360-mobile.png`
  - `07-directorio-despues-768-tablet.png`
  - `recorrido-web-1-6-1.webm`
  - `report.json`
- **Bloqueo externo sin cambios**: `googleMapsRealValidated: false` (Google Maps Platform continúa pendiente de credenciales `VITE_GOOGLE_MAPS_KEY` y `VITE_GOOGLE_MAPS_MAP_ID` en `lab/.env.local`).
