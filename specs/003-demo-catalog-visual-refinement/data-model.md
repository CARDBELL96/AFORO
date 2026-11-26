# Modelo de datos F2

Se conserva AforoEvent sin nueva entidad backend ni prioridad editorial.

Campos existentes: id, slug, code, title, kicker, artist, genre, tags, city, district, venue, address, coordinates, startsAt, endsAt opcional, doors, ageRule, description, lineup, tiers, editorialTag, acoustic, sale, saleLabel, image, accent y featured opcional.

## Invariantes

- Exactamente veinte registros, veinte IDs y veinte slugs únicos, correspondientes a catalog-matrix.md.
- Fechas ISO con zona horaria peruana; endsAt, si existe, posterior a startsAt. Veinte eventos vigentes para 2026-11-20.
- Precios no negativos; sectores con identificadores únicos por evento y disponibilidad ficticia coherente.
- Conservar siete GenreId; subgéneros y clasificación editorial en tags y textos.
- featured=true en The 1975, Coldplay y RÜFÜS DU SOL; TOP cronológicamente primero.
- Nueva identidad artística implica ID/slug nuevos. No atribuir estados anteriores a otro artista.
- Primario, respaldo y texto alternativo de image coherentes; no describir arte como fotografía auténtica.

## DEMO y relaciones

No añadir un estado de publicación artificial: todo el catálogo es DEMO. Cada registro lo expresa en descripción y disponibilidad; tarjetas, Hero, ficha y entradas muestran etiqueta DEMO junto al contenido de decisión. Un aviso global aislado es insuficiente.

Evento enlaza con género, ciudad y sectores; editorial.ts y los estados locales referencian IDs/slugs. Inventariar y registrar mapa de sustitución antes de modificar. Referencias antiguas sin equivalencia deben mostrarse de forma segura sin convertirlas en entradas de otra propuesta ni vaciar todo el almacenamiento.

La selección temporal y los fallbacks del Hero siguen F1. La matriz propone fechas, precios y recintos ficticios; no acredita conciertos ni inventario real.

## Mapa de compatibilidad F2

Las veinte propuestas antiguas no son equivalencias de las veinte nuevas: se retiran del catálogo activo, sin alias hacia otros artistas. Los nuevos IDs usan el prefijo demo-f2- y slugs artísticos nuevos. El carrito existente ya conserva líneas huérfanas y permite quitarlas mediante aviso; los favoritos antiguos no coinciden con las identidades nuevas. Los pases persistidos mantienen su instantánea de título/artista, nunca se reasignan. Las semillas nuevas reciben IDs de pase F2 distintos. No cambian claves de almacenamiento ni reloj global. Las pruebas históricas de filtros/carrito mantienen sus aserciones y datos originales en frontend/src/lib/fixtures/sprint01-events.ts; las nuevas pruebas ejercitan el catálogo F2 real.

## Extensión visual opcional F2.1

EventImage conserva photo/poster/alt/position originales y añade photography opcional (EventPhotography). Contiene src/srcSet horizontales, portrait/portraitSrcSet verticales, hero/heroSrcSet opcionales, alt honesto, kind artist/environment, position y crédito (author/source/license/licenseUrl/changes/details). No añade prioridad editorial ni altera los datos del evento.

Photo elige fotografía según formato, elimina srcSet al fallar y muestra SVG del mismo formato; si también falla, glifo. El texto alternativo cambia al del arte cuando se usa SVG. Sin fotografía, mantiene la cadena SVG F2 anterior. PhotoContext identifica ambientales y PhotoCredit ofrece crédito visible. photography.ts enlaza recursos por slug sin mutar la matriz aprobada; el import de tipo evita ciclos de ejecución.
