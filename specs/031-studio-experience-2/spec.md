# Spec Kit 031 — AFORO Studio Experience 2.0

- **Fecha**: 2026-12-14
- **Rama**: `dev`
- **Estado**: En ejecución
- **Dependencias previas preservadas**: Spec Kit 028 (rendimiento y caché), Spec Kit 029 (rediseño Administrador Plus), Spec Kit 030 (experiencia post-autenticación, identidad profesional y carga base), API Core `v1.0.8` en producción.

---

## 1. Diagnóstico Verificado (Neon Producción — 2026-12-14)

Consulta de solo lectura directa sobre Neon `production` (`hidden-sea-54510961`):

| Organización | ID | Estado | Eventos publicados | Miembros asignados |
| --- | --- | --- | ---: | ---: |
| `AFORO · Catálogo académico nacional` | `02300000-0000-4000-8000-000000000001` | Activa | 180 (`demo: true`) | 0 (organización institucional sin organizadores ordinarios asignados) |
| `AFORO Demo Académico` | `3a62db8d-b32e-46a1-b07c-1a727cf71a6a` | Activa | 20 (conciertos originales) | 6 (incluyendo a Carlos Mendeez como `ORGANIZER`) |
| `EPIS` (x2) | `ca5e3c4e-...`, `cc6bb0cf-...` | Suspendida | 0 | 1 |
| **Total Catálogo Nacional (`catalog_events` / `/api/v1/catalog/published`)** | — | Activo | **200** | — |

### Conclusiones del diagnóstico
1. **Aislamiento correcto**: Carlos Mendeez ve exactamente 20 conciertos porque es miembro (`ORGANIZER`) únicamente de `AFORO Demo Académico`. Los 180 eventos restantes pertenecen legítimamente a `AFORO · Catálogo académico nacional` (organización activa y distinta). **No se concede acceso global a organizadores ordinarios ni se reasignan eventos arbitrariamente.**
2. **Brecha en Administrador Plus**: Administrador Plus no contaba con una sección dedicada de **Eventos globales** con filtros por organización, estado, búsqueda y paginación real; solo mostraba 6 filas en el resumen y un drawer acotado.
3. **Causa raíz del desbordamiento en Ventas y Estadísticas**: En `studio/src/media.tsx`, `EventImage` renderiza un `<svg className="rc-graphic">` cuando el evento conectado no tiene un `blob:` de imagen, pero `studio/src/beta21.css` solo restringía `.sales-rank img { width: 34px; height: 35px; }`. El `<svg>` se expandía al 100% del ancho de la fila flex.
4. **Causa raíz del bloque gigante neón en Creación de eventos**: En `studio/src/beta32.css:19`, `.creation-choice-ai { background: #d8f36a; color: #101114; }` saturaba visualmente la pantalla inicial de creación, y el flujo contaba con 6 pasos en vez de las 8 etapas profesionales solicitadas.

---

## 2. Alcance Funcional y Criterios de Aceptación

### A. Catálogo y administración de eventos
- **Aislamiento preservado**: Los organizadores ordinarios operan exclusivamente sobre los eventos de su organización activa.
- **Administrador Plus — Sección "Eventos globales"**: Directorio global con tabla estructurada (`AdminTable`), filtros por organización, estado de publicación, estado de ciclo de vida, búsqueda, paginación real y ficha de detalle; muestra con honestidad técnica el total publicado del servidor (`200`) y los registros del índice reciente.
- **Organizador — "Mis eventos" 2.0**:
  - Tarjetas compactas y profesionales con portadas 16:10 optimizadas y consistentes.
  - Conmutador de vista **Cuadrícula** y **Tabla**.
  - **Paginación real** (configurable / por defecto 9 en cuadrícula o 10 en tabla) con controles accesibles.
  - **Filtros**: estado, fecha/mes, género/categoría, ciudad y recinto.
  - **Contadores coherentes** con el total cargado del espacio de trabajo, búsqueda y ordenamiento (fecha, ingresos, nombre, ocupación).
  - Acciones contextuales (Administrar, Vista previa, Duplicar en modo lab / ciclo de vida en modo conectado) y estados diferenciados de carga, vacío y error.

