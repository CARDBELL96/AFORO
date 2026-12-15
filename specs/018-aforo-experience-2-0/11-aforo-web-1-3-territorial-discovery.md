# Spec 018 — Documento 11: AFORO Web 1.3 — Territorial Discovery & Experience

**Estado:** Tercera iteración evolutiva completada y verificada en `lab/`; pendiente de aprobación artística y funcional del Product Owner  
**Fecha:** 2026-12-05  
**Base evolutiva:** Evolución directa sobre **AFORO Web 1.2** ([`10-aforo-web-1-2-creative-refinement.md`](10-aforo-web-1-2-creative-refinement.md)) en [`http://127.0.0.1:4180/web-1-1.html`](http://127.0.0.1:4180/web-1-1.html), preservando intactas todas las versiones anteriores del laboratorio (`/#/`, `/#/claude-experience`, `/#/advanced-motion`, `/#/corte-creativo`) y sin modificar `frontend/`, `studio/`, `access/`, `backend/`, `package.json` raíz ni `lab/package.json`.  
**Rama de trabajo:** `dev` (sin commits, sin push, sin merges, sin despliegues)

---

## 1. Evolución Implementada: AFORO Web 1.2 vs AFORO Web 1.3

| Área | AFORO Web 1.2 | AFORO Web 1.3 — Territorial Discovery & Experience |
| :--- | :--- | :--- |
| **Hero cinematográfico automático** | 6,5 s, montaba los 10 `<img>` simultáneamente, fotografía más oscurecida (`0,84`) y repetía el artista bajo títulos que ya lo incluían | **7 s por concierto** con reproducción automática inicial (pausada si `prefers-reduced-motion: reduce` o al ocultar la pestaña vía `visibilitychange`), **precarga exclusiva de la siguiente fotografía** (`mountedHeroSlides: 1` en reposo, máximo `2` durante la transición), transición cinematográfica GSAP con `clip-path` + profundidad + desplazamiento coordinada con título/subtítulo/fecha/precio, fotografía más luminosa (`0,95`) y scrim direccional, eliminación de repetición redundante del artista y escala tipográfica contenida para títulos extensos |
| **Navegación comercial** | `01 Cartelera \| 02 Escena Local \| 03 En tendencia \| 04 Ciudades` | Reorganizada sin numeración decorativa: **`Cartelera \| En tendencia \| Ciudades \| 📍 Escena Local`**, colocando **Escena Local** al final distinguida mediante ícono de ubicación y píldora contorneada en Lime `#D8F36A` |
| **Exploración territorial multinivel** | Un solo nivel de mapa + filtro lateral en Escena Local | **Arquitectura real de 3 niveles** sincronizada con ruta y parámetros (`#/escena-local`, `?region=Loreto`, `?region=Loreto&city=Iquitos`), breadcrumbs y retorno explícito: **NIVEL 1 — Perú** (mapa nacional de 26 unidades + invitación a geolocalización + directorio de departamentos), **NIVEL 2 — Departamento** (transición de enfoque + portada panorámica regional + identidad cultural + provincias oficiales INEI + ciudades clicables + cartelera regional), **NIVEL 3 — Ciudad** (agenda urbana con filtros de género, fecha, precio y recinto + búsqueda sin tildes + mapa sincronizado) |
| **Corrección UBIGEO y pulido del mapa** | `Lima Provincias` usaba `1508` (código de Huaura) y etiquetas vecinas podían acercarse al hacer zoom | `Lima Provincias` utiliza el identificador interno diferenciado **`LP-15`** (`Dpto. 15 (9 prov.)`) listando sus 9 provincias verificadas del INEI sin usar `1508`; `user-select: none` evita selección de texto al arrastrar; desplazamientos finos de rótulos corrigen superposiciones (`Lima`/`Callao`, `Ayacucho`/`Abancay`); barras de desplazamiento estilizadas |
| **Franjas de ciudades y cobertura urbana** | 6 franjas usando composiciones variadas sin explorador del resto de ciudades | **6 franjas panorámicas con fotografías geográficas representativas dedicadas** (`city-ayacucho.jpg`, `city-lima.jpg`, `city-cusco.jpg`, `city-arequipa.jpg`, `city-trujillo.jpg`, `city-iquitos.jpg` — sin fotos de conciertos como geografía) + **explorador desplegable de las 44 ciudades reales del catálogo DEMO** con búsqueda por ciudad o departamento, conteos reales y enlace a Nivel 3 y Cartelera |
| **Geolocalización con privacidad estricta** | Inexistente | Acción explícita **«Usar mi ubicación»** (`navigator.geolocation`, nunca automática al cargar) en Inicio y Escena Local; resolución **Point-in-Polygon offline** sobre las 26 geometrías y 38 polígonos provinciales oficiales del INEI (`lib/geolocation.ts`); maneja permiso denegado, ubicación desactivada, timeout, coordenadas fuera del Perú, baja precisión y ausencia de ciudad exacta sin inventar localidades; **cero almacenamiento persistente, red o logs de lat/lon**, recordando solo la preferencia territorial y sincronizando mapa, carrusel local y franjas de ciudades |

---

## 2. Decisiones Técnicas y Privacidad (Cumplimiento Carbon & Constitution)

1. **Resolución territorial offline sobre polígonos INEI ([`lab/src/web11/lib/geolocation.ts`](../../lab/src/web11/lib/geolocation.ts) + [`peru-regions-geo.ts`](../../lab/src/web11/data/peru-regions-geo.ts))**:
   - Se incorporaron anillos geográficos simplificados de las 26 unidades territoriales y 38 provincias del catálogo derivados directamente de `juaneladio/peru-geojson` (commit `3213eeb1bbe537f88dead45a2aadaa276fa9451d`, fuente INEI).
   - Las coordenadas de `navigator.geolocation.getCurrentPosition` se evalúan únicamente en memoria RAM y se descartan de inmediato; `localStorage` (`aforo.web11.location.v1`) guarda exclusivamente `{ unit, city?, source }` (verificado por aserción automatizada en Chromium).
   - Cuando la precisión es baja (`> 35 km` para ciudad o `> 120 km` para departamento) o la provincia oficial no tiene una ciudad exacta en el catálogo, el sistema resuelve el departamento y solicita selección manual de ciudad sin inventar ubicaciones.
2. **Procedencia fotográfica regional ([`lab/public/creditos.html`](../../lab/public/creditos.html))**:
   - Se generaron 6 panorámicas geográficas representativas adicionales (`city-ayacucho.jpg`, `city-cusco.jpg`, `city-arequipa.jpg`, `city-trujillo.jpg`, `city-iquitos.jpg`, `region-andes.jpg`) complementando `city-lima.jpg`, todas atribuidas como ilustraciones sintéticas académicas DEMO sin texto ni personas reales.
3. **Google Maps Platform**: permanece explícitamente marcado como pendiente de configuración, sin claves expuestas ni llamadas a servicios externos.

---

## 3. Verificación Automatizada y Evidencias Reproducibles

### 3.1 Suite unitaria, tipado y build (`npm --prefix lab run check`)
- **Pruebas unitarias (`node --test`)**: **19 / 19 aprobadas** (`0` fallidas; [`lab/tests/web11.test.mjs`](../../lab/tests/web11.test.mjs)):
  - Verificación de `LP-15` para Lima Provincias (sin `1508`) y sus 9 provincias verificadas.
  - Verificación del inventario completo de ciudades (`44` ciudades reales en el catálogo de 420 eventos).
  - Resolución Point-in-Polygon probada para **Ayacucho (`-13.1631, -74.2236`)**, **Lima Metropolitana (`-12.0464, -77.0428`)**, **Loreto / Iquitos (`-3.7491, -73.2538`)**, **fuera del Perú (`40.4168, -3.7038`)** y **baja precisión (`75 000 m`)**.
  - No-duplicación Hero vs Carrusel, 6 identidades declarativas, bloqueo `LAB_ISOLATED` y decodificación real `jsQR`.
- **Compilación**: `tsc --noEmit` sin errores y Vite multi-página limpio (`web11` JS `348,61 kB` / `106,85 kB` gzip incluyendo las 26 geometrías SVG + 38 polígonos provinciales offline; CSS `170,83 kB` / `31,35 kB` gzip).

### 3.2 Suite Chromium E2E (`node lab/tests/web11-browser.mjs`)
- **Resultado**: `WEB13_BROWSER_OK` (`0` errores de consola, `0` `pageerror`, `0` peticiones externas, `0` peticiones mutadoras).
- **Verificaciones clave medidas en navegador**:
  - **Hero automático real**: avanzó solo a los 7 s de `"The 1975 — AFORO Sessions"` a `"RÜFÜS DU SOL — After Dark"`, luego manualmente a `"Bad Bunny — Urban Night"`; `mountedHeroSlides: 1`; sin repetición del nombre del artista en el subtítulo.
  - **Navegación**: `['Cartelera', 'En tendencia', 'Ciudades', 'Escena Local']`, `hasNumbersInNav: false`.
  - **Explorador urbano**: `allCitiesCount: 44`, búsqueda de `Oxapampa` devuelve `1` coincidencia exacta.
  - **3 niveles territoriales**: Nivel 1 (Perú, 26 polígonos) → Nivel 2 (`?region=Loreto`) → Nivel 3 (`?region=Loreto&city=Iquitos`, filtro por recinto) → retorno a Nivel 2 y Nivel 1.
  - **Geolocalización simulada**: Ayacucho (actualiza coordinadamente mapa, carrusel local a `Ayacucho` y primera franja a `AYACUCHO`), Lima Metropolitana, Loreto, Fuera del Perú (Madrid) y Permiso denegado; verificado `noCoordsStored: true` en `localStorage`.
  - **Regresión comercial y QR**: Ficha Jazz → Carrito → Checkout → Confirmación `#/compra/AFR-ORDER-...` → Wallet 3D con QR plano `#ffffff`/`#000000` (`128×128 px`).
  - **Responsive y accesibilidad**: `0 px` de desbordamiento en `360×800`, `390×844` (Nivel 2 Loreto), `1440×900` y `1920×1080`; en `prefers-reduced-motion: reduce`, el Hero inicia pausado y *En tendencia* despliega vista lista accesible.

### 3.3 Evidencias locales (`lab/test-results/web-1-3/`)
- Grabación de recorrido: `recorrido-web-1-3.webm` y `report.json`.
- Capturas desktop (`1440×900`): `01-hero-auto-1-desktop.png`, `01-hero-auto-2-desktop.png`, `02-ciudades-franjas-desktop.png`, `02b-explorador-ciudades-desktop.png`, `03-nivel1-peru-desktop.png`, `04-nivel2-loreto-desktop.png`, `05-nivel3-iquitos-desktop.png`, `06-geo-ayacucho-desktop.png`, `06b-geo-fuera-peru-desktop.png`.
- Capturas móvil (`360×800` y `390×844`): `01-home-360-mobile.png`, `04-nivel2-loreto-390-mobile.png`.
- Las evidencias anteriores de `web-1-1/` y `web-1-2/` permanecen intactas para comparación directa.

---

## 4. Limitaciones y Pendientes

1. **Resolución de ciudad a nivel distrital/calle**: la geolocalización offline opera a nivel de departamento y provincia oficial INEI sin servicios externos; para geolocalización exacta de recintos o direcciones urbanas deberá integrarse Google Maps Platform / Geocoding API con clave restringida en una etapa autorizada posterior.
2. **Panorámicas individuales para los 26 departamentos**: los 6 polos urbanos principales + macrorregión andina cuentan con panorámicas propias y los departamentos restantes comparten la panorámica de su macrorregión geográfica (Costa Norte, Costa Centro, Sierra, Altiplano, Selva) hasta incorporar un banco fotográfico verificado para las 26 unidades.
3. **Aprobación pendiente**: detenido en `lab/` a la espera de aprobación artística y funcional del Product Owner y revisión independiente de Carbon antes de migrar a `frontend/`.
