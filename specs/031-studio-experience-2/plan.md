# Plan de Implementación — Spec Kit 031 (AFORO Studio Experience 2.0)

## Arquitectura y Restricciones
- **Estilo**: Monolito Modular (ADR-001) y Arquitectura Hexagonal (ADR-002) preservados intactos.
- **Backend**: API Core `v1.0.8` ya desplegado en Azure Container Apps; **no requiere cambios ni redespliegue** porque todos los contratos necesarios (`/studio/workspace`, `/studio/events`, `/studio/events/publish`, `/studio/events/lifecycle`, `/studio/admin/overview`, `/studio/operations`, `/studio/media`) ya están operativos en `v1.0.8`.
- **Base de datos**: Sin mutaciones en Neon. Los 200 eventos publicados permanecen íntegros (`180` en `AFORO · Catálogo académico nacional` + `20` en `AFORO Demo Académico`), preservando el aislamiento entre organizaciones.

## Módulos a Crear / Modificar en `studio/`

1. **Sistema de iconografía y motor dinámico (`C` y `D`)**:
   - Crear `studio/src/components/StudioIcon.tsx` (tamaños, grosor, colores semánticos y mapa oficial de iconos de navegación).
   - Actualizar `studio/src/media.tsx` para soporte de `loading="lazy"`, transición de opacidad al decodificar (`is-loaded`) y normalización de tamaño en `<img>` y `<svg className="rc-graphic">`.
   - Crear `studio/src/styles/experience2.css` (importado desde `main.tsx`) con estilos estructurados para:
     - Transiciones de ruta/pestaña (`studio-view-stage`) y `prefers-reduced-motion`.
     - Microinteracciones discretas en tarjetas, botones y filas.
     - Mis eventos 2.0 (tarjetas compactas, filtros avanzados, paginación).
     - Creación guiada en 8 etapas y selector inicial Carbon/Coral equilibrado (eliminando el bloque neón de `.creation-choice-ai`).
     - Ranking de ventas 2.0 (miniaturas compactas `44×44`, barra proporcional, KPIs interactivos).
   - Actualizar `studio/src/App.tsx`: navegación lateral con iconos diferenciados, precarga selectiva (`prefetch` de módulos lazy en `onMouseEnter`/`onFocus`), indicador discreto de actualización sin parpadeo y transición suave entre rutas.

2. **Mis eventos 2.0 y Administración global de eventos (`A`)**:
   - Actualizar `studio/src/pages/Events.tsx` y `studio/src/components.tsx`: filtros por estado, mes/fecha, categoría/género, ciudad y recinto; ordenamiento (fecha, ingresos, nombre, ocupación); vistas cuadrícula y tabla; paginación real; portadas consistentes; contadores coherentes; estados de carga/error/vacío.
   - Actualizar `studio/src/pages/AdminOverview.tsx`: añadir sección `'events'` (**Eventos globales**) en la barra lateral de Administrador Plus con `AdminTable`, filtro por organización (`AFORO Demo Académico`, `AFORO · Catálogo académico nacional`, etc.), filtro por estado, búsqueda, paginación real y ficha de detalle del evento.

3. **Creación guiada en 8 etapas (`B`)**:
   - Actualizar `studio/src/pages/Builder.tsx`:
     - Selector inicial equilibrado (AFORO Intelligence con estado de disponibilidad real en vivo + Creación manual).
     - 8 etapas: (1) Información general, (2) Fecha, horario y ubicación, (3) Identidad visual y contenido, (4) Recinto y distribución, (5) Sectores, entradas, precios y capacidad, (6) Configuración comercial, (7) Vista previa, (8) Revisión y publicación.
     - Progreso real (barra y porcentaje de etapas válidas), autoguardado y recuperación de borrador con banner informativo, validación contextual y resumen de errores en Etapa 8.

4. **Ventas y estadísticas 2.0 (`E`)**:
   - Actualizar `studio/src/pages/SalesAnalytics.tsx`:
     - Ranking de eventos con miniatura compacta `44×44` (compatible con `<img>` y `<svg>`), posición, nombre, entradas vendidas, ingresos y barra proporcional de rendimiento.
     - KPIs interactivos con panel de desglose real (órdenes pagadas, reservadas, ticket promedio, ocupación real).
     - Refinamiento de gráficas, sectores, métodos de pago y estados vacíos.

5. **Validación y despliegue (`F` y `G`)**:
   - Añadir pruebas unitarias en `studio/tests/` cubriendo paginación/filtros de eventos, cálculo de etapas de creación, borrador/recuperación y métricas de ranking de ventas.
   - Ejecutar Playwright en 6 resoluciones (`360, 390, 768, 1024, 1440, 1920`) contra API Core real con sesiones autenticadas de Organizador y Administrador Plus; capturar antes/después e inspeccionar visualmente.
   - Publicar `studio` en Vercel (`https://studio.aforo.tech`) vía `Stage-AforoVercel.ps1` + `Publish-AforoVercel.ps1 -Clients studio -Publish` y verificar en vivo.
