# Spec 018 — Documento 09: AFORO Web 1.1 — Visual Evolution Lab

**Estado:** Prototipo experimental aislado completado y verificado en navegador; pendiente de aprobación artística y funcional del Product Owner  
**Fecha:** 2026-12-05  
**Autoría de ejecución:** Antigravity (entorno aislado `lab/`, siguiendo el principio *"Conservar la estructura. Evolucionar el diseño"*)  
**Rama de trabajo:** `dev` (sin commits, sin merges, sin cambios en producción)  
**URL experimental local:** `http://127.0.0.1:4180/web-1-1.html` (enlazado también desde `http://127.0.0.1:4180/`)

---

## 1. Propósito y Principio Rector

**AFORO Web 1.1 — Visual Evolution Lab** reproduce la estructura real, navegación y flujos comerciales DEMO de **AFORO Web 1.0** ([`frontend/src/`](../../frontend/src/)) dentro de un entorno aislado en [`lab/src/web11/`](../../lab/src/web11/), incorporando progresivamente la dirección artística aprobada de **`/#/claude-experience`** (propuesta diseñada e implementada por **Gemini Neon**) y los componentes validados del Creative Lab (`CircularCarousel`, 6 identidades visuales declarativas, catálogo nacional de 420 eventos DEMO y *Perú en relieve*).

Reglas de aislamiento verificadas:
- Ningún archivo de `frontend/`, `studio/`, `access/`, `backend/`, `package.json` raíz ni `lab/package.json` fue modificado.
- No se instalaron dependencias npm nuevas.
- Las peticiones mutadoras y llamadas a API Core están bloqueadas a nivel de cliente (`LAB_ISOLATED` en [`lab/src/web11/lib/commerce/core-client.ts`](../../lab/src/web11/lib/commerce/core-client.ts)).
- Todo estado persistente en navegador usa prefijos aislados `aforo.web11.*`.

---

## 2. Inventario de Componentes y Correspondencia con `frontend/src/`

### 2.1 Componentes y módulos conservados (estructura y lógica original intactas)

| Módulo / Archivo en `lab/src/web11/` | Origen en `frontend/src/` | Rol en AFORO Web 1.1 |
| :--- | :--- | :--- |
| `pages/Confirmation.tsx`, `pages/Account.tsx`, `pages/Legal.tsx`, `pages/NotFound.tsx` | Homónimos en `frontend/src/pages/` | Flujos de confirmación de pedido, cuenta DEMO, textos legales y ruta 404 preservados. |
| `components/CartDrawer.tsx`, `components/SearchModal.tsx`, `components/TicketPicker.tsx`, `components/VenueStageMap.tsx`, `components/DeferredVenue.tsx`, `components/FilterPanel.tsx`, `components/Cards.tsx`, `components/TicketsModal.tsx`, `components/QrModal.tsx`, `components/AccountDialog.tsx`, `components/EventQuickModal.tsx`, `components/Toast.tsx`, `components/Brand.tsx`, `components/Footer.tsx`, `components/Closing.tsx` | Homónimos en `frontend/src/components/` | Contratos de carrito, búsqueda con atajo `/`, selector de sectores y mapa de escenario, filtros avanzados, diálogo Wallet y ampliación QR preservados. |
| `lib/cart.ts`, `lib/filters.ts`, `lib/format.ts`, `lib/venue.ts`, `lib/commerce/contracts.ts`, `lib/commerce/demo.ts`, `lib/commerce/qr.ts`, `lib/commerce/wallet.ts`, `lib/commerce/session.ts` | Homónimos en `frontend/src/lib/` | Motor comercial DEMO, cálculo de precios, generación determinista de QR y reglas de wallet preservados. |
| `styles/tokens.css`, `styles/base.css`, `styles/chrome.css`, `styles/home.css`, `styles/events.css`, `styles/detail.css`, `styles/commerce.css`, `styles/tickets.css`, `styles/overlays.css`, `styles/venue.css`, `styles/pages.css`, `styles/motion.css` | Homónimos en `frontend/src/styles/` | Sistema base de estilos de AFORO Web 1.0 preservado; en `base.css` se consolidó el peso `500` de Inter sobre `inter-regular.woff` para evitar 404 por archivo inexistente en `lab/public/fonts/`. |

