# 08 — Motor de Descubrimiento (PostgreSQL), Requisitos de Escena Local y Handoff

**Feature:** `specs/018-aforo-experience-2-0/`  
**Compatibilidad arquitectónica:** Monolito Modular (`ADR-001`), Arquitectura Hexagonal (`ADR-002`), PostgreSQL 16 como fuente de verdad (`ADR-003`), Seguridad validada en [`SECURITY-AUDIT.md`](SECURITY-AUDIT.md).

---

## 1. Motor de Descubrimiento en PostgreSQL 16 (Módulo `Catalog`)

### 1.1. Extensiones y Normalización (100 % nativas en PostgreSQL 16)
Se propone un buscador híbrido dentro del adaptador secundario `PgCatalog` (`backend/src/modules/catalog/infrastructure/postgres.ts`), usando exclusivamente extensiones estándar incluidas en PostgreSQL 16 (`contrib`):
- **`unaccent`**: elimina tildes y diacríticos (`"Arequipa"`, `"Áncash"` ➔ `"ancash"`, `"Huánuco"` ➔ `"huanuco"`, `"electrónica"` ➔ `"electronica"`, `"peña"` ➔ `"pena"`).
- **`pg_trgm`**: similitud por trigramas (`%`, `word_similarity`) para tolerar errores tipográficos (`"ayacuhco"` ➔ `"Ayacucho"`, `"cumbya"` ➔ `"cumbia"`, `"trujilo"` ➔ `"Trujillo"`) y alimentar el **autocompletado**.
- **Full-Text Search en español (`to_tsvector('spanish', ...)`)**: *stemming* natural del español (`"conciertos"` = `"concierto"`, `"festivales"` = `"festival"`), combinado con `unaccent` mediante una función `IMMUTABLE` controlada (`aforo_unaccent(text)`) para permitir columna generada e índice GIN.

### 1.2. Sinónimos y Expansión de Categorías (Dominio Peruano)
En lugar de depender de archivos de diccionario en el sistema operativo del servidor PostgreSQL (difíciles de desplegar en Azure/Railway Managed Postgres), los **sinónimos culturales y de categorías** se modelan como una tabla ligera en `Catalog` (`catalog_search_synonyms`) o mapa en la capa de Aplicación:
- Ejemplos: `chicha` ⇄ `cumbia-chicha`, `huayno` / `sikuri` / `folklore` / `teatro` ⇄ `cultura`, `gratis` / `libre` ⇄ `price_min = 0`, `electro` / `techno` / `house` ⇄ `electronica`, `lima` ➔ incluye `lima-metropolitana` (y opción de expandir a `callao`).
- La consulta del usuario se expande en la capa de Aplicación antes de ejecutar `websearch_to_tsquery('spanish', ...)`.

### 1.3. Evaluación Técnica: PostGIS vs. Alternativas Más Simples

| Criterio | Alternativa A: Bounding Box + Haversine SQL (`B-Tree` en `lat`/`lng`) | Alternativa B: `cube` + `earthdistance` (`contrib` PG) | Alternativa C: **PostGIS** (`geography(Point, 4326)` + `GiST`) |
| :--- | :--- | :--- | :--- |
| **Instalación / Ops** | **Cero extensiones externas** (funciona en cualquier PostgreSQL 16, Docker ligero, Azure, Railway). | Incluida en `postgresql-contrib`. | Requiere imagen/extensión `postgis` (~150+ MB adicionales, mayor complejidad en CI/Docker). |
| **Rendimiento con 420–20,000 eventos** | **< 5 ms** usando pre-filtro de caja (`latitude BETWEEN minLat AND maxLat AND longitude BETWEEN minLng AND maxLng`) + cálculo Haversine exacto en filas filtradas. | **< 5 ms** con índice GiST `ll_to_earth`. | **< 5 ms** (ventaja real solo a partir de >100,000 registros o polígonos/rutas complejas). |
| **Soporte a requisitos de AFORO** | Cumple 100 %: radio en km, orden por distancia, vista por mapa (*viewport bounds* `north/south/east/west`). | Cumple 100 % para puntos y radios. | Sobredimensionado para puntos simples de recintos. |
| **Recomendación** | **ADOPTAR EN FASE ACTUAL (Recomendada)** | Alternativa válida si se desea índice espacial sin PostGIS. | **POSPONER** (solo si en el futuro se requieren polígonos de distritos o >100k eventos). |

### 1.4. Ranking de Relevancia Compuesto y Autocompletado
- **Fórmula de relevancia (`score`)**:
  $$\text{score} = 0.45 \cdot \text{fts\_rank} + 0.25 \cdot \text{trgm\_similarity} + 0.15 \cdot \text{temporal\_boost} + 0.15 \cdot \text{geo\_proximity}$$
  - Pesos FTS (`setweight`): `A` para título y artista, `B` para ciudad/distrito/recinto/departamento, `C` para género y tags, `D` para descripción.
  - `temporal_boost`: prioriza eventos próximos futuros (descarta o degrada eventos pasados).
