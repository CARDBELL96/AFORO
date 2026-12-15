# 12 — AFORO Web 1.4 — Experience Refinement

**Fecha:** 2026-12-05  
**Rama:** `dev`  
**Entorno aislado:** `lab/` (`http://127.0.0.1:4180/web-1-1.html`)  
**Estado:** Implementado y verificado en laboratorio (`19/19` pruebas unitarias + `WEB14_BROWSER_OK` en Chromium `360–1920 px` + grabación `.webm`), **pendiente de aprobación del Product Owner y revisión independiente de Carbon antes de migrar a `frontend/`**.

---

## 1. Propósito y Fronteras Respetadas

**AFORO Web 1.4** evoluciona directamente sobre **AFORO Web 1.3** sin rehacer la aplicación ni crear un laboratorio adicional, resolviendo los defectos visuales y funcionales observados por el Product Owner:

- **Fronteras arquitectónicas intactas**: monolito modular ([ADR-001](../../docs/complementos/adrs/ADR-001-seleccion-estilo-monolito-modular.md)) y arquitectura hexagonal ([ADR-002](../../docs/complementos/adrs/ADR-002-adopcion-arquitectura-hexagonal.md)); cero cambios en `frontend/`, `studio/`, `access/`, `backend/`, `package.json` raíz, `lab/package.json`, `specs/019-*`, laboratorio de concurrencia, base de datos o despliegue.
- **Cero dependencias npm nuevas** y **cero tráfico externo** en ejecución (verificado por red en Chromium).
- **Preservación histórica (`AGENTS.md` §8)**: se conservan íntegras las evidencias de `lab/test-results/web-1-1/`, `web-1-2/` y `web-1-3/`, además de los laboratorios previos (`/` y `/claude-experience`).

---

## 2. Sistema de Diseño Global Consolidado

Se consolidó la identidad global en [`lab/src/web11/styles/web11-evolution.css`](../../lab/src/web11/styles/web11-evolution.css):

| Token | Valor | Uso unificado |
| :--- | :--- | :--- |
| `--carbon` | `#101114` | Fondo global, navegación, modales, Wallet, Carrito, resumen de Checkout y paneles de Escena Local. |
| `--coral` | `#FF5538` | Acciones comerciales principales (CTA), marcadores de clúster en mapa y alertas de énfasis. |
| `--lime` | `#D8F36A` | Estado activo de navegación, pestañas, filtros seleccionados, territorio activo y progreso del Hero. |
| `--cream` | `#F4F0E8` | Tipografía de alto contraste sobre Carbon. |
| Radios (`--r-control`, `--r-card`, `--r-panel`, `--r-pill`) | `12 px` / `20 px` / `28 px` / `999 px` | Esquinas redondeadas consistentes en controles, tarjetas y paneles; cápsula reservada a botones primarios y chips de estado. |

La personalización artística y cromática queda **reservada exclusivamente a las fichas de eventos (`EventDetail`) y sus entradas digitales coleccionables (`DigitalTicket`)**, sin alterar la identidad global de navegación, Carrito ni Wallet.

---

## 3. Diagnóstico y Corrección del Hero Automático (`CinematicHero.tsx`)

### 3.1 Causa raíz identificada

1. **Bloqueo por cursor en reposo sobre la fotografía**: en Web 1.3, `onMouseEnter={() => setHovered(true)}` estaba adjunto a toda la etiqueta `<section className="w12-hero">` (`94svh`). Si el cursor del usuario reposaba en cualquier punto del viewport sobre la fotografía, el avance automático quedaba congelado indefinidamente.
2. **Bloqueo residual al pulsar «Reanudar»** (detectado por nuestra propia prueba automatizada): al limitar el hover a toda la barra inferior de controles, pulsar «Reanudar» con el cursor aún sobre el botón mantenía el estado de pausa activo.

### 3.2 Solución implementada