### B. Rediseño de creación de eventos (8 etapas)
- **Pantalla inicial equilibrada**: Dos tarjetas en superficies oscuras refinadas (**AFORO Intelligence** y **Creación manual**), sin bloques gigantes neón, con iconografía expresiva, acentos moderados y estado real de disponibilidad de AFORO Intelligence (nunca simular IA si no hay proveedor configurado).
- **8 etapas con navegación por pasos y progreso real**:
  1. Información general
  2. Fecha, horario y ubicación
  3. Identidad visual y contenido
  4. Recinto y distribución (reutilizando `VenueDesigner` y biblioteca de recintos)
  5. Sectores, entradas, precios y capacidad
  6. Configuración comercial (condiciones, políticas y reglas de venta)
  7. Vista previa comercial responsive
  8. Revisión y publicación (resumen de validación contextual y lista de errores antes de publicar)
- Guardado explícito y automático de borradores por organización en `localStorage`, recuperación de cambios con aviso claro y preservación de contratos existentes.

### C. Sistema de iconografía unificado
- Registro semántico único sobre `lucide-react` (`studio/src/components/StudioIcon.tsx`) con tamaños estandarizados (`xs=14`, `sm=16`, `md=18`, `lg=20`, `xl=24`), grosor coherente (`strokeWidth=1.85`), alineación flex, estados activos, colores semánticos, tooltips y `aria-hidden` en iconos decorativos.
- Iconos diferenciados en navegación lateral: `LayoutDashboard` (Resumen), `CalendarRange` (Eventos), `Building2` (Recintos), `BarChart3` (Ventas), `Ticket` (Entradas), `Users` (Audiencia), `ScanLine` (Accesos), `UsersRound` (Equipo), `SlidersHorizontal` (Configuración), y acciones administrativas diferenciadas en Administrador Plus. Cero emojis.

### D. Motor de experiencia dinámica
- Completa Spec Kit 030 sobre CSS y APIs nativas:
  - Transiciones suaves entre rutas y pestañas (`studio-route-enter`), respetando `prefers-reduced-motion`.
  - Skeletons específicos por vista con dimensiones reservadas (`StudioSectionSkeleton`).
  - Barra de progreso superior vinculada a operaciones reales (`StudioProgressBar`).
  - `EventImage` con `loading="lazy"`, contenedor con relación de aspecto reservada y transición de opacidad al decodificar.
  - Precarga selectiva (`prefetch`) de chunks lazy en `hover`/`focus` de los botones de navegación lateral.
  - Indicadores discretos de guardado/actualización y conservación del contenido previo durante refrescos (`keepPreviousData`) para evitar parpadeos.
  - Cancelación con `AbortController`, deduplicación y caché privada aislada por usuario/organización/permisos.

### E. Rediseño de ventas y estadísticas
- **Corrección prioritaria del Ranking de eventos**: contenedor de miniatura fijo `44px × 44px` (`flex-shrink: 0`) válido para `<img>` y `<svg className="rc-graphic">`; cada fila muestra posición (`#1`), miniatura compacta, nombre del evento, entradas vendidas, ingresos y barra proporcional de rendimiento.
- **Indicadores interactivos**: KPIs clicables que despliegan un panel de detalle real del filtro activo (sin inventar datos), además de mejoras en gráfica temporal, sectores, métodos de pago, filtros y estados vacíos.

### F. Validación, publicación y trazabilidad
- Pruebas unitarias (`npm --prefix studio test`) y compilación limpia (`npm --prefix studio run build`).
- Validación Playwright contra API Core real (`v1.0.8`) con sesiones autenticadas de Organizador y Administrador Plus en 6 resoluciones: `360`, `390`, `768`, `1024`, `1440` y `1920` px.
- Inspección visual de capturas antes/después y registro de métricas (tiempos frío/caliente, descarga inicial, CLS, solicitudes duplicadas, errores de consola).
- Publicación de `aforo-studio` en Vercel (`https://studio.aforo.tech`) y verificación productiva de bundles, hashes SHA-256 y sesiones autenticadas.
