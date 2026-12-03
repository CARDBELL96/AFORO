# Entrega y validación F2.1 — Mejora fotográfica

**Fecha**: 2026-11-20 · **Rama real**: dev · **Estado**: completado, sin commit/merge/push.

## Resultado visual

Se integra fotografía de archivo en dieciocho propuestas: catorce fotos de los artistas y cuatro ambientales explícitamente identificadas. Los Vaguens y Pelo D’Ambrosio mantienen SVG por falta de una fotografía adecuada con identidad/licencia verificables en esta investigación. Las veinte propuestas y todos sus datos DEMO siguen exactamente iguales. No hay sustituciones de artistas ni categorías.

El Hero muestra una toma cercana de Matty Healy en vivo, de Carla Huysmans/reflektormag, bajo CC BY-SA 4.0. Se aplica monocromo y contraste documentados, se reserva el lado derecho para la imagen y se integra la tarjeta de entradas sin tapar el rostro. En móvil, el encuadre presenta la foto sobre la copia y preserva acciones legibles. El degradado superior mantiene lectura de la navegación sin modificar su estilo global. El tratamiento se aplica por presencia de fotografía; el artista no está fijado en la selección.

Las tarjetas verticales y los destacados utilizan variantes propias; se corrigieron durante QA los recortes horizontales de Daniela Darcourt, Bad Bunny y Damaris para preservar los rostros. Una toma sobreexpuesta inicialmente candidata para el festival fue reemplazada por una fotografía cultural ayacuchana de archivo, claramente ambiental. No se atribuye esa comparsa al festival ficticio.

## Inventario y derechos

Inventario completo de fuente original, autor, licencia, atribución y cambios: [photographic-inventory.md](photographic-inventory.md). Registro público: [manifest.json](../../frontend/public/img/events/photography/manifest.json) y [créditos](../../frontend/public/img/events/photography/credits.html).

Se verifican fichas específicas de Wikimedia Commons, no solo categorías. Se excluyen resultados de identidad ajena, logos y fotos sin evidencia adecuada. Las fotos BY-SA y sus derivados conservan su licencia; el código no cambia de licencia. No se presume permiso de patrocinio ni cesión de imagen personal. El uso permanece contextual académico, con DEMO y sin venta oficial. Los cuatro ambientales se rotulan como tales y no se presentan como fotos del artista.

Los originales temporales no se incorporan al repositorio. Las restricciones HTTP 429 se atendieron usando miniaturas oficiales recomendadas, alojando después únicamente los derivados locales; no hay hotlinks fotográficos en la interfaz.

## Optimización y carga

18 fotografías, 73 variantes WebP locales, 7,182,818 bytes en total para todas las variantes (no es el peso de una visita).

Dos anchos por formato, sin ampliar la resolución disponible, srcSet/sizes y recortes registrados en manifiesto. The 1975 cuenta además con variante Hero de 1280 px y selección responsiva con la versión de 800 px. Las dieciocho fotos de Explorar tienen loading=lazy y prioridad automática; Hero loading=eager y prioridad high. Se conserva Photo sin dependencias nuevas: fotografía → SVG original → glifo. Al usar el SVG, se retira srcSet y vuelve su texto alternativo de arte.

## Verificaciones ejecutadas