- El pausado por hover se acotó **exclusivamente al riel de segmentos `.w14-hero__bars`** (cuando el usuario inspecciona manualmente otro concierto) y se limpia explícitamente al pulsar «Reanudar».
- Se reemplazaron las 10 etiquetas truncadas de artistas por **10 barras de progreso compactas** y una línea inferior legible y completa: `Siguiente: <Artista> · <Ciudad>`, que al pasar o enfocar cualquier barra muestra el índice, artista, título completo y ciudad sin truncar.
- Se garantizó limpieza estricta de `setTimeout`, tweens de GSAP (`kill()`) y reinicio de `cycleEpoch` al volver de una pestaña oculta (`visibilitychange`), manteniendo la **precarga exclusiva del siguiente evento** (sin cargar las 10 fotografías simultáneamente).

### 3.3 Verificación determinista en Chromium (`page.clock`)

- **10 transiciones consecutivas cada 7 s + retorno al evento `0`** con el cursor estacionado en el centro de la fotografía `(720, 420)`: **APROBADO** (`10` títulos únicos).
- **Pausa / Reanudar** sin mover el cursor fuera del botón: **APROBADO**.
- **Navegación manual durante reproducción automática**: **APROBADO**.
- **Cambio de pestaña (`document.hidden = true/false` + `visibilitychange`)**: **APROBADO**.
- **Respeto a `prefers-reduced-motion: reduce`**: **APROBADO**.

---

## 4. Rediseño Integral de AFORO Wallet y Carrito Lateral

### 4.1 AFORO Wallet ([`TicketsModal.tsx`](../../lab/src/web11/components/TicketsModal.tsx))

- **Eliminado** el rectángulo crema sobredimensionado `.wallet-cover` y el espacio vacío muerto.
- **Estado vacío compacto** (`is-compact`, ancho máximo `640 px`) centrado en superficie Carbon `#101114`, con acceso directo a **«Ver historial (N)»** cuando existen pases archivados.
- **Vista con pases (Próximas / Historial)**: barra de pestañas Carbon/Lime, buscador proporcionado (`44 px`), tarjetas agrupadas por evento con miniaturas y píldoras de estado (`PRÓXIMA EXPERIENCIA` / `ARCHIVO DE DEMOSTRACIÓN`), pase 3D coleccionable con **placa QR 100 % plana e inmutable** (`#ffffff` / `#000000`, `128×128 px`, sin reflejos ni transformaciones), botón `← Volver a mis entradas` visible únicamente en móvil y acciones completas (`Descargar boleto · SVG`, `Ver evento →`, `Eliminar pase local`) sin recortes.
- **Vistas secundarias coherentes**: QR ampliado y confirmación de eliminación local rediseñadas sobre superficie Carbon.

### 4.2 Carrito Lateral ([`CartDrawer.tsx`](../../lab/src/web11/components/CartDrawer.tsx))

- Superficie 100 % Carbon `#101114` coherente con el resto del sistema.
- Tarjetas de ítems con miniatura, fecha, ciudad, recinto, píldora de sector, precio unitario, selector `− / +` y subtotal.
- **Honestidad técnica (Constitution Principio IV)**: el contador de reserva temporal **solo se muestra si existe realmente una sesión activa** (`demoCommerce.read().session?.status === 'active'`), sin inventar temporizadores en el carrito previo al checkout.
- Estado vacío compacto, botón principal Coral (`Continuar con la compra →`) y preservación íntegra de accesibilidad de diálogo (`Escape`, foco y restauración de scroll).

---

## 5. Escena Local Inspirada en Airbnb (5 Niveles + 195 Provincias INEI)

### 5.1 Corrección taxonómica y limpieza cartográfica