### 2.2 Componentes adaptados visual y estructuralmente

| Archivo en `lab/src/web11/` | Origen en `frontend/src/` | Adaptación aplicada |
| :--- | :--- | :--- |
| `router.tsx` | `frontend/src/router.tsx` | Enrutamiento Hash (`#/`, `#/eventos`, `#/eventos/:slug`, `#/escena-local`, `#/checkout`, `#/compra/:orderId`, `#/cuenta/:screen`, `#/legal/:id`) para operar de forma autónoma en `/web-1-1.html` sin interferir con otras rutas del laboratorio. |
| `lib/commerce/core-client.ts`, `persistence.ts`, `store.tsx` | Homónimos en `frontend/src/lib/` | Aislamiento estricto: `coreEnabled = false`, `identityEnabled = false`, `coreRequest()` lanza `CoreError('LAB_ISOLATED', ...)` y claves `localStorage` bajo prefijo `aforo.web11.*`. |
| `components/Chrome.tsx` | `frontend/src/components/Chrome.tsx` | Barra comercial en una sola línea en escritorio con enlace `02 Escena Local`, pills refinados (`Buscar /`, `Wallet`, `Cuenta`, `← Lab`) y versión móvil compacta (`390×844`) con menú desplegable sin desbordamiento vertical ni recorte. |
| `pages/Home.tsx` | `frontend/src/pages/Home.tsx` | Conserva las secciones comerciales inferiores (`PulseCatalogSection`, `CategoriesMosaicSection`, `PeruDiscoverySection`, `Closing`, `Footer`), reemplaza únicamente el Hero por la apertura cinematográfica en dos columnas (0 px de solapamiento título/afiche) con CTAs comerciales inmediatos + tira *EN FOCO HOY*, e inserta la sección de eventos destacados con `CircularCarousel`. |
| `pages/Events.tsx` | `frontend/src/pages/Events.tsx` | Conserva `FilterPanel`, `PosterCard`, `RowCard` y búsqueda sin acentos; incorpora paginación progresiva de 24 eventos (*Mostrando 24 de 420 eventos*) y acceso directo a Escena Local. |
| `pages/EventDetail.tsx` | `frontend/src/pages/EventDetail.tsx` | Conserva `DeferredVenue`/`VenueStageMap`, `TicketPicker`, `#entradas`, `facts` y `lineup`, añadiendo `data-identity` y atmósfera declarativa según el motor de 6 identidades visuales. |
| `pages/Checkout.tsx` | `frontend/src/pages/Checkout.tsx` | Conserva todo el flujo de compra simulada y corrige el atributo `pattern="[+0-9 \(\)\-]{7,20}"` en el campo de teléfono (el patrón original `[+0-9 ()-]{7,20}` generaba un `SyntaxError` en modo RegExp `v` de Chromium moderno). |
| `components/DigitalTicket.tsx` | `frontend/src/components/DigitalTicket.tsx` | Evoluciona el boleto a pase coleccionable 3D con brillo holográfico cursor-reactivo, sello por identidad visual, validación estricta de MIME (`SEC-018-01`) antes de descargar SVG y bloque `TicketQr` 100 % plano y aislado (`#ffffff` / `#000000`, `isolation: isolate`). |
| `data/repository.ts` | `frontend/src/data/repository.ts` | Reemplaza llamadas remotas por el catálogo determinista local de 420 eventos DEMO (`buildWeb11Catalog()`). |

### 2.3 Componentes reemplazados e incorporados

