# Especificación F2 — Catálogo DEMO y refinamiento visual

**Rama de trabajo**: `dev` · **Creación**: 2026-11-20 · **Revisión**: 2026-11-20, observaciones de dirección incorporadas. **Estado**: matriz aprobada con observaciones; autorización final de implementación pendiente.

**Entrada**: Sprint F2 proporcionado por la dirección. Reutiliza el Hero dinámico de [F1](../002-editorial-dynamic-hero/spec.md) y conserva la evidencia histórica de [001](../001-frontend-proportions-and-ticket-page/spec.md).

## Escenarios de usuario y pruebas

### US1 — Explorar exactamente veinte propuestas DEMO (P1)

Como visitante puedo descubrir veinte propuestas distintas sin confundirlas con conciertos confirmados.

**Prueba independiente**: abrir Explorar sin filtros y recorrer las veinte fichas.

1. Dado el catálogo aprobado, la exploración inicial contiene exactamente veinte registros, sin identificadores o slugs repetidos.
2. Cada registro muestra información coherente del mismo artista o propuesta, con fecha, ciudad, recinto, imagen, descripción, precios y disponibilidad de demostración.
3. Al filtrar y abrir cada resultado se llega a su ficha; limpiar filtros recupera los veinte registros.
4. Los avisos DEMO se ven antes de interpretar una fecha, precio o localidad como oferta real.

### US2 — Reconocer a The 1975 como TOP de demostración (P1)

Como visitante identifico The 1975 en el Hero y accedo a su ficha y sus entradas simuladas.

**Prueba independiente**: cargar Inicio con el catálogo aprobado, independientemente del orden de registros.

1. The 1975 es el TOP principal vigente para la referencia temporal DEMO acordada; Coldplay y RÜFÜS DU SOL conservan su clasificación de destacados adicionales.
2. Foto o arte, paleta, texto y enlaces corresponden a esa propuesta; la presentación indica que no es un anuncio de concierto confirmado.
3. El mecanismo de selección y los fallbacks de F1 siguen funcionando.

### US3 — Distinguir propuestas por sus imágenes (P1)

Como visitante puedo reconocer las propuestas sin ver el mismo fondo genérico repetido.

**Prueba independiente**: revisar una hoja de contacto de los veinte recursos primarios y sus respaldos.

1. Las veinte imágenes primarias son distintas, guardan relación con su propuesta y no dependen de un servidor remoto inestable.
2. Una fotografía atribuida a un artista tiene procedencia y permiso de uso documentados; de no tenerlos se utiliza arte DEMO original y diferenciado.
3. Un fallo de carga conserva el respaldo y no produce tarjetas sin identificación.

### US4 — Navegar una interfaz editorial coherente (P2)

Como visitante reconozco acciones, filtros y tarjetas consistentes entre Inicio, Cartelera y Explorar.

**Prueba independiente**: revisar las vistas y sus estados a 360, 768, 1024 y 1440 px.

1. Botones y filtros son píldoras; tarjetas usan radios moderados; etiquetas técnicas, radios pequeños; paneles, bordes discretos.
2. Títulos, precios, imágenes y acciones siguen teniendo jerarquía legible, sin saturación de acentos.
3. Estados hover, foco, selección y disponibilidad se distinguen sin depender exclusivamente del color.
4. Compra, navegación, formatos de tarjeta y otras aplicaciones conservan sus funciones.

### Casos límite

- Recurso sin licencia verificable: usar arte DEMO, nunca descargar una foto arbitraria.
- Viejo enlace, favorito, carrito o pase local asociado a un registro sustituido: inventariar referencias y definir compatibilidad antes del cambio.
- Fecha DEMO vencida para el reloj de la aplicación: el registro no puede desaparecer de la exploración inicial exigida por el sprint.
- Sin destacados válidos o con error de carga: fallback institucional de F1.
- Nombres largos, filtros sin coincidencias, sectores agotados, imagen corrupta y movimiento reducido.

## Requisitos

