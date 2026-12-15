# 01 — Auditoría del Diseño Existente (AFORO Web, Studio y Access)

**Fecha de auditoría:** 2026-12-05  
**Base inspeccionada:** Código fuente real en rama `dev` (`frontend/`, `studio/`, `access/`, `backend/`) y evidencias visuales existentes en `specs/`.

---

## 1. Resumen Comparativo del Stack Real de los Tres Clientes

| Dimensión | AFORO Web (`frontend/`) | AFORO Studio (`studio/`) | AFORO Access (`access/`) |
| :--- | :--- | :--- | :--- |
| **Framework UI** | React `^19.0.0` + React DOM `^19.0.0` | React `^19.0.0` + React DOM `^19.0.0` | **TypeScript puro (sin framework UI)** |
| **Bundler / Lenguaje** | Vite `^6.0.0`, TypeScript `5.7.2` | Vite `^6.0.5`, TypeScript `~5.7.2` | Vite de `frontend/node_modules`, TypeScript |
| **Enrutamiento** | Router propio minimalista (`frontend/src/router.tsx`) sobre History API | Estado/navegación SPA interna (`studio/src/App.tsx`) | Vista única con pestañas (`Escanear`, `Historial`, `Perfil`) |
| **Estilos** | **CSS nativo modular** (13 hojas en `frontend/src/styles/`), sin Tailwind | **CSS nativo modular** (`styles.css`, `workspace.css`, `admin-plus.css`, `connected-operations.css`), sin Tailwind | **CSS nativo único** (`access/src/style.css`), sin Tailwind |
| **Iconografía** | SVG propios (`frontend/src/components/Icon.tsx`) | `lucide-react` `^0.468.0` | SVG inline basados en trazos Lucide (ISC) |
| **Tipografía** | Fuentes locales en `public/fonts/` (`Inter`, `Inter Display`, `Lora` italic, `JetBrains Mono`) | `@fontsource/barlow-condensed`, `dm-sans`, `inter`, `manrope` | Herencia de sistema / CSS local |
| **Animaciones actuales** | CSS transitions + `Reveal.tsx` (`IntersectionObserver`) + `Marquee.tsx` | Transiciones CSS mínimas de UI | Prácticamente nulas (enfoque operativo) |
| **Pruebas** | `node --import tsx --test` + Playwright E2E raíz | `node --test tests/*.test.mjs` | `node --experimental-strip-types --test` |

> [!IMPORTANT]
> **Hallazgo clave de stack:** Ninguno de los tres frontends utiliza **Tailwind CSS**, **Framer Motion/Motion**, **GSAP**, **Lenis** ni **Three.js**. Todo el ecosistema está construido sobre **CSS nativo con variables CSS (`:root`)** y cero librerías de animación externas. Esto implica que cualquier biblioteca basada en Tailwind (como Aceternity UI o Magic UI) requerirá adaptación a CSS nativo o decisión arquitectónica expresa.

---

## 2. Auditoría Detallada por Aplicación

### 2.1. AFORO Web (`frontend/`)
- **Sistema de diseño actual** (`frontend/src/styles/base.css`):
  - Paleta base oscura de alto contraste: `--black: #101114`, `--stage: #17181d`, `--cream: #f4f0e8`, `--orange: #ff5538`, `--lime: #d8f36a`.
  - 4 voces tipográficas declaradas: `--font-body` (`Inter`), `--font-display` (`Inter Display`), `--font-editorial` (`Big Shoulders Display` — fallback a `Inter Display` porque no existe `@font-face` local de `Big Shoulders Display`), `--font-serif` (`Lora` italic) y `--font-mono` (`JetBrains Mono`).
  - Soporte real a accesibilidad: `:focus-visible`, `.skip`, `.sr-only`, `@media (prefers-reduced-motion: reduce)` en `base.css` y chequeo JS en `Reveal.tsx`.
- **Componentes reutilizables valiosos**:
  - `Photo.tsx` (soporte `eager`, variantes y créditos), `VenueStageMap.tsx` (SVG vectorial interactivo propio), `DigitalTicket.tsx`, `CartDrawer.tsx`, `SearchOverlay.tsx` (atajo `/`), `Marquee.tsx`, `Reveal.tsx`, `PulseCatalogSection.tsx`, `CategoriesMosaicSection.tsx`, `PeruDiscoverySection.tsx`.