- **Autocompletado (`GET /api/v1/catalog/suggest?q=...`)**:
  - Activo desde 2 caracteres, *debounce* $\ge 250\text{ ms}$, límite máximo 8 sugerencias agrupadas en: **Eventos**, **Ciudades / Distritos**, **Recintos** y **Géneros**.
- **Filtros combinados (`GET /api/v1/catalog/search`)**:
  - Parámetros combinables: `q`, `department`, `province`, `district`, `city`, `ubigeo`, `genre`, `freeOnly`, `localTalentOnly`, `priceMin`, `priceMax`, `dateFrom`, `dateTo`, `lat`, `lng`, `radiusKm`, `bounds` (`n,s,e,w` del mapa), `sort` (`relevance | date | distance | price_asc`), `page`, `limit` (máx. 50).
- **Sugerencias cuando no hay resultados**: relajar primero radio geográfico ➔ sugerir corrección trigrama (*"¿Quisiste decir Ayacucho?"*) ➔ mostrar eventos próximos en el mismo departamento.
- **Integración futura con AFORO Intelligence**:
  - El motor determinista de PostgreSQL es la base obligatoria (rápida, barata, sin alucinaciones).
  - En una fase posterior, **AFORO Intelligence** puede actuar opcionalmente como traductor de lenguaje natural (*"algo de música andina gratis en Cusco este finde"*) a **parámetros JSON estrictos** del endpoint `/api/v1/catalog/search` (sin jamás generar SQL libre ni inventar eventos fuera de PostgreSQL).

---

## 2. Requisitos Formales de **Escena Local** (`/escena-local`)

1. **Exploración territorial jerárquica (`RF-ESC-01`)**:
   - Selector en cascada o filtros rápidos: **Departamento (25) ➔ Provincia ➔ Distrito / Ciudad**, con acceso directo a **Lima Metropolitana**, **Callao** y **Lima Provincias**.
   - Contadores reales de eventos disponibles por territorio.
2. **Google Maps y marcadores agrupados (`RF-ESC-02`)**:
   - Carga diferida exclusiva de `/escena-local` reutilizando el patrón nativo de `studio/src/geography.ts` (`v=weekly`, `loading=async`, `AdvancedMarkerElement`) + `@googlemaps/markerclusterer`.
   - Tema visual oscuro coherente con AFORO Web (Cloud-based Map Styling).
   - Fallback completo sin mapa cuando no exista `VITE_GOOGLE_MAPS_KEY` o falle la red.
3. **Sincronización bidireccional Mapa ⇄ Resultados (`RF-ESC-03`)**:
   - Mover/hacer zoom en el mapa ofrece botón *"Buscar en esta zona"* (evitando disparar peticiones en cada píxel de arrastre y cuidando cuotas).
   - Seleccionar un marcador resalta la tarjeta y abre una vista previa rápida (título, fecha, recinto, precio/gratuito, CTA a `/eventos/:slug`).
   - Hacer hover/foco sobre una tarjeta de la lista resalta su marcador en el mapa.
4. **Eventos próximos y agenda cultural (`RF-ESC-04`)**:
   - Atajos temporales: *Hoy*, *Este fin de semana*, *Este mes*, *Todos los próximos* y filtro por *Gratuitos*.
5. **Descubrimiento de talento local (`RF-ESC-05`)**:
   - Filtro dedicado *"Talento local"* y sección editorial destacada de colectivos, bandas emergentes y festividades propias de la región seleccionada.
6. **Geolocalización voluntaria y privacidad (`RF-ESC-06`, alineado a `SEC-018-04`)**:
   - Nunca solicitar ubicación al abrir `/escena-local`; solo tras clic explícito en *"Cerca de mí"*.
   - Sin `watchPosition`, sin almacenamiento en `localStorage`/cookies/logs; alternativa manual siempre visible en primer plano.
7. **Control de cuotas y costos de Google Maps Platform (`RF-ESC-07`, alineado a `SEC-018-03`)**:
   - Cargar Maps JS API únicamente al entrar a `/escena-local`.
   - Evitar llamadas innecesarias a *Places Autocomplete* para navegación de catálogo: usar el catálogo UBIGEO local + `/api/v1/catalog/suggest` (costo \$0) para buscar ciudades, distritos y eventos; reservar Google Maps JS solo para el renderizado del mapa interactivo.
   - Configurar restricciones por HTTP Referrer (`Referrer-Policy: strict-origin-when-cross-origin`), restricción de API y alerta/tope de presupuesto en Google Cloud Console (`[No verificado]` el plan activo de facturación del proyecto).

---

## 3. Criterios de Aceptación Verificables

