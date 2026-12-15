# 04 — Arquitectura de Escena Local, Motor Event Experience e Integración en Studio

**Cumplimiento arquitectónico:** Monolito Modular (`ADR-001`), Arquitectura Hexagonal (`ADR-002`), Integridad de Inventario (`ADR-003`), QR Ed25519 (`ADR-005`).

---

## 1. Propuesta Arquitectónica de **Escena Local**

### 1.1. Ubicación y Flujo de Usuario
- **Sección independiente** en el menú principal de AFORO Web con ruta dedicada: **`/escena-local`** (registrada en `frontend/src/router.tsx` con carga diferida `React.lazy` para no penalizar el bundle inicial de `/`).
- **Layout Split-View Responsive**:
  - *Desktop*: panel izquierdo con filtros + lista curada de eventos/recintos/talento local; panel derecho con **Google Maps interactivo** en tema oscuro alineado a AFORO.
  - *Mobile*: alternancia rápida entre vista **Lista** y vista **Mapa** con *bottom sheet* de vista previa al tocar un marcador.

### 1.2. Integración con Google Maps Platform (Reutilizando `studio/src/geography.ts`)
- Extraer o replicar el cargador asíncrono nativo ya probado en [`studio/src/geography.ts`](../../studio/src/geography.ts) (`maps.googleapis.com/maps/api/js?v=weekly&loading=async&language=es`) usando:
  - `importLibrary("maps")`, `importLibrary("marker")` (`AdvancedMarkerElement`) y `@googlemaps/markerclusterer` para agrupar eventos cercanos.
  - `VITE_GOOGLE_MAPS_KEY` y `VITE_GOOGLE_MAPS_MAP_ID` (con Cloud-based Maps Styling en modo oscuro).
  - **Degradación elegante obligatoria**: si la clave no está configurada o la cuota falla, Escena Local sigue 100 % operativa mediante selector manual de ciudad + listado filtrado y enlace externo *"Cómo llegar"*.
- **Privacidad y geolocalización voluntaria**:
  - La ubicación del usuario (`navigator.geolocation`) **nunca** se solicita al cargar la página; solo al pulsar explícitamente *"Usar mi ubicación"*.
  - Las coordenadas del usuario se procesan en memoria en cliente para centrar el mapa y calcular distancias (fórmula Haversine) o enviar filtros temporales; no se persisten perfiles de rastreo.
  - Siempre coexiste con **selección manual de ciudad** (Lima, Arequipa, Cusco, Trujillo, Ayacucho, Máncora, Iquitos, Cajamarca, Huancayo, etc.).

### 1.3. Integración con el Módulo `Catalog` (Backend Monolito Modular)
Sin crear microservicios, se propone extender el contrato de lectura del módulo `Catalog`:
- **Datos ya existentes aprovechables**: cada recinto creado en Studio (`LocationPicker.tsx`) ya almacena `name`, `address`, `city`, `country`, `latitude`, `longitude`, `placeId`.
- **Extensión propuesta en `Catalog`**:
  - Endpoint de lectura pública (puerto de entrada `ICatalogFacade`): `GET /api/v1/catalog/scene` (o extensión de `GET /api/v1/catalog/events` con parámetros `city`, `lat`, `lng`, `radiusKm`, `genre`, `from`, `to`).
  - Respuesta liviana orientada a mapa: lista de eventos publicados futuros con coordenadas del recinto, fecha, categoría, precio mínimo, portada y metadatos de recinto/talento local.
  - En modo `[DEMO / SIMULADO]` sin backend, la vista consume coordenadas reales referenciales de los recintos del catálogo local (`frontend/src/data/events.ts`), manteniendo visible el indicador de modo demostración (Principio IV).

---

## 2. Propuesta del Motor Declarativo **Event Experience**

### 2.1. Principio de Seguridad Innegociable
**Cero ejecución de código arbitrario generado por IA o por usuarios.** El motor no acepta HTML crudo, `<script>`, CSS libre (`style` arbitrario sin sanitizar), URLs `javascript:` ni expresiones evaluables. Toda personalización se expresa mediante un **documento JSON declarativo versionado** validado estrictamente por esquema (evolucionando el patrón de [`studio/src/aiContracts.ts`](../../studio/src/aiContracts.ts)).