- **Distinción explícita**: Nivel 1 nacional declara **24 departamentos y Callao** (división oficial del Perú) y las **26 unidades territoriales internas de AFORO** (`Lima Metropolitana 1501` y `Lima Provincias LP-15`).
- **Sin confusión de capitales**: en Nivel 1 el mapa etiqueta departamentos (`Loreto`, `La Libertad`, `Áncash`, `Cusco`, etc.), nunca nombres de capitales (`Iquitos`, `Trujillo`) como si fuesen departamentos. Verificado por aserción automática en Chromium.
- **Carga diferida de polígonos provinciales oficiales INEI** ([`peru-provinces-geo.ts`](../../lab/src/web11/data/peru-provinces-geo.ts)): generado desde `juaneladio/peru-geojson` (`peru_provincial_simple.geojson`, commit `3213eeb1bbe537f88dead45a2aadaa276fa9451d`) con proyección idéntica (`viewBox 0 0 560 760`). Durante la auditoría visual se detectaron y fusionaron por `ubigeoProv` dos erratas del GeoJSON fuente (`Victor Fafardo` → `Victor Fajardo` en Ayacucho `0510`, dejando exactamente **11 provincias INEI**; `Puira` → `Piura` en `2001`, dejando **8 provincias INEI**), consolidando **195 provincias únicas** sin duplicados.
- **Etiquetas invariantes al zoom y anticolisión**: tanto las píldoras de clúster como los nombres provinciales y trazos escalan con `inv = viewBox.w / 560` y pasan por un algoritmo de supresión por prioridad (`activa > hover > con eventos > mayor área`), garantizando legibilidad limpia incluso a `448 %` de acercamiento.

### 5.2 Navegación progresiva en 5 niveles y lógica tipo Airbnb

| Nivel | Vista / Ruta | Comportamiento implementado |
| :--- | :--- | :--- |
| **Nivel 1** | Perú (`#/escena-local`) | Split-view estilo Airbnb (tarjetas izquierda, mapa sticky derecha), filtros horizontales compactos (búsqueda, departamento, fecha, precio + franja de géneros), marcadores agrupados con conteo y botón flotante **«Buscar en esta zona»** tras mover o acercar el mapa. |
| **Nivel 2** | Departamento (`?region=...`) | Portada panorámica regional, identidad cultural, zoom suave al departamento y activación diferida de sus **provincias verificadas INEI** clicables, más selector rápido de ciudades activas. |
| **Nivel 3** | Provincia / Ciudad (`?region=...&city=...`) | Zoom a la provincia correspondiente, directorio de recintos referenciales DEMO y eventos de la ciudad. |
| **Nivel 4** | Recinto (`?region=...&city=...&venue=...`) | Ficha referencial del recinto (con aviso explícito sobre Google Maps Platform pendiente para dirección exacta de calle) y eventos programados en ese recinto. |
| **Nivel 5** | Evento (`#/eventos/:slug`) | Ficha completa con identidad visual artística por género/escena, mapa de sectores y flujo de compra DEMO. |

Se conserva la **geolocalización opt-in («Usar mi ubicación»)** con resolución offline Point-in-Polygon y manejo explícito de permiso denegado, baja precisión o coordenadas fuera del Perú, más sincronización bidireccional `hover tarjeta ↔ resaltado en mapa`.

---

## 6. Análisis y Reducción Medida del Peso del Bundle (Web 1.3 vs Web 1.4)

En Web 1.3, `store.tsx` importaba `readLocationPreference` desde `geolocation.ts`, lo que arrastraba estáticamente `peru-regions-geo.ts` (`155 kB`) al bundle inicial. En Web 1.4 se extrajo [`location-pref.ts`](../../lab/src/web11/lib/location-pref.ts) y se aplicó `React.lazy` + `import()` dinámico a `PeruInteractiveMap`, `geolocation`, `peru-regions-geo` y `peru-provinces-geo`.

| Artefacto (`vite build`) | AFORO Web 1.3 | AFORO Web 1.4 | Variación |
| :--- | ---: | ---: | :--- |
| **Chunk inicial `web11-*.js`** | `348.61 kB` (`106.84 kB` gzip) | **`188.16 kB` (`49.42 kB` gzip)** | **−46.0 % bruto / −53.7 % gzip** |
| Chunk diferido `peru-regions-geo-*.js` | Integrado en inicial | `151.62 kB` (`53.25 kB` gzip) | Solo carga al abrir mapa o geolocalización |
| Chunk diferido `peru-provinces-geo-*.js` | No existía | `140.33 kB` (`44.50 kB` gzip) | Solo carga al entrar a Nivel 2 (Departamento) |
| Chunk diferido `PeruInteractiveMap-*.js` | Integrado en inicial | `14.12 kB` (`5.22 kB` gzip) | Carga diferida (`React.lazy`) |
| Chunk diferido `LocalScenePage-*.js` | `10.17 kB` | `13.31 kB` (`4.31 kB` gzip) | Split-view 5 niveles + filtros Airbnb |
| Chunk diferido `geolocation-*.js` | Integrado en inicial | `3.03 kB` (`1.29 kB` gzip) | Carga dinámica solo al pulsar «Usar mi ubicación» |
| Chunk diferido `TicketsModal-*.js` | `14.70 kB` | `15.51 kB` (`5.73 kB` gzip) | Rediseño completo Wallet Carbon |
| Chunk diferido `CircularCarousel-*.js` | `204.13 kB` (`65.62 kB` gzip) | `204.13 kB` (`65.62 kB` gzip) | Sin cambios (lazy) |