- **FR-001**: mantener exactamente veinte registros activos de demostración en el catálogo del sprint, sin duplicados de identidad o ruta.
- **FR-002**: utilizar exclusivamente la lista de artistas y propuestas aprobada por la dirección; no completar artistas por suposición.
- **FR-003**: designar The 1975 como TOP principal y Coldplay/RÜFÜS DU SOL como destacados adicionales, respetando la selección de F1. The 1975 será el próximo cronológicamente entre los destacados en el escenario inicial.
- **FR-004**: cada propuesta debe completar los datos exigidos por el modelo y mantener coherencia entre artista, género, lugar, descripción, imagen y disponibilidad.
- **FR-005**: identificar los registros y las vistas de decisión como DEMO, especialmente la propuesta de The 1975; no sugerir fecha, venta, asociación o presentación confirmada.
- **FR-006**: hacer accesibles los veinte registros desde Explorar sin filtros con el reloj DEMO documentado y verificar las veinte rutas.
- **FR-007**: mantener referencias internas de géneros, ciudades, sectores, favoritos y pases de ejemplo consistentes tras los ajustes.
- **FR-008**: proporcionar veinte recursos primarios visualmente diferenciados; evitar siluetas, patrones y fondos genéricos repetidos.
- **FR-009**: registrar procedencia, autoría, permiso/licencia y atribución de recursos de terceros antes de utilizarlos; si falta evidencia, utilizar arte DEMO original.
- **FR-010**: servir recursos optimizados desde destinos estables del proyecto y conservar el respaldo de imagen existente.
- **FR-011**: calibrar la paleta local del Hero con la portada aprobada de The 1975 sin reescribir la lógica de F1.
- **FR-012**: aplicar la geometría acordada de acciones, filtros, tarjetas, etiquetas y paneles en Inicio, Cartelera y Explorar.
- **FR-013**: conservar tipografía expresiva, composición editorial y predominio de imágenes; evitar nuevos colores globales innecesarios.
- **FR-014**: verificar lectura, foco, navegación y ausencia de desbordamientos en escritorio, tablet y móvil.
- **FR-015**: preservar Studio, Access, backend, documentación C4 y la imagen original de arquitectura.
- **FR-016**: no hacer commit, merge ni push; no modificar código o recursos de F2 antes de aprobar especificación y plan.
- **FR-017**: conservar exactamente las veinte propuestas de la matriz presentada, sin sustituciones. La aprobación de la matriz no autoriza implementar.
- **FR-018**: el precio mínimo publicado debe coincidir con el sector DEMO más económico de cada evento. Si ese sector está agotado, indicar su estado sin ofrecerlo como comprable ni ocultar el precio del siguiente sector disponible; la disponibilidad y las acciones deben concordar.
- **FR-019**: validar cada portada en tarjeta vertical, destacado y Hero horizontal; conservar sujeto, título o elemento principal legible sin recortes accidentales. Usar variantes o puntos de enfoque por formato cuando sea necesario, sin duplicar composiciones entre eventos.
- **FR-020**: mantener una identidad global consistente de AFORO Web y su navegación. La personalización por género y portada se concentra principalmente en la experiencia individual del evento; la paleta local del Hero F1 no modifica navegación ni tokens globales.
- **FR-021**: conservar íntegro el comportamiento de selección F1. La prioridad editorial configurable se documenta exclusivamente como evolución futura fuera de F2; no añadir campos, controles ni algoritmos para desarrollarla en este sprint.
- **FR-022**: los eventos ficticios con artistas reales deben indicar DEMO y «evento ficticio; sin venta oficial» en los contextos de decisión, evitando apariencia de anuncio, patrocinio o venta autorizada.

### Entidades principales

- Propuesta DEMO: identidad, artista, categoría, ubicación, tiempo, disponibilidad, imagen y estado editorial.
- Recurso visual: identidad de propuesta, archivo primario/respaldo, procedencia y permiso de uso.
- Matriz de catálogo aprobada: veinte propuestas exactas; The 1975 ocupa el TOP.

## Criterios de éxito