- `npm run check`: código de salida 0; **48 pruebas, 48 correctas, 0 fallidas, 0 omitidas**. TypeScript y compilación Vite aprobados. [Registro](evidence/photographic-refinement/npm-check.txt).
- Las cuatro nuevas pruebas verifican igualdad exacta de datos no visuales, recursos SVG, inventario/autores/licencias, cambios, hashes/dimensiones/formato WebP, variantes locales y decisiones ambientales/SVG. No se alteran pruebas anteriores.
- Home, Cartelera y Explorar revisados a 360, 768, 1024 y 1440 px a zoom 100 %. Doce combinaciones sin scroll horizontal del documento ni imágenes rotas.
- Veinte fichas a 1440 y veinte a 360 px: cuarenta recorridos correctos, sin imágenes rotas, sin scroll horizontal y con créditos de foto cuando corresponden.
- Sesenta recortes revisados: 4:5, 16:10 y 16:9 para las veinte propuestas. Imágenes primarias distintas, variantes adecuadas y texto ambiental visible.
- Licencias accesibles en Hero, fichas y pie global; página de créditos con dieciocho entradas.
- Falla de fotografías del Hero: carga SVG F2 y elimina srcSet. Falla también del SVG: glifo accesible. Error del repositorio: Hero institucional.
- Prueba aislada sustituyendo solo la respuesta del repositorio en el navegador: Coldplay pasa a ser destacado y aparece en el Hero. La selección F1 no fue modificada ni hardcodeada.
- Cero errores JavaScript y cero respuestas fallidas para fotografías en el recorrido final normal.
- Galería comparativa probada: carga imágenes, alterna escritorio/móvil y no desborda. Capturas antes/después con los mismos tamaños de viewport.

Evidencia: [browser-results.json](evidence/photographic-refinement/browser-results.json), [loading-results.json](evidence/photographic-refinement/loading-results.json), [gallery-check.json](evidence/photographic-refinement/gallery-check.json), [preservation-results.json](evidence/photographic-refinement/preservation-results.json).

Los intentos preliminares de QA detectaron recortes que se corrigieron y un interceptor de prueba que no coincidía con URLs de Vite; se ajustó el script, sin modificar la selección del producto. El recorrido final se ejecutó sin cambios de código concurrentes. No se usan resultados fallidos preliminares como evidencia de aprobación.

## Capturas comparativas

[Galería interactiva antes/después: Hero y Explorar, escritorio y móvil](evidence/photographic-refinement/comparison.html).

Las capturas ANTES corresponden a F2 y se conservan en evidence/home-1440.png, home-360.png, explorar-1440.png y explorar-360.png. Las capturas DESPUÉS están en evidence/photographic-refinement/after-home-*.png y after-explore-*.png. Hero móvil completo, tarjetas, ficha y sesenta recortes complementan la comparación. No se sobrescriben las evidencias F2.

## Convergencia y tareas

Siete requisitos F21-001–007 contrastados con implementación y evidencia, cinco principios constitucionales conformes, ocho tareas de enmienda T019–T026 completadas. Las dieciocho tareas F2 anteriores permanecen como historia completada. Sin brechas de implementación pendientes dentro del refinamiento autorizado.

## Balance de archivos

Modificados desde el baseline F2:

- `frontend/src/components/EventCard.tsx`
- `frontend/src/components/Footer.tsx`
- `frontend/src/components/Photo.tsx`
- `frontend/src/data/events.ts`
- `frontend/src/pages/EventDetail.tsx`
- `frontend/src/pages/Home.tsx`
- `frontend/src/styles/index.css`

Creados de código:

- `frontend/src/data/photography.ts`
- `frontend/src/data/photography.test.ts`
- `frontend/src/styles/photographic.css`

Recursos fotográficos nuevos (registro exhaustivo):