### 2.2. Esquema Declarativo Propuesto (`EventExperienceV1`)

```json
{
  "schemaVersion": 1,
  "template": "cinematic-stage | editorial-poster | underground-club | festival-chronicle",
  "palette": {
    "background": "#101114",
    "surface": "#17181d",
    "accent": "#ff5538",
    "secondaryAccent": "#d8f36a",
    "autoContrast": true
  },
  "typography": {
    "display": "inter-display | barlow-condensed | lora-editorial",
    "body": "inter | manrope | dm-sans"
  },
  "composition": {
    "heroLayout": "fullscreen-bleed | split-editorial | centered-poster",
    "sectionOrder": ["hero", "story", "lineup", "venue", "tickets"]
  },
  "media": {
    "coverUrl": "https://...",
    "bannerUrl": "https://...",
    "teaserVideoUrl": null,
    "treatment": "natural | high-contrast | monochrome | duotone",
    "gallery": []
  },
  "motion": {
    "intensity": "none | subtle | expressive",
    "pageTransition": "fade | morph-cover | curtain"
  },
  "lineup": {
    "presentation": "spotlight-cards | editorial-list | timeline",
    "artists": []
  },
  "ticketIdentity": {
    "style": "minimal-dark | collector-foil | festival-pass",
    "badgeLabel": "EDICIÓN ESPECIAL",
    "accentColor": "#ff5538"
  }
}
```

### 2.3. Garantías Técnicas del Motor
1. **Lista blanca estricta**: plantillas, fuentes, tratamientos, transiciones e intensidades son enums cerrados.
2. **Contraste automático WCAG**: el motor calcula luminancia relativa (reutilizando y ampliando la función `contrast()` ya presente en `studio/src/pages/EventIdentity.tsx`) para garantizar legibilidad sobre cualquier color elegido.
3. **Aislamiento de la compra y del QR**:
   - Los módulos de `TicketPicker`, `CartDrawer` y `Checkout` mantienen controles accesibles e inalterados en su lógica transaccional.
   - En `DigitalTicket.tsx`, `ticketIdentity` solo decora el marco/cabecera coleccionable del pase; el bloque QR (contraste estricto negro sobre blanco, zona de silencio/quiet zone y payload firmado Ed25519) **jamás** puede perder contraste ni deformarse.
4. **Compatibilidad hacia atrás**: si un evento no define `experienceConfig`, AFORO Web aplica un preset por defecto equivalente al diseño base 2.0.

---

## 3. Integración en **AFORO Studio** con **AFORO Intelligence**

En lugar de construir un editor separado desde cero, se extiende la infraestructura ya operativa en `studio/`:

1. **Evolución de `EventIdentity.tsx` ➔ `EventExperienceEditor`**:
   - Reemplaza/amplía las 4 pestañas actuales (`Color`, `Tipografía`, `Recursos`, `Dirección creativa`) añadiendo controles declarativos para **Plantilla**, **Composición**, **Movimiento**, **Presentación de Artistas** e **Identidad de Entrada Digital**.
2. **Vista Previa Interactiva Multi-Modo**:
   - Evolucionar `CommercialIdentity` a un panel lateral con 3 vistas conmutables: **Desktop Event Page**, **Mobile Event Page** y **Entrada Digital (Ticket Preview)**, consumiendo exactamente el mismo motor de tokens CSS que AFORO Web (idealmente mediante un contrato compartido de tipos/reglas).
3. **Extensión Segura de AFORO Intelligence (`studio/src/intelligence.tsx` y `aiContracts.ts`)**:
   - Añadir una ruta versionada (ej. `/api/ai/events/experience-proposal`, `version: 2` o extensión retrocompatible de `/api/ai/events/proposal`) que reciba el brief del promotor (género, ciudad, recinto, atmósfera) y devuelva un objeto `EventExperienceV1` válido bajo `additionalProperties: false`.
   - Mantener los controles ya existentes: `AbortController`, modo `test`, validación estricta en backend y frontend, botón *"Aplicar propuesta de Gemini"* y edición manual posterior por el promotor.
4. **Persistencia en el Monolito Modular**:
   - Guardar `experience_config JSONB` (validado en la capa de Aplicación del módulo `Catalog` antes de persistir en PostgreSQL), preservando el desacoplamiento hexagonal.
