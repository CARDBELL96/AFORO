# 13 — AFORO Web 1.5 — Territorial Discovery & Experience Polish

**Fecha:** 2026-12-06  
**Rama:** `dev`  
**Entorno aislado:** `lab/` (`http://127.0.0.1:4180/web-1-1.html`)  
**Estado:** Implementado y verificado mediante ciclo iterativo de compuertas de calidad (`22/22` pruebas unitarias + `WEB15_BROWSER_OK` en Chromium `360–1920 px` + grabación `.webm`), **pendiente de aprobación artística final del Product Owner y revisión independiente de Carbon antes de migrar cambios a `frontend/`**.

---

## 1. Propósito y Fronteras Respetadas

**AFORO Web 1.5** evoluciona directamente sobre **AFORO Web 1.4** sin reconstruir la aplicación ni alterar funcionalidades aprobadas:

- **Fronteras intactas**: monolito modular ([ADR-001](../../docs/complementos/adrs/ADR-001-seleccion-estilo-monolito-modular.md)) y arquitectura hexagonal ([ADR-002](../../docs/complementos/adrs/ADR-002-adopcion-arquitectura-hexagonal.md)); cero cambios en `frontend/`, `studio/`, `access/`, `backend/`, `package.json` raíz, `lab/package.json`, base de datos o despliegue.
- **Sin modificaciones a Hero, Wallet, Carrito ni Checkout**: se conservaron intactos tras verificarse que no presentaron regresiones.
- **Cero dependencias npm nuevas** y **cero peticiones externas** en ejecución offline (verificado por red en Chromium).
- **Preservación histórica (`AGENTS.md` §8)**: se conservan íntegramente `lab/test-results/web-1-1/`, `web-1-2/`, `web-1-3/` y `web-1-4/`, además de los laboratorios previos.

---

## 2. Recuperación de CircularCarousel (4 Presets Originales sin Duplicados)

En [`FeaturedCarouselSection.tsx`](../../lab/src/web11/components/FeaturedCarouselSection.tsx) y [`web11-catalog.ts`](../../lab/src/web11/data/web11-catalog.ts):

- **4 presets nativos de React Bits recuperados**: `Cylinder`, `Orbit`, `Wheel` y `Panorama`, reutilizando directamente `lab/src/vendor/react-bits/CircularCarousel.tsx` y `CircularCarousel.css` sin forzar `tilt`/`curve`/`perspective` fijos que rompían las geometrías originales de `Orbit`, `Wheel` y `Panorama`.
- **Selector visual compacto** en Carbon/Lime con navegación por teclado (`ArrowLeft`/`ArrowRight`), arrastre con inercia (`momentum={0.62}`), `snap`, autoplay (`drift`), pausa/reanudar, `pauseOnHover` y fallback automático a lista en `prefers-reduced-motion: reduce`.
- **Cero duplicación y mayor diferenciación artística**: `getTrendingEvents()` limita a un máximo de **10** eventos únicos, prioriza piezas visuales distintas sobre un pool ampliado de 16 recursos locales verificados (10 obras `/media/claude/` + 6 fotografías CC BY en `/media/`) y **nunca rellena artificialmente** territorios con menos de 10 elegibles (p. ej. Madre de Dios muestra `01/06`).

---

## 3. Rediseño del Directorio Territorial y Corrección UBIGEO

### 3.1 Corrección de integridad territorial y UBIGEO ([`web11-catalog.ts`](../../lab/src/web11/data/web11-catalog.ts))

- Se eliminó un defecto heredado en los 20 eventos base de Web 1.0 que asignaba `ubigeo: '150101'` (Lima) por defecto a ciudades de provincia y registraba `Trujillo`, `Huancayo` e `Iquitos` como departamentos propios en lugar de `La Libertad` (`130101`), `Junín` (`120101`) y `Loreto` (`160101`).
- Los **420 eventos DEMO** ahora distinguen explícitamente `department`, `territoryUnit`, `province`, `city`, `district` y código `ubigeo` de 6 dígitos verificado.
- Se distinguen explícitamente las **25 divisiones oficiales** (24 departamentos + Provincia Constitucional del Callao) de las **26 unidades comerciales internas de AFORO** (`Lima Metropolitana 1501` y `Lima Provincias LP-15`), cuya suma exacta de eventos es **420**.

### 3.2 Franjas fotográficas compactas ([`CityStripsSection.tsx`](../../lab/src/web11/components/CityStripsSection.tsx))