- **SC-001**: veinte registros, veinte identificadores y veinte slugs únicos; los veinte aparecen en la exploración inicial.
- **SC-002**: veinte fichas abren sin error y sus datos corresponden al resultado seleccionado.
- **SC-003**: The 1975 es seleccionado de forma estable al reordenar el catálogo, y sus enlaces y portada son coherentes.
- **SC-004**: veinte recursos primarios sin archivos idénticos; revisión visual sin fondos repetidos perceptiblemente. Cero fotografías atribuidas a artistas sin permiso documentado.
- **SC-005**: ningún recurso gráfico requerido está roto; todos tienen respaldo y evidencia de procedencia o creación original.
- **SC-006**: cuatro anchos revisados con estados de filtros y tarjetas; cero regresiones nuevas de navegación o scroll horizontal.
- **SC-007**: suite oficial y compilación sin errores; evidencia nueva sin alterar las evidencias históricas de 001 o F1.
- **SC-008**: todos los contextos donde se presenta una oferta o fecha ficticia muestran DEMO antes de la acción del visitante.
- **SC-009**: coincidencia exacta entre las veinte propuestas y la matriz aprobada, sin sustituciones; para las veinte, precio mínimo igual al mínimo de sectores y disponibilidad coherente.
- **SC-010**: revisión de las veinte portadas en los tres formatos (sesenta casos), sin imágenes repetidas ni composiciones genéricas idénticas; sujeto/elemento principal preservado.
- **SC-011**: navegación e identidad global conservadas; personalización de evento localizada y comportamiento F1 sin cambios, sin prioridad editorial configurable implementada.

## Supuestos, dependencias y punto de control

- El catálogo actual YA contiene veinte registros con identidades únicas. F2 ajusta/sustituye esos registros; no duplica el catálogo a cuarenta.
- Hay siete géneros y nueve ciudades. Son inventario existente, no una obligación de conservar una distribución exacta si la lista aprobada exige otra.
- El Hero F1 está implementado localmente, sin commit. Se conserva como dependencia y no se vuelve a especificar su lógica.
- La dirección proporcionó la lista completa de veinte propuestas durante la planificación. Se conserva en [catalog-matrix.md](catalog-matrix.md), sin añadir artistas no aprobados.
- No se interpreta la mención de The 1975 como permiso para descargar o publicar sus fotografías ni como anuncio comercial.
- Dirección aprobó con observaciones la matriz presentada y sus veinte propuestas. Esta revisión incorpora las ocho observaciones sin modificar la matriz; todavía se requiere autorización final explícita antes de editar código o recursos.

### Evolución futura fuera de F2

Una prioridad editorial configurable podrá especificarse en otro sprint, con reglas de vigencia, desempate y fallback previamente aprobadas. F2 no incorpora esta capacidad ni altera la selección de F1.

- Fechas y precios de la matriz son propuestas ficticias, posteriores al20/11/2026. Los recintos se nombran explícitamente como espacios DEMO, sin insinuar contratos con salas reales.

## Autorización de ejecución — 2026-11-20

Dirección autorizó explícitamente implementar las dieciocho tareas tras esta revisión. Se conserva el registro anterior de aprobación con observaciones. Continúan prohibidos commits, merges y pushes automáticos.

## Enmienda F2.1 — Refinamiento fotográfico autorizado (2026-11-20)

Dirección solicita implementar directamente, sin aprobaciones intermedias. Se conserva la especificación y evidencia F2 anterior como antecedente. No constituye un sprint funcional nuevo.

- F21-001: investigar las veinte propuestas; usar foto identificada del artista con licencia verificable, foto ambiental claramente identificada o SVG F2 si falta recurso adecuado. No descargar imágenes de fuentes sin permiso.
- F21-002: conservar fuente, autor, licencia, condiciones, atribución y cambios en manifiesto local; mostrar créditos accesibles desde la interfaz. No afirmar patrocinio ni autorizaciones de imagen personal.
- F21-003: servir fotos optimizadas localmente con variantes responsivas, carga diferida fuera del Hero y SVG F2 como fallback, sin borrar arte anterior.
- F21-004: revisar vertical 4:5, destacado 16:10 y Hero 16:9; identidad fotográfica distinta y encuadres intencionales.
- F21-005: priorizar Hero cinematográfico de The 1975 con imagen protagonista, degradado legible y tarjeta integrada, también en móvil. Conservar selección dinámica F1 sin artista permanente.
- F21-006: mantener veinte artistas, datos DEMO/categorías, identidad y navegación globales, avisos sin venta oficial, Studio/Access/backend e historia. Sin dependencias nuevas, commits, merges ni pushes.
- F21-007: npm run check correcto y capturas antes/después de Hero/Explorar; inventario de incorporadas y propuestas que conservan SVG con motivo.