- **Problemas de composición, navegación y UX observados** (confirmados en código y en [`specs/012-azure-vercel-cloud/catalog-restored-desktop.png`](../012-azure-vercel-cloud/catalog-restored-desktop.png)):
  1. **Saturación de la barra superior (`Chrome.tsx`)**: combina ticker superior + logo + 4 ítems de navegación (`01 Cartelera`, `02 Explorar`, `03 Sonidos`, `04 Descubre el Perú`) + selector dropdown de ciudad + botón `Mis Entradas` + favoritos + `Buscar /` + `Iniciar sesión` + `Crear cuenta`. En desktop estándar, ítems como `04 Descubre el Perú` y `Mis Entradas` se quiebran en dos líneas.
  2. **Narrativa visual estática**: `Home.tsx` presenta un hero tradicional seguido de bloques uniformes; carece de coreografía vinculada al scroll, transiciones suaves entre páginas (el cambio de ruta en `router.tsx` es instantáneo/seco) y galerías editoriales inmersivas.
  3. **Homogeneidad entre eventos**: todas las fichas de evento (`EventDetail.tsx`) comparten exactamente la misma plantilla; solo cambia el color de acento (`[data-accent]`) y la fotografía.
  4. **Descubrimiento geográfico limitado**: `PeruDiscoverySection.tsx` agrupa tarjetas estáticas por ciudad; no existe mapa interactivo, ni búsqueda por proximidad, ni visualización espacial de recintos y próximos conciertos.
  5. **Scrollbar interno en filtros**: el panel lateral de filtros en `/eventos` muestra una barra de desplazamiento nativa que rompe la limpieza editorial.
- **Limitaciones de rendimiento y accesibilidad detectadas**:
  - Falta de carga diferida por ruta (*code splitting* con `React.lazy`) para vistas pesadas (necesario antes de añadir Google Maps o animaciones avanzadas).
  - La fuente `--font-editorial: 'Big Shoulders Display'` referenciada en `base.css` no tiene archivo local en `@font-face`, produciendo inconsistencia entre sistemas operativos.
  - En `Ticker` (`Chrome.tsx`), los enlaces dentro del marquee tienen `tabIndex={-1}` (correcto para evitar trampas de foco), pero falta control explícito de pausa de marquee para usuarios con sensibilidad vestibular cuando no tienen `prefers-reduced-motion` activo a nivel SO.

### 2.2. AFORO Studio (`studio/`)
- **Estructura y sistema de diseño**: Workspace oscuro tipo SaaS profesional con sidebar fija (`Resumen`, `Eventos`, `Recintos`, `Ventas`, `Entradas`, `Audiencia`, `Accesos`, `Equipo`, `Configuración`) y vistas con pestañas (`studio/src/pages/`). Verificado en [`specs/014-administration-invitations/evidence/studio-evento-publicado.png`](../014-administration-invitations/evidence/studio-evento-publicado.png).
- **Fortalezas reutilizables**:
  - Editor de identidad visual ya existente (`studio/src/pages/EventIdentity.tsx`) con controles de color, tipografía, composición, tratamientos gráficos, textos editoriales y `CommercialIdentity` (vista previa comercial en vivo con cálculo automático de contraste WCAG por luminancia relativa).
  - Diseñador de recintos (`VenueDesigner.tsx`, `VenueLibrary.tsx`) y selector geográfico (`LocationPicker.tsx`).
- **Limitaciones frente a Experience 2.0**:
  - Las opciones actuales de identidad en `aiContracts.ts` son demasiado acotadas para Experience 2.0: solo 2 fuentes (`Manrope`, `Inter`), 2 layouts (`editorial`, `centrado`), 3 tratamientos (`natural`, `alto contraste`, `monocromo`) y **ningún parámetro** de plantilla cinematográfica, intensidad de movimiento, transiciones, presentación de artistas ni identidad de ticket digital.
  - La vista previa (`CommercialIdentity`) es una tarjeta resumida, no un simulador interactivo de la página real del evento ni de la entrada digital.

### 2.3. AFORO Access (`access/`)
- **Estructura y diseño**: App ultraligera en TypeScript vanilla (`access/src/main.ts`, `scan-session.ts`, `style.css`), alto contraste negro/lima, visor de cámara nativo con `BarcodeDetector` y respaldo por ingreso manual + feedback sonoro (`AudioContext`) y estados claros (`ACCESO AUTORIZADO` / error). Verificado en [`specs/017-admin-management-and-access-redesign/evidencias/access-active-desktop.png`](../017-admin-management-and-access-redesign/evidencias/access-active-desktop.png).
- **Diagnóstico**: Su arquitectura es **óptima para operación en molinete**. No requiere rediseño animado; en Experience 2.0 debe **protegerse** manteniendo cero dependencias pesadas y cero animaciones que retrasen el escaneo o distraigan al operador.