---

## 7. Verificación Automatizada y Evidencias Visuales

### 7.1 Pruebas ejecutadas

- **`npm --prefix lab run check`**:
  - Pruebas unitarias (`node --test`): **19 / 19 aprobadas, 0 fallidas** (incluye integridad de los 420 eventos, 26 regiones, 195 provincias únicas INEI, geolocalización offline, 6 identidades visuales, bloqueo a API Core y decodificación QR con `jsQR`).
  - Chequeo estático (`tsc --noEmit`): **0 errores**.
  - Compilación de producción (`vite build`): **exitosa**.
- **`node lab/tests/web11-browser.mjs` (Chromium real sobre `http://127.0.0.1:4180/web-1-1.html`)**:
  - Salida: `WEB14_BROWSER_OK`, **0 errores de consola, 0 `pageerror`, 0 peticiones externas**.
  - Hero: 10 transiciones consecutivas + retorno a `0` con cursor sobre la foto, Pausa/Reanudar, Siguiente manual, `visibilitychange`, `reduced-motion`.
  - Carrito vacío y poblado en Carbon, Wallet vacía (`0` `.wallet-cover`), Historial y Próximas 3D con QR `#ffffff` / `#000000` (`128×128 px`).
  - Escena Local: etiquetas departamentales verificadas, «Buscar en esta zona», **11 provincias INEI renderizadas en Ayacucho**, navegación Nivel 1 → 2 → 3 → 4 → 5, geolocalización concedida y denegada.
  - **Desborde horizontal en 6 anchos**: `0 px` en **360, 390, 768, 1024, 1440 y 1920 px** (Inicio y Escena Local).

### 7.2 Evidencias generadas (`lab/test-results/web-1-4/`)

- `01-hero-compacto-desktop.png`
- `02-carrito-vacio-desktop.png` y `07-carrito-con-productos-desktop.png`
- `03-wallet-vacia-desktop.png`, `03b-wallet-historial-desktop.png` y `08-wallet-proximas-3d-desktop.png`
- `04-escena-nivel1-airbnb-desktop.png`, `05-escena-nivel2-ayacucho-provincias-desktop.png` y `06-escena-nivel4-recinto-desktop.png`
- `09-escena-360-mobile.png` y `09-escena-768-tablet.png`
- `recorrido-web-1-4.webm` y `report.json`

---

## 8. Limitaciones Declaradas y Pendientes

1. **Google Maps Platform**: la geolocalización exacta de recintos a nivel de calle y el mapa interactivo de recintos siguen **pendientes** de API key y configuración en fases posteriores; el Nivel 4 muestra recintos referenciales DEMO asociados a su provincia oficial INEI.
2. **Corte censal del GeoJSON provincial**: `peru_provincial_simple.geojson` corresponde al corte INEI 2007 (195 provincias únicas); la provincia de Putumayo (Loreto, creada en 2014 por Ley 30186) figura aún integrada dentro del polígono de Maynas.
3. **Entorno DEMO**: todos los eventos, precios, compras, pases QR y contadores operan exclusivamente en almacenamiento local del laboratorio sin conexión a backend ni pasarela de pagos.
4. **Siguiente paso**: aprobación artística y funcional del Product Owner + auditoría independiente de seguridad (Antigravity Carbon) antes de planificar la migración controlada a `frontend/`.
