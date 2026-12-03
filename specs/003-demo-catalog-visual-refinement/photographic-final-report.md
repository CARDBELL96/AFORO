# Integración fotográfica definitiva — AFORO Web F2.1

Fecha: 2026-11-20. Rama: dev. Ejecución directa autorizada; no se creó nueva planificación ni rama, ni se realizó commit, merge o push.

## Resultado

Los veinte eventos aprobados tienen fotografía local distinta: catorce de artistas y seis ambientales explícitamente identificadas. Ningún SVG es portada principal en el estado normal; los cuarenta SVG F2 permanecen intactos como respaldo. Los nombres, artistas, categorías, fechas, precios, sectores y demás datos DEMO no cambian.

Se conserva el Hero de The 1975 en monocromo con grano propio de la toma, fotografía a la derecha, título legible a la izquierda y tarjeta integrada, también en móvil. La selección F1 permanece byte a byte y sigue eligiendo otro destacado cuando corresponde. No se fijó The 1975 como artista permanente.

Mejoras sobre la integración inicial de dieciocho fotos:

- Coldplay: fuente de Music of the Spheres, con recinto iluminado y color escénico.
- Mustard Service: detalle de amplificador vintage y tratamiento cálido, evitando el escenario anterior con equipos y desorden.
- Grupo 5: escena nocturna de concierto referencial en vez del escenario diurno; no se atribuye el grupo fotografiado a Grupo 5.
- Armonía 10: batería bajo luz azul, en lugar de equipo sobre fondo blanco.
- Los Vaguens: sala underground vacía, sin intérpretes que puedan atribuirse erróneamente.
- Pelo D’Ambrosio: detalle de guitarra y mano en concierto, excluyendo el rostro ajeno. Se rechazó el primer recorte por dejar demasiado fondo y se corrigió con fuente de mayor resolución.
- Bad Bunny y Feid: tratamiento de luminosidad y saturación moderado. Se conservan las fotos verificadas y reconocibles: no se finge una toma nocturna donde no existe.

No se repite fotografía entre artistas. El festival mantiene su foto cultural ambiental, sin inventar participantes. Todos los avisos DEMO y sin venta oficial siguen visibles.

## Fuentes, atribución y límites

[Inventario breve de las veinte fotos, autores, fuentes y licencias](photographic-final-inventory.md). [Manifiesto definitivo](../../frontend/public/img/events/photography/final-manifest.json) y [créditos públicos](../../frontend/public/img/events/photography/final-credits.html).

Pinterest se consultó para referencia, sin descargar pines ni inventar derechos; no fue posible rastrear un pin específico reutilizable con las páginas accesibles. Los recursos finales proceden de fichas específicas de Commons con licencia BY/BY-SA. Se conservan autoría, fuente original, URL descargada, licencia, restricciones y cambios. Se mantienen las licencias correspondientes en las adaptaciones, sin extenderlas al código.

No hay cesión de imagen personal ni patrocinio documentados; no se presumen. La interfaz muestra uso académico ficticio y ausencia de venta oficial. Las seis fotos ambientales no son retratos ni confirmaciones de los artistas propuestos. El intento de usar otra foto de Bad Bunny en vivo se descartó por no mejorar su reconocimiento/calidad en tarjeta, aunque su licencia permitía reutilización.

## Optimización

Veinte fotos, 81 variantes activas WebP y 7,005,294 bytes en el conjunto completo de variantes (no es el peso de una visita).

Recortes 4:5, 16:10 y 16:9; srcSet/sizes; fotografías del catálogo lazy y Hero prioritario. Respaldo fotografía → SVG F2 → glifo, con texto alternativo coherente y sin srcSet residual al fallar. Sin nuevas dependencias.

Las variantes sustituidas usan nombres nuevos. Las setenta y tres variantes iniciales, sus manifiestos/créditos y la evidencia previa se mantienen; las fuentes que continúan se reutilizan sin cambios de archivo. Los archivos originales de descarga están fuera del repositorio.

## Validación ejecutada

- `npm run check`: salida 0. **49 pruebas, 49 pasando, 0 fallidas, 0 omitidas**. Tipos y compilación aprobados. [Registro](evidence/photographic-final/npm-check.txt).
- Los tests de fotografía se actualizan para exigir veinte recursos en vez de dieciocho y seis ambientales en vez de cuatro, sin debilitar verificaciones de licencia, formato, hash o datos. Una nueva prueba exige unicidad de fuentes y conservación exacta de las setenta y tres variantes previas.
- Home, Cartelera y Explorar en 360, 768, 1024 y 1440 px: doce combinaciones sin desbordamiento del documento ni imágenes rotas.
- Veinte fichas a 1440 y veinte a 360 px: cuarenta recorridos correctos, con créditos y avisos ambientales cuando corresponden.
- Sesenta recortes revisados. La mano/guitarra ambiental no muestra rostro; la sala underground no muestra intérpretes. Se revisó la calidad visual además de comprobar existencia del archivo.
- Créditos públicos con veinte entradas y enlace desde el pie.
- Fallo de foto: SVG original con alt de arte y sin srcSet; fallo de foto y SVG: glifo; error del repositorio: Hero institucional.
- Prueba aislada con otro destacado: el Hero selecciona Coldplay sin modificar su algoritmo.
- Cero errores JavaScript y cero respuestas fallidas de fotografía en el recorrido normal final.
- Galería comparativa probada, incluidas las imágenes y el cambio escritorio/móvil.

Evidencia: [browser-results.json](evidence/photographic-final/browser-results.json), [preservation-results.json](evidence/photographic-final/preservation-results.json) y [gallery-check.json](evidence/photographic-final/gallery-check.json).