---

## 3. Estado Real de Google Maps, Places y AFORO Intelligence

### 3.1. Google Maps y Google Places
- **En AFORO Studio (EXISTENTE Y MODERNO)**:
  - Implementado en [`studio/src/geography.ts`](../../studio/src/geography.ts) y [`studio/src/pages/LocationPicker.tsx`](../../studio/src/pages/LocationPicker.tsx).
  - Carga asíncrona nativa de `https://maps.googleapis.com/maps/api/js?v=weekly&loading=async&language=es` utilizando `google.maps.importLibrary("maps" | "marker" | "places")`, **`AdvancedMarkerElement`** (estándar actual, reemplazo del deprecado `google.maps.Marker`) y **`PlaceAutocompleteElement`**.
  - Gobernado por `VITE_GOOGLE_MAPS_KEY` y `VITE_GOOGLE_MAPS_MAP_ID`, con degradación elegante (*fallback*) a registro manual cuando las credenciales no están configuradas.
  - Ya persiste `placeId`, `latitude`, `longitude`, `address`, `city`, `country` y `source: "google" | "manual"`.
- **En AFORO Web (NO IMPLEMENTADO)**:
  - No existe todavía mapa interactivo ni consumo de Google Maps Platform en `frontend/`. El patrón de `studio/src/geography.ts` es directamente reutilizable como base para **Escena Local**.

### 3.2. AFORO Intelligence
- **Estado actual (OPERATIVO BAJO CONTRATO ESTRICTO EN STUDIO)**:
  - Implementado en [`studio/src/intelligence.tsx`](../../studio/src/intelligence.tsx) y [`studio/src/aiContracts.ts`](../../studio/src/aiContracts.ts), conectado a endpoints del backend (`/api/v1/studio/ai/...` y `/api/ai/...`) con proveedor **Gemini** y modo `test`.
  - **Seguridad destacable ya implementada**: validación estricta de esquema JSON (`additionalProperties: false`, bloqueo de caracteres `<`, `>`, `\u0000`, validación regex `^#[0-9a-fA-F]{6}$` para colores, enums cerrados para fuentes/layouts/tratamientos), manejo explícito de timeouts, cancelación (`AbortController`) y límites de tamaño.
  - **4 rutas existentes**: `/api/ai/events/proposal`, `/api/ai/events/refine`, `/api/ai/venues/suggest`, `/api/ai/sales/insights`.
- **Oportunidad para Experience 2.0**: Extender el contrato declarativo existente (`eventFields` / nueva ruta o versión `v2` de propuesta de experiencia) sin romper la validación estricta ni permitir jamás código HTML/CSS/JS arbitrario generado por IA.

---

## 4. Evidencias Visuales Verificadas en el Repositorio

Para respetar la restricción de no alterar el entorno ni levantar servicios productivos innecesarios durante Fase 00, se inspeccionaron directamente las capturas reales más recientes versionadas en el repositorio:
1. **AFORO Web (Desktop)**: [`specs/012-azure-vercel-cloud/catalog-restored-desktop.png`](../012-azure-vercel-cloud/catalog-restored-desktop.png) y [`specs/014-administration-invitations/evidence/web-evento-publicado.png`](../014-administration-invitations/evidence/web-evento-publicado.png).
2. **AFORO Studio (Desktop)**: [`specs/014-administration-invitations/evidence/studio-evento-publicado.png`](../014-administration-invitations/evidence/studio-evento-publicado.png) y [`specs/016-admin-plus-redesign/evidencias/despues/`](../016-admin-plus-redesign/evidencias/despues/).
3. **AFORO Access (Desktop/Mobile)**: [`specs/017-admin-management-and-access-redesign/evidencias/access-active-desktop.png`](../017-admin-management-and-access-redesign/evidencias/access-active-desktop.png) y [`access-active-mobile.png`](../017-admin-management-and-access-redesign/evidencias/access-active-mobile.png).

*Nota de honestidad técnica*: No se levantaron servidores locales nuevos ni se tomaron capturas de `Home.tsx` en vivo durante esta sesión documental; las observaciones sobre `Home.tsx` provienen de la lectura directa de su código fuente (`Home.tsx`, `base.css`, `home.css`) y las de catálogo/Studio/Access de inspección visual directa de las capturas listadas.