- `frontend/public/img/events/photography/armonia-10-noche-de-cumbia-portrait-480.webp`
- `frontend/public/img/events/photography/armonia-10-noche-de-cumbia-portrait-800.webp`
- `frontend/public/img/events/photography/armonia-10-noche-de-cumbia-wide-1280.webp`
- `frontend/public/img/events/photography/armonia-10-noche-de-cumbia-wide-640.webp`
- `frontend/public/img/events/photography/bad-bunny-urban-night-portrait-480.webp`
- `frontend/public/img/events/photography/bad-bunny-urban-night-portrait-800.webp`
- `frontend/public/img/events/photography/bad-bunny-urban-night-wide-1280.webp`
- `frontend/public/img/events/photography/bad-bunny-urban-night-wide-640.webp`
- `frontend/public/img/events/photography/cigarettes-after-sex-portrait-480.webp`
- `frontend/public/img/events/photography/cigarettes-after-sex-portrait-800.webp`
- `frontend/public/img/events/photography/cigarettes-after-sex-wide-1280.webp`
- `frontend/public/img/events/photography/cigarettes-after-sex-wide-640.webp`
- `frontend/public/img/events/photography/coldplay-colors-experience-portrait-480.webp`
- `frontend/public/img/events/photography/coldplay-colors-experience-portrait-800.webp`
- `frontend/public/img/events/photography/coldplay-colors-experience-wide-1280.webp`
- `frontend/public/img/events/photography/coldplay-colors-experience-wide-640.webp`
- `frontend/public/img/events/photography/corazon-serrano-en-vivo-portrait-480.webp`
- `frontend/public/img/events/photography/corazon-serrano-en-vivo-portrait-800.webp`
- `frontend/public/img/events/photography/corazon-serrano-en-vivo-wide-1280.webp`
- `frontend/public/img/events/photography/corazon-serrano-en-vivo-wide-640.webp`
- `frontend/public/img/events/photography/credits.html`
- `frontend/public/img/events/photography/damaris-encuentro-andino-portrait-480.webp`
- `frontend/public/img/events/photography/damaris-encuentro-andino-portrait-800.webp`
- `frontend/public/img/events/photography/damaris-encuentro-andino-wide-1280.webp`
- `frontend/public/img/events/photography/damaris-encuentro-andino-wide-640.webp`
- `frontend/public/img/events/photography/daniela-darcourt-salsa-night-portrait-480.webp`
- `frontend/public/img/events/photography/daniela-darcourt-salsa-night-portrait-800.webp`
- `frontend/public/img/events/photography/daniela-darcourt-salsa-night-wide-1280.webp`
- `frontend/public/img/events/photography/daniela-darcourt-salsa-night-wide-640.webp`
- `frontend/public/img/events/photography/eva-ayllon-raices-del-peru-portrait-480.webp`
- `frontend/public/img/events/photography/eva-ayllon-raices-del-peru-portrait-800.webp`
- `frontend/public/img/events/photography/eva-ayllon-raices-del-peru-wide-1280.webp`
- `frontend/public/img/events/photography/eva-ayllon-raices-del-peru-wide-640.webp`
- `frontend/public/img/events/photography/feid-ferxxo-session-portrait-480.webp`
- `frontend/public/img/events/photography/feid-ferxxo-session-portrait-800.webp`
- `frontend/public/img/events/photography/feid-ferxxo-session-wide-1280.webp`
- `frontend/public/img/events/photography/feid-ferxxo-session-wide-640.webp`
- `frontend/public/img/events/photography/festival-bandas-ayacuchanas-portrait-480.webp`
- `frontend/public/img/events/photography/festival-bandas-ayacuchanas-portrait-800.webp`
- `frontend/public/img/events/photography/festival-bandas-ayacuchanas-wide-1280.webp`
- `frontend/public/img/events/photography/festival-bandas-ayacuchanas-wide-640.webp`
- `frontend/public/img/events/photography/grupo-5-fiesta-nortena-portrait-480.webp`
- `frontend/public/img/events/photography/grupo-5-fiesta-nortena-portrait-800.webp`
- `frontend/public/img/events/photography/grupo-5-fiesta-nortena-wide-1280.webp`
- `frontend/public/img/events/photography/grupo-5-fiesta-nortena-wide-640.webp`
- `frontend/public/img/events/photography/los-mirlos-psicodelia-amazonica-portrait-480.webp`
- `frontend/public/img/events/photography/los-mirlos-psicodelia-amazonica-portrait-800.webp`
- `frontend/public/img/events/photography/los-mirlos-psicodelia-amazonica-wide-1280.webp`
- `frontend/public/img/events/photography/los-mirlos-psicodelia-amazonica-wide-640.webp`
- `frontend/public/img/events/photography/manifest.json`
- `frontend/public/img/events/photography/mar-de-copas-rock-peruano-portrait-480.webp`
- `frontend/public/img/events/photography/mar-de-copas-rock-peruano-portrait-800.webp`
- `frontend/public/img/events/photography/mar-de-copas-rock-peruano-wide-1280.webp`
- `frontend/public/img/events/photography/mar-de-copas-rock-peruano-wide-640.webp`
- `frontend/public/img/events/photography/martin-garrix-electronic-night-portrait-480.webp`
- `frontend/public/img/events/photography/martin-garrix-electronic-night-portrait-800.webp`
- `frontend/public/img/events/photography/martin-garrix-electronic-night-wide-1280.webp`
- `frontend/public/img/events/photography/martin-garrix-electronic-night-wide-640.webp`
- `frontend/public/img/events/photography/mon-laferte-noche-de-autor-portrait-480.webp`
- `frontend/public/img/events/photography/mon-laferte-noche-de-autor-portrait-800.webp`
- `frontend/public/img/events/photography/mon-laferte-noche-de-autor-wide-1280.webp`
- `frontend/public/img/events/photography/mon-laferte-noche-de-autor-wide-640.webp`
- `frontend/public/img/events/photography/mustard-service-portrait-480.webp`
- `frontend/public/img/events/photography/mustard-service-portrait-800.webp`
- `frontend/public/img/events/photography/mustard-service-wide-1280.webp`
- `frontend/public/img/events/photography/mustard-service-wide-640.webp`
- `frontend/public/img/events/photography/rufus-du-sol-after-dark-portrait-480.webp`
- `frontend/public/img/events/photography/rufus-du-sol-after-dark-portrait-800.webp`
- `frontend/public/img/events/photography/rufus-du-sol-after-dark-wide-1280.webp`
- `frontend/public/img/events/photography/rufus-du-sol-after-dark-wide-640.webp`
- `frontend/public/img/events/photography/the-1975-aforo-sessions-hero-1280.webp`
- `frontend/public/img/events/photography/the-1975-aforo-sessions-portrait-480.webp`
- `frontend/public/img/events/photography/the-1975-aforo-sessions-portrait-800.webp`
- `frontend/public/img/events/photography/the-1975-aforo-sessions-wide-1280.webp`
- `frontend/public/img/events/photography/the-1975-aforo-sessions-wide-640.webp`