La última pasada de Chrome fue bloqueada temporalmente porque el revisor automático alcanzó su límite de uso. No se eludió el control: tras la indicación «continua», se reintentó mediante el mismo permiso y la validación se ejecutó correctamente.

## Capturas

[Comparación interactiva F2 SVG → integración definitiva](evidence/photographic-final/comparison.html). [Las veinte portadas](evidence/photographic-final/final-portadas.jpg). [Sesenta recortes](evidence/photographic-final/crops-60.png).

Las capturas antes son el baseline F2 SVG conservado. La fotografía del Hero de la integración anterior se mantiene; las mejoras adicionales de esta pasada se concentran en el catálogo. Hay capturas finales de Home, Cartelera, Explorar y ficha a los tamaños verificados; las evidencias anteriores no se sobrescriben.

## Balance de archivos

Modificados desde el inicio de esta pasada:

- `frontend/src/data/photography.test.ts`
- `frontend/src/data/photography.ts`
- `frontend/src/components/Footer.tsx`

Recursos nuevos activos respecto a la integración inicial:

- `frontend/public/img/events/photography/bad-bunny-urban-night-nocturne-wide-640.webp`
- `frontend/public/img/events/photography/bad-bunny-urban-night-nocturne-wide-1280.webp`
- `frontend/public/img/events/photography/bad-bunny-urban-night-nocturne-portrait-480.webp`
- `frontend/public/img/events/photography/bad-bunny-urban-night-nocturne-portrait-800.webp`
- `frontend/public/img/events/photography/feid-ferxxo-session-nocturne-wide-640.webp`
- `frontend/public/img/events/photography/feid-ferxxo-session-nocturne-wide-1280.webp`
- `frontend/public/img/events/photography/feid-ferxxo-session-nocturne-portrait-480.webp`
- `frontend/public/img/events/photography/feid-ferxxo-session-nocturne-portrait-800.webp`
- `frontend/public/img/events/photography/mustard-service-analog-wide-640.webp`
- `frontend/public/img/events/photography/mustard-service-analog-wide-1280.webp`
- `frontend/public/img/events/photography/mustard-service-analog-portrait-480.webp`
- `frontend/public/img/events/photography/mustard-service-analog-portrait-800.webp`
- `frontend/public/img/events/photography/coldplay-colors-experience-spheres-wide-640.webp`
- `frontend/public/img/events/photography/coldplay-colors-experience-spheres-wide-1280.webp`
- `frontend/public/img/events/photography/coldplay-colors-experience-spheres-portrait-480.webp`
- `frontend/public/img/events/photography/coldplay-colors-experience-spheres-portrait-800.webp`
- `frontend/public/img/events/photography/grupo-5-fiesta-nortena-night-stage-wide-640.webp`
- `frontend/public/img/events/photography/grupo-5-fiesta-nortena-night-stage-wide-1280.webp`
- `frontend/public/img/events/photography/grupo-5-fiesta-nortena-night-stage-portrait-480.webp`
- `frontend/public/img/events/photography/grupo-5-fiesta-nortena-night-stage-portrait-800.webp`
- `frontend/public/img/events/photography/armonia-10-noche-de-cumbia-blue-stage-wide-640.webp`
- `frontend/public/img/events/photography/armonia-10-noche-de-cumbia-blue-stage-wide-1280.webp`
- `frontend/public/img/events/photography/armonia-10-noche-de-cumbia-blue-stage-portrait-480.webp`
- `frontend/public/img/events/photography/armonia-10-noche-de-cumbia-blue-stage-portrait-800.webp`
- `frontend/public/img/events/photography/los-vaguens-underground-wide-640.webp`
- `frontend/public/img/events/photography/los-vaguens-underground-wide-1280.webp`
- `frontend/public/img/events/photography/los-vaguens-underground-portrait-480.webp`
- `frontend/public/img/events/photography/los-vaguens-underground-portrait-800.webp`
- `frontend/public/img/events/photography/pelo-dambrosio-sonidos-andinos-acoustic-study-wide-640.webp`
- `frontend/public/img/events/photography/pelo-dambrosio-sonidos-andinos-acoustic-study-wide-1280.webp`
- `frontend/public/img/events/photography/pelo-dambrosio-sonidos-andinos-acoustic-study-portrait-480.webp`
- `frontend/public/img/events/photography/pelo-dambrosio-sonidos-andinos-acoustic-study-portrait-800.webp`

Creados además: frontend/public/img/events/photography/final-manifest.json y final-credits.html, photographic-final-inventory.md, este informe y evidencia/script de reproducción en specs/003-demo-catalog-visual-refinement/evidence/photographic-final/. Se actualiza únicamente el registro de ejecución T027 en tasks.md; no se crean documentos nuevos de planificación.

Conservados: los veinte eventos y datos, selección F1 y sus pruebas, cuarenta SVG, setenta y tres variantes anteriores, fuentes/tipografías, navegación global, estilos globales y Hero, filtros/carrito/persistencia/reloj, Studio, Access, backend, C4, historia documental y todo el trabajo local previo. Sin eliminación de archivos existentes ni sustitución histórica.

## Límites pendientes

La verificación responsive se realiza en Chrome con tamaños emulados, no en dispositivos físicos ni todos los motores. Se mantiene el aviso previo de la fuente local JetBrains ausente, con fallback y compilación correcta. Para seis propuestas se usa ambiente/detalle musical por no disponer de una fotografía artística adecuada y verificable; no se atribuye identidad ajena ni permiso inexistente.