| Elemento en `lab/src/web11/` | Tipo | Descripción |
| :--- | :--- | :--- |
| Hero cinematográfico + tira `EN FOCO HOY` (`pages/Home.tsx`) | Reemplaza el Hero 1.0 | Composición en dos columnas con fondo escénico (`portal-stage.jpg`), anillos orbitales SVG, monolito 3D interactivo y acciones comerciales inmediatas sin solapamiento entre titular y afiche. |
| `FeaturedCarouselSection` (`pages/Home.tsx`) | Incorporado (reemplaza destacados estáticos) | Reutiliza directamente [`lab/src/vendor/react-bits/CircularCarousel.tsx`](../../lab/src/vendor/react-bits/CircularCarousel.tsx) en modos `Cylinder` y `Orbit` con 10 eventos destacados, sincronización en vivo con panel comercial, vista lista accesible y fallback automático para `prefers-reduced-motion: reduce`. |
| `pages/LocalScenePage.tsx` (`#/escena-local`) | Incorporado | Nueva vista **Perú en relieve** (`peru-topography.jpg`) con 11 nodos territoriales interactivos, selector de las 26 unidades territoriales de Spec 018 Doc 06, búsqueda sin acentos y filtros de género, gratuidad y talento local; declara explícitamente que Google Maps Platform queda pendiente de configuración. |
| `data/web11-catalog.ts` | Incorporado | Preserva los 20 eventos base de `events.ts` y añade 400 eventos nacionales deterministas siguiendo las cuotas de las 26 unidades territoriales de Spec 018 Doc 06 (total **420 eventos DEMO**), con UBIGEO, fechas futuras relativas y ~20 % de ingreso libre. |
| `lib/experience-themes.ts` | Incorporado | Motor declarativo de 6 identidades visuales (`underground`, `electro`, `raiz`, `indie`, `jazz`, `urbano`) compatible con `EventExperienceV1`. |
| `styles/web11-evolution.css` | Incorporado | Capa CSS modular cargada sobre `styles/index.css` que eleva tipografía (`Big Shoulders Display` + `Instrument Serif` + `Inter`), profundidad atmosférica, contraste de Wallet 3D y responsive móvil. |
| `lab/web-1-1.html` y `serveFrontendImg()` en `lab/vite.config.mjs` | Incorporado | Punto de entrada multi-página de Vite y puente de solo lectura que sirve `/img/*` desde `../frontend/public/img` sin duplicar activos ni modificar `frontend/`. |

---

## 3. Evaluación Comparativa Honesta

| Dimensión | AFORO Web 1.0 (`frontend/`) | `/#/claude-experience` (Gemini Neon) | AFORO Web 1.1 (`web-1-1.html`) |
| :--- | :--- | :--- | :--- |
| **Propósito** | Aplicación web comercial DEMO completa (Sprint 01) | Prototipo artístico continuo en 5 actos | Evolución visual integrada sobre la estructura real de AFORO Web |
| **Flujos comerciales** | Completos (catálogo, ficha, sectores, carrito, checkout, confirmación, Wallet, cuenta) | Exploración y vista previa de pase 3D (sin carrito ni checkout) | **Completos e intactos** de principio a fin en modo DEMO aislado |
| **Hero y legibilidad** | Funcional, menor impacto escénico | Alto impacto escénico, con solapamiento parcial del afiche sobre el título | Alto impacto escénico en dos columnas con **0 px de solapamiento** y CTAs comerciales inmediatos |
| **Destacados** | Lista/grilla convencional | `CircularCarousel` 3D (4 modos) | `CircularCarousel` 3D (`Cylinder` + `Orbit`) conectado directamente a fichas y compra DEMO, con vista lista accesible |
| **Catálogo y territorio** | 20 eventos base | 420 eventos en buscador territorial | **420 eventos** integrados en el catálogo completo paginado + página independiente **Escena Local** (`Perú en relieve`, 26 territorios) |
| **Identidad por evento y Wallet** | Plantilla homogénea y boleto plano | 6 identidades y pase 3D conceptual | **6 identidades declarativas** en fichas reales + **Wallet 3D** con pase coleccionable recién emitido y QR plano inmutable |

---

## 4. Verificación Ejecutada y Evidencias Reproducibles

### 4.1 Pruebas unitarias, tipado y compilación (`npm --prefix lab run check`)
- **Pruebas unitarias (`node --test`)**: **16 / 16 aprobadas** (`0` fallidas), incluyendo las 5 nuevas pruebas de [`lab/tests/web11.test.mjs`](../../lab/tests/web11.test.mjs):
  1. Preservación de 20 eventos base + 400 eventos nacionales = 420 eventos únicos cumpliendo exactamente las 26 cuotas territoriales de Spec 018 Doc 06.
  2. Resolución navegable de los 10 eventos destacados de `CircularCarousel` con afiches locales en `/media/claude/`.
  3. Definición y resolución válida de las 6 identidades visuales declarativas.
  4. Bloqueo garantizado (`LAB_ISOLATED`) ante cualquier llamada hacia API Core.
  5. Decodificación real con `jsQR` del QR generado por `web11/lib/commerce/qr.ts`.
