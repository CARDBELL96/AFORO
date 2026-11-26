# Plan F2 — Catálogo DEMO y refinamiento visual

**Rama**: dev · **Fecha**: 2026-11-20 · **Revisión**: observaciones de dirección incorporadas. **Estado actual**: implementación autorizada el 2026-11-20; revisión con observaciones conservada como antecedente.
Entrada: [spec.md](spec.md) y [catalog-matrix.md](catalog-matrix.md). No implementar ni hacer commit, merge o push en este punto de control.

## Contexto técnico

SPA React 19, TypeScript 5.7 y Vite 6 con datos locales y persistencia local existente. Conservar AforoEvent, los siete géneros y el Hero dinámico F1. Sin dependencias nuevas, endpoints ni cambios en Studio, Access o backend. El catálogo ya tiene veinte registros; sustituirlos por las propuestas aprobadas, sin aumentar a cuarenta.

## Compuerta de Constitución

| Principio | Evaluación previa y posterior al diseño |
|---|---|
| I. Arquitectura | Conforme: presentación y datos Web, sin cambios de arquitectura. |
| II. Integridad | Conforme: no prometer inventario ni reservas reales. |
| III. Identidad editorial | Conforme: conservar tipografía, jerarquía y composición; validar cuatro anchos. |
| IV. Transparencia | Conforme: DEMO visible en cada contexto de decisión y recursos con procedencia. |
| V. SDD | Conforme: reutilizar 001/F1; aprobación antes de implementar; conservar evidencia histórica. |

Sin excepciones ni nuevo ADR. La aprobación de ejecución permanece pendiente.

## Investigación y diseño

Decisiones en [research.md](research.md), modelo en [data-model.md](data-model.md), interfaz en [contracts/catalog-ui.md](contracts/catalog-ui.md), recursos en [resource-policy.md](resource-policy.md) y validación en [quickstart.md](quickstart.md).

The 1975, Coldplay y RÜFÜS DU SOL serán destacados. Las fechas de la matriz hacen que The 1975 sea el próximo cronológico: no se necesita prioridad nueva ni reescribir el algoritmo F1. La paleta será local al Hero y se calibrará con la portada elegida.

## Archivos previstos después de aprobación

| Área | Archivos y motivo |
|---|---|
| Datos | frontend/src/data/events.ts: veinte propuestas; frontend/src/data/editorial.ts: categorías y pases iniciales coherentes. |
| Hero | frontend/src/lib/hero.ts: paleta; frontend/src/lib/hero.test.ts: conservar garantías con el nuevo catálogo. |
| Componentes | frontend/src/components/EventCard.tsx, FilterPanel.tsx, PulseCatalogSection.tsx, PeruDiscoverySection.tsx y CategoriesMosaicSection.tsx: etiquetas y geometría según corresponda. |
| Vistas | frontend/src/pages/Home.tsx, Events.tsx y EventDetail.tsx: transparencia DEMO y coherencia de navegación. |
| Estilos | frontend/src/styles/base.css, cards.css, editorial.css, explore.css y home.css: cambios localizados. |
| Recursos | frontend/public/img/events/: primarios, respaldos y manifiesto; conservar activos históricos. |
| Calidad | frontend/src/data/events.test.ts y pruebas pertinentes existentes; nuevas evidencias del sprint. |

Photo.tsx conserva sus fallbacks. No modificar el reloj global ni los contratos de persistencia por comodidad.

## Secuencia

1. Recibir autorización final explícita de implementación; la matriz ya fue aprobada con observaciones y se conserva sin sustituciones.
2. Capturar estado previo e inventariar referencias de IDs/slugs en semillas, favoritos, carrito y pases.
3. Ajustar veinte registros y referencias; comprobar rutas y filtros.
4. Integrar fotografía autorizada o arte DEMO original, optimizado y con respaldo.
5. Calibrar paleta TOP y geometría editorial.
6. Ejecutar npm run check, revisión responsive y convergencia; reportar resultados reales.

## Riesgos y límites

Una propuesta artística nueva recibe identidad nueva; no reciclar IDs para que un pase anterior parezca de otro artista. Tratar referencias antiguas con estado seguro y aviso; no vaciar almacenamiento indiscriminadamente. El mapa concreto se registra antes de editar datos.

El reloj actual es 20/10/2026; las fechas propuestas también son futuras al 20/11/2026. Las pruebas fijarán esta última referencia sin cambiar el reloj global. The 1975 puede dejar de ser TOP al vencer su fecha: se conserva el comportamiento F1.

No hay permisos de fotografías nuevas verificados. Si no se obtienen, el plan usa arte DEMO original. Los Vaguens requiere verificar referencias antes de atribuir fotos. No se producirán recursos antes de aprobar el plan.