Documentación: enmiendas incrementales en spec.md, plan.md, tasks.md, research.md, data-model.md y contracts/catalog-ui.md de esta especificación; creados photographic-inventory.md, este informe y los archivos de investigación, scripts y evidencias bajo evidence/photographic-refinement/. No se sustituyen las versiones F2 ni su validation.md.

Conservados: cuarenta SVG F2, archivos anteriores de recursos y sus manifiestos, datos DEMO completos, módulo hero.ts y sus pruebas, home.css, base.css, chrome.css, catalog.css, editorial.css, explore.css, persistencia/reloj global y todo el trabajo F1 local. Studio, Access, backend, C4 e imagen original de arquitectura no se modifican. Ningún archivo eliminado ni propuesto para eliminación; sin ramas nuevas ni publicación Git.

## Límites pendientes

- Los Vaguens y Pelo D’Ambrosio conservan SVG; se necesita una fotografía adecuada con licencia/identidad verificables para sustituirlos.
- Cuatro imágenes son ambientales; no se presentan como fotos de las bandas o eventos ficticios.
- Las fotos son históricas, no evidencia de fechas, recintos, participantes o ventas reales de AFORO. No existe autorización de patrocinio/model release documentada.
- Verificación en Chrome con tamaños emulados; no se afirma revisión en dispositivos físicos ni todos los motores.
- Vite conserva el aviso previo de fuente JetBrains local ausente. El fallback funciona y la compilación pasa; F2.1 no modifica fuentes globales.
