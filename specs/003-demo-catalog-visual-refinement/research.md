# Investigación F2

Fecha: 2026-11-20. Inspección local, sin auditoría de licencias externas.

## Catálogo
Decisión: ajustar veinte registros, no añadir veinte. El inventario contiene veinte IDs/slugs únicos, siete géneros y nueve ciudades. editorial.ts tiene categorías y pases con referencias a artistas anteriores. store.tsx usa reloj DEMO de octubre de 2026. Se descarta cambiar el reloj para ocultar problemas de vigencia.

## Hero
Decisión: reutilizar selección determinista de F1 por vigencia y fecha; The 1975 precede a los otros dos destacados en la matriz. Se descartan hardcode por artista y nuevo campo de prioridad. Modificar solo paleta y pruebas dependientes del catálogo tras aprobación.

## Recursos
Decisión: archivos locales con permiso comprobable o arte DEMO original diferenciado. El catálogo actual usa quince bases fotográficas remotas y doce posters locales distintos para veinte entradas; hay repeticiones. Photo.tsx ya admite respaldo y glifo final. Se descartan descargas promocionales arbitrarias y URLs remotas como solución definitiva. Ninguna licencia nueva está validada en esta fase.

## Interfaz y trazabilidad
Decisión: geometría por función, manteniendo tipografía y composición editorial. Ya existen píldoras y acciones editoriales cuadradas. No se justifica un rediseño global. Preservar pruebas y evidencia histórica; verificar nuevos cambios con nuevas capturas. Identidades artísticas nuevas requieren IDs nuevos y manejo explícito de referencias persistidas, sin borrar historial ni reasignar pases.

## Investigación F2.1 — fotografía (2026-11-20)

La dirección autorizó refinamiento visual directo. Se consultaron las veinte propuestas mediante Commons y búsqueda web primaria. Candidatos y fichas/metadatos se conservan en evidence/photographic-refinement/. Se seleccionan dieciocho recursos: catorce de los artistas y cuatro ambientales identificados; Los Vaguens y Pelo D’Ambrosio conservan SVG al no verificarse un recurso adecuado en esta revisión. No se afirma que no existan fotos reutilizables.

Condiciones consultadas: https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia, https://creativecommons.org/licenses/by/2.0/ y https://creativecommons.org/licenses/by-sa/4.0/. Se revisó la ficha específica y se admiten solo CC BY/BY-SA explícitas, con crédito, enlace, indicación de cambios y licencia correspondiente de las adaptaciones. No se presupone cesión de imagen personal ni patrocinio; se mantiene uso académico ficticio, sin venta oficial. Categoría no equivale a identidad: se descartó un recurso de otra agrupación en Grupo 5, logos y resultados ajenos.

Wikimedia limitó las peticiones de búsqueda y originales (HTTP 429). Se cambió al mecanismo recomendado de miniaturas oficiales de 1280/960 px, de forma secuencial; la app sirve únicamente derivados locales. No se evadieron permisos ni se extrajeron imágenes de medios/redes. Dos originales descargados inicialmente se conservaron como fuente de sus derivados. La evidencia registra original, URL efectivamente descargada, autor, licencia y hash. Los originales temporales están fuera del repositorio; los manifiestos públicos no contienen rutas temporales.

Dirección: toma cercana de Matty Healy en vivo (Carla Huysmans/reflektormag, CC BY-SA 4.0), monocromo con foto a la derecha y tarjeta integrada; CAS monocromo; Mustard ambiente de sala pequeña con tratamiento analógico moderado; resto con encuadres diferenciados. Los SVG y datos F2 se conservan.