F1 permanece como trabajo local conservado, sin commit. Las evidencias 001/F1 no se reescriben para ocultar regresiones; generar evidencia nueva para los cambios F2. Las tareas están en [tasks.md](tasks.md).

## Criterios incorporados de dirección — 2026-11-20

1. Comparar identidades contra las veinte filas exactas de la matriz aprobada; no sustituir artistas/propuestas.
2. Preservar selección, vigencia, desempate y fallbacks F1. La prioridad editorial configurable queda como evolución futura, sin campos, controles ni lógica nuevos en F2.
3. Verificar por evento que el precio mínimo publicado iguale el mínimo de sus sectores DEMO. Si el más barato está agotado, distinguir ese precio de las opciones comprables; nunca ofrecer disponibilidad contradictoria.
4. Revisar archivos y hoja de contacto: veinte portadas diferentes, sin repetición ni composiciones genéricas idénticas.
5. Capturar cada portada en tarjeta vertical, destacado y Hero horizontal: sesenta casos. Ajustar variantes/puntos de enfoque de imagen cuando sea necesario; no cambiar la selección del Hero para revisar un formato.
6. Mantener navegación, marca y tokens globales consistentes. Personalizar principalmente la experiencia individual del evento; la paleta local del Hero existente sigue acotada y no recolorea la navegación.
7. Mostrar DEMO y «evento ficticio; sin venta oficial» junto a ofertas/fechas/acciones con artistas reales; revisar que no parezcan campañas autorizadas.
8. Preservar F1, Studio, Access y documentación histórica. Mantener todas las tareas de implementación pendientes hasta autorización final.

La revisión es documental: no produce imágenes ni código. La futura validación añade comparación exacta de matriz, pruebas de precios/disponibilidad y revisión de sesenta recortes a las comprobaciones originales.

## Autorización final registrada — 2026-11-20

Dirección autoriza ejecutar las dieciocho tareas de F2 en este chat. Se mantiene la aprobación histórica con observaciones; la compuerta final queda satisfecha. No se autorizan commits, merges ni pushes.

## Decisiones de ejecución F2

Se incorpora frontend/src/styles/catalog.css al final de index.css para aplicar la geometría localizada sin reescribir base.css, editorial.css, explore.css ni los estilos F1. Las cuarenta variantes SVG originales ocupan 65 388 bytes en total, sin dependencias de rasterización ni fuentes externas. Photo.tsx permanece intacto: modo poster para tarjetas verticales y destacadas estrechas, modo photo para recursos horizontales.

Se amplía el alcance previsto únicamente para transparencia y compatibilidad: Chrome.tsx añade DEMO al ticker sin alterar navegación ni estilos; TicketPicker.tsx refuerza el aviso sin venta oficial; TicketsModal.tsx y Events.tsx muestran avisos de datos históricos sin migrarlos ni borrarlos. Las aserciones históricas de filtros/carrito no cambian, solo importan una fixture explícita del catálogo Sprint 01. Nuevas pruebas verifican el catálogo F2 activo.

## Plan de enmienda F2.1 — autorizado para ejecución directa

1. Investigar Commons por las veinte identidades y guardar metadatos de licencia específicos. Descartar recursos ambiguos o de resolución insuficiente. Para Los Vaguens, sin identidad y permiso verificables mantener SVG.
2. Descargar únicamente recursos elegibles en sesión con red autorizada. Conservar evidencia de Commons; variantes WebP locales con herramientas ya disponibles, sin añadir dependencias.
3. Extender EventImage con fotografía opcional responsiva por formato y crédito; mantener photo/poster SVG históricos como respaldo. Photo selecciona fotografía cuando exista y vuelve al SVG si falla. Preservar rutas y todos los datos no visuales.
4. Refinar composición del Hero por disponibilidad de fotografía y foco configurable por imagen, sin editar selectFeaturedEvent. CSS acotado en nueva capa photographic.css; no rediseñar navegación ni tipografía global.
5. Créditos visibles por foto en ficha y acceso desde el Hero; manifiesto público con licencia/cambios y evidencia. Las adaptaciones CC BY-SA conservan licencia correspondiente; no extenderla al código de la aplicación.
6. Validar datos sin cambio, fallbacks, recortes, rutas, responsive, imágenes rotas y suite; cerrar evidencia y balance F2.1.

Compuerta constitucional: cinco principios conformes. Transparencia DEMO, procedencia, independencia de aplicaciones y preservación histórica permanecen obligatorias. Autorización explícita de dirección registrada en el pedido F2.1; sin punto de aprobación adicional.
