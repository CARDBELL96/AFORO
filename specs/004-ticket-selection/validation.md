# Entrega F3 — Selección de entradas

Implementación directa autorizada. Rama dev; sin commit, merge ni push.

## Cambios

Configuración tipada de arena, auditorio y explanada para veinte eventos. Escenario, pasarela configurable, graderías/campo/platea, filas de butacas decorativas, accesos, pasillos y FOH. Sectores ligados a IDs/precios/disponibilidad existentes, sin inventario de butacas individuales. Preferente cerca del escenario, General en posición intermedia y Panorámica al fondo, sin alterar precios. SVG y botones permiten clic, toque, Enter/Espacio, estados activos y agotados; zoom desplazable y restablecimiento.

Taquilla compacta: menos repeticiones, nombre del asistente desplegable, cantidades y resumen existentes. Sticky limitado al espacio bajo navegación con scroll interno. Barra móvil muestra cantidad y total. El panel es la misma instancia de TicketPicker: cantidades no se reinician al abrir/cerrar. Escape, foco y teclado mediante useDialog existente. Agregar al carrito cierra el panel para evitar dos diálogos simultáneos.

Vista ilustrativa de archivo para cercanía, intermedia y panorámica, con créditos de fotografías F2.1 ya verificadas. No representa el recinto real ni garantiza visibilidad. Descripciones y programación conservan identidad musical del catálogo ficticio, sin biografías o especificaciones técnicas inventadas. Se elimina la afirmación previa de equipo/SPL del mapa y se simplifican títulos y explicaciones al usuario.

## Verificación

npm run check: salida 0, 51 pruebas correctas, 0 fallidas; TypeScript y build aprobados. Dos pruebas nuevas de configuración/geometría; suite previa preservada.

Browser: veinte rutas escritorio, tres plantillas capturadas, selección bidireccional, teclado, zoom/restablecer, cantidad conservada al cerrar/reabrir panel y carrito con total S/360 para dos entradas de S/180. Veinte rutas móviles a 390px sin desbordamiento; sectores agotados no cambian selección al intentar clic; Escape cierra panel. Resultados en browser.json y mobile-validation.json. Capturas definitivas de taquilla tras compactar en mobile-ticket.png, mobile-ticket-actions.png y desktop-ticket.png.

## Archivos

Modificados: frontend/src/components/VenueStageMap.tsx, TicketPicker.tsx; frontend/src/pages/EventDetail.tsx; frontend/src/styles/index.css.
Creados: frontend/src/lib/venue.ts, venue.test.ts; frontend/src/styles/tickets.css; especificación/plan/tareas y evidencia en specs/004-ticket-selection/.
Conservados: catálogo y contratos de negocio, límites/cart/persistencia, fotografías/manifest/licencias y SVG F2, Home/Hero/Cartelera/Explorar, Studio, Access, backend y documentación histórica. Sin archivos eliminados. No hay reserva real, garantía de aforo ni selección individual de butacas.

## Evidencias y límites

[Arena](arena.png), [Auditorio](auditorium.png), [Explanada](open-air.png), [Taquilla móvil](mobile-ticket.png), [Acciones móviles](mobile-ticket-actions.png), [Taquilla escritorio](desktop-ticket.png).

Los recintos son diseños referenciales originales, no planos reales. Las butacas son ilustrativas y las fotos de perspectiva son archivo contextual. Verificación en Chrome con tamaños emulados; no se afirma prueba en dispositivos físicos. Persiste el aviso anterior de fuente JetBrains local ausente; el fallback y compilación funcionan.
