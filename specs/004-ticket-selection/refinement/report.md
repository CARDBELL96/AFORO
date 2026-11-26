# F3.1 — Resultado del refinamiento visual

Fecha: 2026-11-20. Intervención incremental de F3, sin nuevo sprint funcional.

## Cambios y revisión visual

- Arena: óvalo horizontal, escenario lateral, pasarela opcional separada del público, 20 bloques de gradería y 12 subdivisiones de campo, pasillos y FOH.
- Auditorio: 15 bloques curvos con filas de butacas referenciales y pasillos; escenario sin invadir la platea y perímetro que contiene los bloques.
- Explanada: 18 subdivisiones, barreras, circulación lateral, escenario y FOH en el pasillo, sin superponer público.
- Las subdivisiones seleccionan los tres sectores comerciales existentes. No se añaden categorías, precios, inventario ni selección de asientos.
- Colores compartidos entre plano, opciones y taquilla: coral Preferente, lima General y crema Panorámica. Indicadores crema con contorno sobre el boleto; seleccionado con borde/check, últimas entradas con trazo discontinuo/texto y agotado con trama/texto/bloqueo.
- SVG completo al 100 %, controles discretos y desplazamiento interno al ampliar. Se conserva un solo encabezado «Mapa del recinto».
- Taquilla crema compacta: nombre, disponibilidad, precio y cantidad alineados; nombre del asistente desplegable, resumen, total y acciones accesibles. Muescas redibujadas sin generar los 12 px de desbordamiento horizontal detectados durante la validación.
- Se inspeccionaron las capturas de las tres plantillas en escritorio y móvil y las de taquilla. Se conservaron fotografía referencial, créditos y avisos de simulación sin venta oficial.

## Evidencia y resultados medidos

- `npm run check`: código de salida 0; TypeScript correcto, **51 pruebas ejecutadas, 51 aprobadas, 0 fallidas, 0 omitidas**, compilación Vite correcta. Salida completa: [check.txt](check.txt).
- [layout-validation.json](layout-validation.json): 20 eventos × cuatro anchos (1440, 768, 390 y 360 px) = 80 comprobaciones; sin overflow de documento, mapa al 100 % ni panel. Total y CTA visibles al abrir el panel móvil; un solo panel, cierre con Escape y sectores agotados bloqueados. Sin errores JavaScript capturados.
- Sticky medido en escritorio: navegación hasta y=100 px; taquilla desde y=116 px.
- [browser.json](browser.json): 20 rutas con selección por mapa/opciones, teclado Espacio, zoom 125 % y restablecimiento; cantidad móvil conservada al cerrar/reabrir y carrito con dos entradas por S/ 360.
- [final-layout.json](final-layout.json): otras 12 comprobaciones, tras los últimos ajustes cromáticos, de las tres plantillas en los cuatro anchos; mapa y taquilla sin desbordamiento y acciones visibles.
- [comparison.html](comparison.html): antes/después de arena, auditorio, explanada, taquilla de escritorio y móvil; vistas actuales de los tres mapas móviles y composición conjunta. Los PNG anteriores de F3 se conservan en la carpeta superior.

## Balance de archivos

Modificados en este refinamiento:

- `frontend/src/components/VenueStageMap.tsx`: renderizado detallado, controles, estados y leyenda.
- `frontend/src/lib/venue.ts`: geometría por bloques y paleta compartida.
- `frontend/src/components/TicketPicker.tsx`: indicadores de sector y disponibilidad, sin cambiar lógica de selección, carrito o emisión DEMO.
- `frontend/src/styles/tickets.css`: ajuste de mapa, boleto y panel responsive, limitado a la ficha.
- `specs/004-ticket-selection/tasks.md`: registro T006 del refinamiento.

Conservados: 57 de los 61 archivos fuente inventariados al comenzar, incluidos los diez archivos de pruebas. F1, Home, Hero, Cartelera, Explorar, datos de los veinte eventos, fotografías y fallbacks, F2, Studio, Access, backend, documentación académica e historial previo de F3. Evidencia de huellas iniciales: `before-hashes.json`; fuentes cambiadas: `changed-sources.json`. No se proponen sustituciones ni eliminaciones. Sin dependencias nuevas, commits, merges ni push; rama `dev`.

## Límites

- El adjunto contenía el pedido escrito y no la imagen de referencia mencionada. La revisión visual se realizó contra los criterios escritos; no se afirma una comparación con una imagen ausente.
- Son plantillas ilustrativas, no planos certificados ni vistas reales garantizadas del recinto. Las butacas no son inventario.
- La compilación mantiene la advertencia preexistente de `/fonts/jetbrains-mono-medium.woff`; no impide compilar y queda fuera de esta intervención limitada a la ficha.

Artefactos creados en `specs/004-ticket-selection/refinement/`:
- `arena-mobile.png`
- `arena.png`
- `auditorium-mobile.png`
- `auditorium.png`
- `before-hashes.json`
- `browser.json`
- `capture-ticket.cjs`
- `changed-sources.json`
- `check.txt`
- `comparison.html`
- `desktop-composition.png`
- `desktop-ticket.png`
- `final-layout.json`
- `inspect.cjs`
- `layout-validate.cjs`
- `layout-validation.json`
- `mobile-cart.png`
- `mobile-composition.png`
- `mobile-ticket-actions.png`
- `mobile-ticket.png`
- `open-air-mobile.png`
- `open-air.png`
- `refresh-captures.cjs`
- `report.md`
- `validate.cjs`
