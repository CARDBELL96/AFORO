# Spec 018 — Documento 10: AFORO Web 1.2 — Creative Refinement

**Estado:** Segunda iteración de refinamiento visual, navegación y descubrimiento comercial completada y verificada en `lab/`; pendiente de aprobación artística y funcional del Product Owner  
**Fecha:** 2026-12-05  
**Base evolutiva:** Evolución incremental directa sobre **AFORO Web 1.1** ([`09-aforo-web-1-1-evolution-lab.md`](09-aforo-web-1-1-evolution-lab.md)), montada en [`http://127.0.0.1:4180/web-1-1.html`](http://127.0.0.1:4180/web-1-1.html) sin crear un laboratorio aparte y preservando intactas las versiones previas (`/#/`, `/#/claude-experience`, `/#/advanced-motion`, `/#/corte-creativo`).  
**Rama de trabajo:** `dev` (sin commits, sin push, sin merges, sin cambios en producción)

---

## 1. Resumen de Evolución: AFORO Web 1.1 vs AFORO Web 1.2

| Área | AFORO Web 1.1 (iteración previa) | AFORO Web 1.2 (Creative Refinement) |
| :--- | :--- | :--- |
| **Hero de portada** | Composición de 2 columnas (texto izquierda + monolito 3D derecha) con 3 CTAs compitiendo por atención | **Hero cinematográfico panorámico de extremo a extremo** con 10 conciertos destacados DEMO (fotografía panorámica verificada), crossfade y Ken Burns controlado, parallax GSAP ScrollTrigger, tipografía integrada, indicador de progreso de 10 segmentos, pausa/navegación manual y único CTA comercial principal en Coral: **`Ver evento →`** |
| **CircularCarousel** | Botones técnicos `Cylinder` / `Orbit`, afiches cuadrados `215 px` con margen vacío y catálogo fijo | Sección comercial **«En tendencia cerca de ti»** sin jerga técnica (`Cylinder`/`Orbit` eliminados), afiches verticales de mayor presencia (`284 px` escritorio, proporción `0,82`, `cornerRadius: 20`), selector territorial (**Cerca de ti** vs **Nacional** con 12 ubicaciones sincronizadas con `globalCity`), aclaración honesta *"Selección editorial DEMO · Sin métricas reales de popularidad"* y **cero duplicación** respecto al Hero |
| **Organización del inicio** | Exposición masiva de catálogo y secciones redundantes (`PulseCatalogSection`, `CategoriesMosaicSection`, `PeruDiscoverySection`) + `04 Sonidos` en cabecera | Secuencia comercial depurada: **Cabecera comercial (`01 Cartelera`, `02 Escena Local`, `03 En tendencia`, `04 Ciudades`) → Hero cinematográfico → En tendencia cerca de ti → Cada ciudad tiene su ritmo (6 franjas panorámicas desplegables) → Explora el Perú (mapa SVG interactivo) → Cierre útil → Footer**. `Sonidos` retirado de la navegación principal; el catálogo completo de 420 eventos permanece íntegro en `#/eventos` |
| **Ciudades en portada** | Selector tabular acotado en `PeruDiscoverySection` | **«Cada ciudad tiene su ritmo»** ([`CityStripsSection.tsx`](../../lab/src/web11/components/CityStripsSection.tsx)): 6 franjas panorámicas de extremo a extremo (`Ayacucho`, `Lima`, `Cusco`, `Arequipa`, `Trujillo`, `Iquitos`) priorizando automáticamente la ubicación elegida por el usuario, conteo real calculado sobre los 420 eventos DEMO, expansión animada con 4 eventos disponibles y enlace directo a toda la cartelera de la ciudad |
| **Perú en relieve** | Imagen estática de fondo con 11 botones superpuestos | **Mapa SVG interactivo + GSAP** ([`PeruInteractiveMap.tsx`](../../lab/src/web11/components/PeruInteractiveMap.tsx)) construido sobre **26 geometrías geográficas verificadas** (24 departamentos + Callao, diferenciando **Lima Metropolitana** y **Lima Provincias**), iluminación regional al hover/foco, selección por teclado/tacto, zoom `+`/`−`/`Todo el Perú`, arrastre de paneo, enfoque animado por región con GSAP, nodos urbanos matemáticos, barra HUD fuera del polígono (sin cubrir Tacna ni Moquegua) y estado explícito de Google Maps Platform pendiente |
| **Sistema visual corporativo** | Variantes de negro (`#08090c`), lima (`#dcf879`) y coral (`#ff5a36`) con radios heterogéneos | **Tokens corporativos unificados**: Carbon `#101114`, Cream `#F4F0E8`, Coral `#FF5538` (acción comercial), Lime `#D8F36A` (descubrimiento/selección) y escala coherente de bordes (`12 px` controles, `20 px` tarjetas, `28 px` paneles, cápsula `999 px` en botones principales, `0` en panorámicas full-bleed) |
| **Identidad por concierto** | 6 presets base (Jazz en fondo claro crema) | **6 presets refinados y acotados** a afiches, fichas individuales y Wallet 3D (`Indie`, `Electrónica`, `Rock / Underground`, `Cultura peruana`, `Jazz` en azul noche de sala `#0E1A2B` + latón dorado `#C9A46B`, `Urbano`), compatibles con `EventExperienceV1` y sin CSS/HTML/JS arbitrario |

---

## 2. Procedencia Cartográfica y de Activos (Sin Datos Inventados)

1. **Geometrías territoriales verificadas ([`lab/src/web11/data/peru-regions-geo.ts`](../../lab/src/web11/data/peru-regions-geo.ts))**:
   - **Fuente:** `juaneladio/peru-geojson` (límites administrativos simplificados derivados del INEI).
   - **Commit fijado:** `3213eeb1bbe537f88dead45a2aadaa276fa9451d`.
   - **Archivos procesados:** `peru_departamental_simple.geojson` (23 departamentos distintos de Lima + Provincia Constitucional del Callao) y `peru_provincial_simple.geojson` (Provincia de Lima como **Lima Metropolitana** `1501` y las 9 provincias restantes como **Lima Provincias** `1508`).
   - **Proyección y nodos:** Equirectangular compensada por $\cos(-9.2^\circ)$ en `viewBox="0 0 560 760"`, con simplificación Douglas-Peucker preservando polígonos compactos (Callao, Tumbes, Lima Metropolitana). Los centroides urbanos están derivados matemáticamente de los polígonos verificados; **no se inventaron coordenadas, límites ni distancias**.
   - **Tecnología elegida:** SVG nativo + GSAP (ya instalado en `lab/`), evaluado y aprobado antes de añadir librerías WebGL/cartográficas externas.
2. **Fotografía panorámica**:
   - Los 10 conciertos del Hero reutilizan las fotografías panorámicas locales verificadas en `/img/events/photography/*-wide-1280.webp` (servidas en modo solo lectura desde `frontend/public/img` vía `serveFrontendImg()`).
   - Para la franja de Lima en *Cada ciudad tiene su ritmo* se generó localmente [`lab/public/media/claude/city-lima.jpg`](../../lab/public/media/claude/city-lima.jpg) (sin texto ni rostros, atribuida en `lab/public/creditos.html`); las demás ciudades reutilizan obras panorámicas locales ya presentes en `lab/public/media/claude/`.

---

## 3. Verificación Automatizada y Resultados Medidos

### 3.1 Suite unitaria, tipado y build (`npm --prefix lab run check`)
- **Pruebas unitarias (`node --test`)**: **18 / 18 aprobadas** (`0` fallidas), incorporando 3 pruebas específicas de Web 1.2 en [`lab/tests/web11.test.mjs`](../../lab/tests/web11.test.mjs):
  - 10 conciertos panorámicos del Hero sin ninguna superposición con los eventos de `getTrendingEvents` (local y nacional).
  - Integridad 1-a-1 de las **26 geometrías verificadas** en `PERU_REGIONS_GEO` respecto a `TERRITORY_QUOTAS` (incluyendo `Lima Metropolitana`, `Lima Provincias` y `Callao`) y disponibilidad de $\ge 6$ eventos DEMO en cada territorio.
  - Preservación de los 420 eventos, las 6 identidades declarativas, el bloqueo `LAB_ISOLATED` y la decodificación `jsQR` del pase DEMO.
- **Compilación**: `tsc --noEmit` sin errores y Vite multi-página limpio (`web11` JS `232,90 kB` / `66,62 kB` gzip incluyendo las 26 geometrías SVG; CSS `160,05 kB` / `29,85 kB` gzip).

### 3.2 Suite Chromium E2E (`node lab/tests/web11-browser.mjs`)
- **Resultado:** `WEB12_BROWSER_OK` (`0` errores de consola, `0` `pageerror`, `0` peticiones externas, `0` peticiones mutadoras).
- **Métricas verificadas localmente** (entorno local de laboratorio; no equivalen a métricas de producción):
  - Tokens corporativos leídos en runtime: `--carbon: #101114`, `--cream: #f4f0e8`, `--coral: #ff5538`, `--lime: #d8f36a`.
  - Navegación: `hasSonidosInNav: false`.
  - Hero: `10` segmentos de progreso, avance manual verificado (`The 1975 — AFORO Sessions` → `RÜFÜS DU SOL — After Dark`), pausa funcional, `overflow: 0 px`.
  - Carrusel comercial: `hasCylinderOrOrbit: false`, `cardsRendered: 10`, cambio de ubicación local (`Ayacucho` → `Cusco` → `Nacional`).
  - Franjas de ciudades: `stripCount: 6`, `openCards: 4` al desplegar `Lima`.
  - Mapa interactivo SVG: `mapRegions: 26`, clic directo sobre Cusco (tras corregir `pointer-events: none` en nodos decorativos) y zoom interactivo (`+`).
  - Catálogo completo: `"420 eventos"` en `#/eventos`.
  - Regresión comercial DEMO completa: Ficha Underground + Ficha Jazz → `TicketPicker` → `CartDrawer` → `Checkout` → Confirmación `#/compra/AFR-ORDER-...` → **Wallet 3D** con QR plano verificado (`#ffffff` / `#000000`, `128×128 px`).
  - Responsive: `360×800` (`overflow: 0 px`, `barHeight: 64 px`), `390×844` Escena Local (`overflow: 0 px`), `1440×900` (`overflow: 0 px`) y `1920×1080` (`overflow: 0 px`).
  - Accesibilidad y movimiento reducido: `prefers-reduced-motion: reduce` desactiva autoplay del Hero y despliega vista lista de 10 tarjetas en *En tendencia cerca de ti*.

### 3.3 Evidencias locales generadas (`lab/test-results/web-1-2/`)
- Video interactivo: `recorrido-web-1-2.webm` y reporte estructurado `report.json`.
- Capturas desktop (`1440×900` y `1920×1080`): `01-hero-cinematico-desktop.png`, `01-home-1920-wide.png`, `02-tendencia-local-desktop.png`, `03-ciudades-franjas-desktop.png`, `03b-home-peru-preview-desktop.png`, `04-escena-local-mapa-desktop.png`, `05-catalogo-420-desktop.png`, `06-ficha-underground-desktop.png`, `06-ficha-jazz-desktop.png`, `07-wallet-3d-desktop.png`.
- Capturas móvil (`360×800` y `390×844`): `01-home-360-mobile.png`, `04-escena-local-390-mobile.png`.
- Las evidencias anteriores de **AFORO Web 1.1** se conservan intactas en `lab/test-results/web-1-1/` para comparación directa.

---

## 4. Limitaciones y Pendientes

1. **Google Maps Platform**: permanece pendiente de configuración y clave restringida; los recintos DEMO no muestran pines satelitales ni distancias ficticias.
2. **Popularidad editorial DEMO**: «En tendencia cerca de ti» utiliza curaduría determinista etiquetada como DEMO hasta disponer de telemetría real en el backend.
3. **Activos panorámicos regionales dedicados**: `city-lima.jpg` cuenta con fotografía panorámica propia; para producción se recomienda producir panorámicas dedicadas de igual factura para Ayacucho, Cusco, Arequipa, Trujillo e Iquitos (la generación adicional quedó acotada temporalmente por cuota del modelo de imagen en esta sesión).
4. **Aprobación pendiente**: detenido en `lab/` esperando validación artística y funcional del Product Owner y revisión de Carbon antes de migrar cualquier cambio a `frontend/`.