| ID | Criterio de Aceptación | Ejemplo Verificable |
| :--- | :--- | :--- |
| **CA-01** | **Cobertura territorial completa**: El generador produce exactamente 400 eventos adicionales (420 totales) con $\ge 6$ eventos en cada una de las 26 unidades territoriales y códigos UBIGEO válidos de 6 dígitos. | Consultar por `department = "Madre de Dios"` devuelve 6 eventos; `Lima Metropolitana` devuelve 80 adicionales; los 20 eventos originales siguen presentes sin cambios. |
| **CA-02** | **Honestidad demostrativa**: Ningún evento sintético atribuye shows ficticios a artistas reales confirmados y todos exponen estado DEMO y fechas futuras relativas a `now`. | Al ejecutar el generador hoy o en 6 meses, `startsAt > now` para el 100 % de los 400 eventos y `isSyntheticDemo === true`. |
| **CA-03** | **Tolerancia a acentos y errores tipográficos**: El buscador encuentra resultados pese a omitir tildes o cometer 1–2 errores de tipeo. | Buscar `"musica electronica huanuco"` o `"ayacuhco carnaval"` devuelve los eventos correspondientes ordenados por relevancia. |
| **CA-04** | **Filtros combinados y gratuidad**: La combinación de territorio + género + gratuidad + fecha devuelve intersección exacta. | `department=Cusco&genre=cultura&freeOnly=true` devuelve solo eventos culturales gratuitos en Cusco. |
| **CA-05** | **Búsqueda por proximidad sin PostGIS**: El filtro por radio (`lat`, `lng`, `radiusKm`) devuelve eventos dentro del radio ordenados por distancia ascendente. | Desde el centro de Arequipa (`-16.4090, -71.5375`) con `radiusKm=15`, aparecen primero los eventos de Arequipa/Yanahuara/Cayma y se excluye Mollendo/Colca. |
| **CA-06** | **Sincronización y fallback de Escena Local**: Sin `VITE_GOOGLE_MAPS_KEY`, `/escena-local` muestra el aviso claro y permite explorar los 420 eventos por Departamento/Provincia/Distrito sin errores en consola. | Desactivar la variable de entorno ➔ navegar a `/escena-local` ➔ filtrar por `Puno` ➔ ver listado completo y enlaces a detalle. |
| **CA-07** | **Privacidad verificable**: Al cargar `/escena-local` no se invoca `navigator.geolocation` hasta que el usuario pulsa explícitamente *"Cerca de mí"*. | Prueba E2E Playwright espía `navigator.geolocation.getCurrentPosition`: 0 llamadas al montar, 1 llamada solo tras clic del usuario. |

---

## 4. Handoff Concreto para Codex (Fase de Expansión Nacional y Descubrimiento)

```markdown
### Handoff [Antigravity Neon -> Codex]
- **Feature / Spec**: `specs/018-aforo-experience-2-0/` (Documentos `06`, `07`, `08` y `SECURITY-AUDIT.md`)
- **Nivel de tarea**: Nivel 3 (Implementación Backend + Frontend + Auditoría Carbon al finalizar)
- **Independencia**: Ejecutar cuando se priorice tras el Creative Lab (`lab/`), sin interferir con los prototipos aislados en curso.
- **Objetivo concreto**:
  1. Implementar el generador determinista (seeded) de los 400 eventos demostrativos nacionales preservando los 20 eventos existentes y cumpliendo la matriz exacta de `06-expansion-nacional-y-matriz-400-eventos.md`.
  2. Extender el módulo `Catalog` en PostgreSQL 16 (`backend/src/modules/catalog/`) con migración aditiva para columnas geográficas UBIGEO (`ubigeo`, `department`, `province`, `district`, `latitude`, `longitude`), extensiones `unaccent` + `pg_trgm`, índice GIN FTS/trigrama, sinónimos y endpoints `/api/v1/catalog/search` y `/api/v1/catalog/suggest` (usando Bounding Box + Haversine, sin PostGIS).
  3. Implementar la vista `/escena-local` con carga diferida (`React.lazy`), exploración jerárquica UBIGEO, Google Maps + `@googlemaps/markerclusterer` (reutilizando el patrón de `studio/src/geography.ts`), sincronización mapa ⇄ resultados y fallback manual.
  4. Cubrir los 7 criterios de aceptación (`CA-01`..`CA-07`) con pruebas automatizadas unitarias, de integración y E2E.
- **Restricciones activas**:
  - Preservar Monolito Modular y Arquitectura Hexagonal (`Catalog` vía puertos y adaptadores).
  - Respetar todos los controles de `SECURITY-AUDIT.md` (`SEC-018-01`..`SEC-018-05`), especialmente privacidad de geolocalización y validación estricta de entradas.
  - No modificar `access/`. No hacer commit/push sin autorización expresa del Product Owner.
```