- Se conservaron las **6 franjas panorámicas amplias** de ciudades destacadas (Ayacucho, Lima, Cusco, Arequipa, Trujillo e Iquitos).
- Se **eliminaron por completo las tarjetas pequeñas de estilo administrativo** (`0` nodos `.w13-city-card`).
- Se implementó el directorio general con **franjas fotográficas compactas expandibles** (`.w15-dir-strip`), fotografía territorial representativa con `loading="lazy"`, nombre correcto, taxonomía y UBIGEO real, conteo real de eventos DEMO, expansión (`+ / −`) con desglose de provincias/ciudades/distritos y 3 vistas previas, acceso directo a Escena Local, buscador territorial sin tildes y revelación progresiva (6 franjas iniciales + expansión bajo demanda a las 26 unidades).

---

## 4. Escena Local: Transición Cartográfica Progresiva (Airbnb × Google Maps × Fallback Honesto)

Flujo progresivo completo con persistencia en URL (`?region=&province=&city=&venue=`) y breadcrumbs en [`LocalScenePage.tsx`](../../lab/src/web11/pages/LocalScenePage.tsx):

`Perú (Nivel 1)` → `Departamento (Nivel 2)` → `Provincia (Nivel 3)` → `Ciudad (Nivel 4 — transición cartográfica)` → `Recinto (Nivel 5)` → `Evento (Nivel 6 · #/eventos/:slug)`

- **Niveles 1–3**: se conserva el mapa artístico en relieve ([`PeruInteractiveMap.tsx`](../../lab/src/web11/components/PeruInteractiveMap.tsx)) con 26 geometrías departamentales y **195 provincias únicas INEI** cargadas diferidamente (`11` provincias exactas en Ayacucho).
- **Niveles 4–5 ([`CartographicCityMap.tsx`](../../lab/src/web11/components/CartographicCityMap.tsx), chunk diferido de `13.31 kB`)**: transición visual suave hacia vista cartográfica interactiva inspirada en Airbnb:
  - **Adaptador Google Maps Platform opcional** ([`google-maps-adapter.ts`](../../lab/src/web11/lib/google-maps-adapter.ts)): reutiliza el patrón oficial de `studio/src/geography.ts` (`VITE_GOOGLE_MAPS_KEY` y `VITE_GOOGLE_MAPS_MAP_ID`, carga dinámica vía `google.maps.importLibrary('maps')` y `'marker'`). No almacena ni expone claves privadas; en producción la clave pública debe restringirse por dominio HTTP Referrer, APIs permitidas y cuotas.
  - **Fallback cartográfico referencial honesto** (activo cuando Google Maps no está configurado): lienzo Mercator oscuro interactivo con retícula de latitud/longitud, barra de escala en kilómetros, zoom/arrastre, **marcadores de precio** (`S/ 35`, `Libre`), **agrupación espacial de marcadores cercanos**, **sincronización bidireccional mapa ↔ tarjetas**, **vista previa flotante al pulsar un marcador**, botón **«Buscar en esta zona»** y retorno directo **«← Mapa territorial»**. Declara explícitamente: *«Fallback cartográfico referencial DEMO · Google Maps Platform no configurado (no es cartografía real de calles)»*.
  - **Honestidad geográfica ([`peru-city-coords.ts`](../../lab/src/web11/data/peru-city-coords.ts))**: las coordenadas son centros urbanos/distritales de referencia DEMO (`verifiedStreet: false`). El enlace de indicaciones externas (`https://www.google.com/maps/dir/?...`) se activa **únicamente cuando existen coordenadas verificadas** y permanece desactivado con aviso explícito para recintos ficticios DEMO.

---

## 5. Ciclo Iterativo de Quality Gates y Correcciones Visuales

Se aplicó el ciclo completo **Implementar → Probar → Capturar → Inspeccionar → Corregir → Volver a probar**:

| Iteración | Hallazgo detectado | Corrección aplicada | Verificación posterior |
| :--- | :--- | :--- | :--- |
| **Ciclo 1 (`tsc`)** | Propiedades `banner` y `culturalCopy` no existían en `PeruRegionGeo` (`panorama` y `culturalNote`). | Alineación de propiedades en `LocalScenePage.tsx`. | `tsc --noEmit` con `0` errores. |
| **Ciclo 2 (Inspección visual)** | En `07`/`08`, `<select>` aparecían blancos y los chips de género perdieron bordes; en `02`–`04`, hover sobre preset Lime activo cambiaba el texto a blanco; a `360 px` hubo desborde de `166 px`. | Unificación de selectores `.w14-filterbar__select` y `.w14-genre-chip`, contraste `:not(.is-on)` en `.w15-presets__btn`, pistas `minmax(0, 1fr)` en `.w15-dir__list` y mayor separación de pines DEMO. | Contraste y barra Carbon restaurados; desborde reducido de `166 px` a `75 px`. |
| **Ciclo 3 (`360 px` Inicio y Escena)** | Botones largos con `white-space: nowrap` en `.w15-dir__more` (`75 px`) y `.w15-carto` (`18 px`) desbordaban a `360 px`. | `white-space: normal`, `max-width: 100%` y `grid-template-columns: minmax(0, 1fr)` en `.w15-carto` y `.w15-dir__more`. | **`0 px` de desborde en las 6 resoluciones** (`360, 390, 768, 1024, 1440, 1920 px`). |

---

## 6. Resultados Automatizados y Evidencias (`lab/test-results/web-1-5/`)

- **`npm --prefix lab run check`**:
  - Pruebas unitarias (`node --test`): **22 / 22 aprobadas, 0 fallidas**.
  - Chequeo estático (`tsc --noEmit`): **0 errores**.
  - `vite build`: `web11-*.js` en **`196.65 kB` (`51.76 kB` gzip)** con chunks diferidos para `CartographicCityMap` (`13.31 kB`), `PeruInteractiveMap` (`14.25 kB`), `peru-regions-geo` (`151.59 kB`) y `peru-provinces-geo` (`140.33 kB`).
- **`node lab/tests/web11-browser.mjs` (Chromium)**:
  - Resultado: **`WEB15_BROWSER_OK`**, `0` errores de consola/página, `0` peticiones externas.
  - Verificados: 4 presets (`Cylinder`, `Orbit`, `Wheel`, `Panorama`), arrastre, pausa/reanudar, Madre de Dios `01/06` sin duplicados, `0` tarjetas administrativas, 26 unidades en directorio compacto, 11 provincias en Ayacucho, transición a `data-map-view="cartographic"` + fallback honesto, sincronización bidireccional, vista previa de marcador, «Buscar en esta zona», geolocalización concedida y denegada, regresión completa de Hero (10 ciclos + retorno a 0), Carrito, Checkout y Wallet 3D con QR `#ffffff`/`#000000` (`128 px`), `reduced-motion` y `0 px` de desborde en **360, 390, 768, 1024, 1440 y 1920 px**.
- **Capturas y video preservados**:
  - `01-carousel-cylinder-desktop.png`, `02-carousel-orbit-desktop.png`, `03-carousel-wheel-desktop.png`, `04-carousel-panorama-desktop.png`
  - `05-directorio-franjas-compactas-desktop.png`, `06-directorio-franja-expandida-desktop.png`
  - `07-escena-cartografica-ciudad-desktop.png`, `08-escena-marcador-preview-desktop.png`
  - `09-directorio-360-mobile.png`, `10-escena-carto-768-tablet.png`
  - `recorrido-web-1-5.webm` y `report.json`

---

## 7. Limitaciones y Pendientes Declarados

1. **Google Maps Platform (bloqueo externo de credenciales)**: el adaptador está integrado y listo para recibir `VITE_GOOGLE_MAPS_KEY` y `VITE_GOOGLE_MAPS_MAP_ID` restringidos por dominio, APIs y cuotas; sin configuración autorizada en el entorno local, opera automáticamente el fallback cartográfico referencial DEMO.
2. **Coordenadas de recintos DEMO**: los recintos del catálogo de laboratorio son demostrativos y utilizan centros urbanos/distritales de referencia (`verifiedStreet: false`), por lo que las indicaciones externas permanecen desactivadas hasta contar con recintos reales verificados.
3. **Corte censal provincial del GeoJSON**: el archivo `peru_provincial_simple.geojson` corresponde al corte INEI 2007 (`195` provincias únicas; Putumayo, creada en 2014 por Ley 30186, permanece agrupada en Maynas hasta incorporar un corte cartográfico oficial INEI posterior).
4. **Aprobación pendiente**: revisión artística final del Product Owner y auditoría independiente de seguridad (Carbon) antes de migrar cambios a `frontend/`.