- **Chequeo estático**: `tsc --noEmit` sin errores.
- **Compilación Vite multi-página**: limpia en 3,36 s (`dist/web-1-1.html`, `web11` JS 190,05 kB / 49,25 kB gzip, CSS 150,30 kB / 28,42 kB gzip; chunks diferidos para `CircularCarousel`, `Checkout`, `TicketsModal`, `LocalScenePage`, `VenueStageMap`).

### 4.2 Verificación automatizada en Chromium (`node lab/tests/web11-browser.mjs`)
- **Resultado**: `WEB11_BROWSER_OK` (`0` errores de consola, `0` `pageerror`, `0` peticiones externas, `0` peticiones mutadoras).
- **Métricas verificadas localmente** (entorno de laboratorio, no representan rendimiento en producción):
  - `heroCheck`: `overflow: 0 px`, `overlapPx: 0 px`.
  - `catalogCountText`: `"420 eventos"`.
  - `confirmationUrl`: flujo completo `Ficha Jazz → #entradas → Carrito → Checkout → #/compra/AFR-ORDER-...`.
  - `walletQr`: `{ rect: "#ffffff", path: "#000000", width: 128 }` sobre pase recién emitido en Wallet 3D.
  - `mobileMetrics` (`390×844`): `{ overflow: 0, barHeight: 64, searchHeight: 38 }`.
  - `reducedMotionFallback`: `true` (10 tarjetas en vista lista accesible).
- **Evidencias locales generadas** en `lab/test-results/web-1-1/` (ignoradas por Git):
  - Escritorio (`1440×900`): `01-home-hero-desktop.png`, `02-home-carousel-cylinder-desktop.png`, `02-home-carousel-orbit-desktop.png`, `03-catalogo-420-desktop.png`, `04-escena-local-desktop.png`, `05-ficha-underground-desktop.png`, `05-ficha-jazz-desktop.png`, `06-checkout-desktop.png`, `06b-confirmacion-desktop.png`, `07-wallet-3d-desktop.png`.
  - Móvil (`390×844`): `01-home-mobile.png`, `04-escena-local-mobile.png`.
  - Grabación de interacción: `recorrido-web-1-1.webm` y reporte estructurado `report.json`.

---

## 5. Limitaciones Explícitas y Plan de Integración Futura

### Limitaciones del entorno experimental
1. **Modo DEMO aislado**: sin conexión a PostgreSQL 16, Redis 7, pasarelas Culqi/Niubiz ni firma real Ed25519; todas las reservas y boletos son simulaciones locales sin validez de ingreso.
2. **Escena Local artística**: *Perú en relieve* es una visualización topográfica artística con 11 nodos y selector de 26 territorios; la cartografía interactiva con **Google Maps Platform** y `@googlemaps/markerclusterer` queda declarada pendiente de configuración y restringida según `SECURITY-AUDIT.md`.
3. **Medios sintéticos y reutilizados**: los 10 eventos destacados usan afiches generados en `lab/public/media/claude/` y el resto del catálogo reutiliza las fotografías locales de AFORO Web 1.0 y el laboratorio.

### Plan recomendado tras aprobación del Product Owner
1. **Revisión de seguridad independiente (Perfil Carbon)** sobre `web11-evolution.css`, el puente de medios y la licencia MIT + Commons Clause de `CircularCarousel` antes de cualquier migración a `frontend/`.
2. **Migración incremental hacia `frontend/` (Codex)** por entregables pequeños y verificables con `npm run check`:
   - *Paso A*: corregir el `pattern` RegExp en `frontend/src/pages/Checkout.tsx` y adoptar el refinamiento tipográfico + Hero 1.1.
   - *Paso B*: integrar `FeaturedCarouselSection` (`CircularCarousel`) y el motor declarativo de 6 identidades (`EventExperienceV1`) conectado al catálogo real.
   - *Paso C*: incorporar **Escena Local** conectando el buscador PostgreSQL (`unaccent`/`pg_trgm` de Doc 08) y Google Maps Platform con claves restringidas por origen y cuota.
   - *Paso D*: activar la evolución visual de **Wallet 3D** sobre el payload real firmado con Ed25519, preservando la zona QR completamente plana y verificable en **AFORO Access**.
