# Validación y entrega F2

**Fecha**: 2026-11-20 · **Rama real**: dev · **Estado**: 18/18 tareas completadas, sin publicación Git.

## Resultado

Exactamente las veinte propuestas aprobadas, sin sustituciones. The 1975 es TOP inicial por el algoritmo F1 intacto; Coldplay y RÜFÜS DU SOL son destacados secundarios. Fechas, ciudades y mínimos de precio coinciden con la matriz. Todos los sectores más económicos están disponibles, por lo que el mínimo de sectores y el precio anunciado coinciden; sectores panorámicos agotados son más caros y tienen remaining=0. No existen reservas ni ventas reales.

Veinte composiciones vectoriales originales, cuarenta variantes locales (vertical y horizontal), 65 388 bytes SVG en total. Motivos diferentes — arquitectura, niebla, cassette, fanzine, cintas de color, ciudad, invernadero, dunas, prisma, flor, metales, abanico, teclas, escalera, cuerdas, relieve, trama, follaje, lluvia y collage. Sin fotos, logos ni materiales externos no autorizados. El manifiesto describe autoría, creación, formatos, medidas, pesos y hashes. No son fotografías de los artistas ni campañas oficiales.

## Pruebas automatizadas

Comando final: `npm run check` desde la raíz. Código de salida 0. TypeScript correcto; **44 pruebas ejecutadas, 44 pasando, 0 fallidas, 0 omitidas**; compilación Vite correcta. Registro íntegro: [evidence/npm-check.txt](evidence/npm-check.txt).

Se añaden siete pruebas F2 sobre el catálogo real. Las aserciones originales de filtros/carrito permanecen; sus importaciones ahora apuntan al catálogo Sprint 01 congelado como fixture explícita, con pruebas F2 independientes para evitar depender de artistas retirados. La prueba temporal F1 usa fechas explícitas en una variante para seguir verificando duración/finalización sin depender del artista actual. No se desactivan ni eliminan pruebas, ni se reescribe evidencia histórica.

## Navegador y revisión visual

- Home, Cartelera y Explorar a 360, 768, 1024 y 1440 px, zoom 100 %. Los doce casos mantienen scrollWidth igual al ancho del viewport.
- Veinte fichas en escritorio y veinte en móvil: título correcto, imagen cargada, sin scroll horizontal móvil y sección de entradas accesible.
- Búsqueda The 1975, limpieza que recupera veinte, combinación ciudad/género y cero resultados comprobados.
- Filtros móviles abren, actualizan búsqueda y cierran con Escape; cronograma contiene veinte eventos y veinte avisos DEMO.
- Foco real por teclado de 3 px; movimiento reducido elimina animación del título.
- Fallo del primario del Hero carga su poster; fallo de ambos muestra glifo con texto alternativo. Error del repositorio muestra Hero institucional.
- Sesión aislada con datos anteriores: carrito conserva línea huérfana y aviso, favoritos muestran advertencia sin reasignar artistas, billetera conserva exactamente la instantánea histórica y muestra aviso. No se borra almacenamiento del usuario.
- Veinte portadas en vertical 4:5, destacado 16:10 y Hero 16:9: sesenta recortes inspeccionados. Elementos principales distintos y reconocibles. Sangrados gráficos intencionales; variantes locales separadas para evitar cortar títulos verticales en Hero.
- Cero errores JavaScript en los recorridos registrados y cero imágenes rotas en los casos normales verificados.

Datos crudos: [browser-results.json](evidence/browser-results.json), [interaction-results.json](evidence/interaction-results.json). Galería: [gallery.html](evidence/gallery.html). Hoja de recortes: [crops-60.png](evidence/crops-60.png). Scripts reproducibles en evidence/.

Los listados de elementos fuera del viewport incluyen marquesinas y chips desplazables de manera intencional; no representan desbordamiento del documento. Las capturas finales esperan animaciones estables. Durante la preparación se corrigieron texto mal recodificado y selectores ambiguos de los scripts; esos intentos no se reportan como pruebas aprobadas del producto.

## Convergencia Spec Kit

Revisión de 22 FR, 11 SC, 14 escenarios de aceptación de las cuatro historias, 18 tareas, decisiones del plan y cinco principios de Constitución. Sin brechas de implementación pendientes dentro de F2. Prioridad editorial configurable fuera de alcance y no implementada. Sin hooks de extensión: .specify/extensions.yml no existe.

| Obligación | Evidencia |
|---|---|
| FR-001–007, FR-017–018; SC-001–003, SC-009 | Catálogo, siete pruebas F2, veinte rutas, precios/sectores y filtros. |
| FR-008–010, FR-019; SC-004–005, SC-010 | Cuarenta SVG originales, manifiestos, hashes, sesenta recortes y fallbacks. |
| FR-011–014, FR-020–021; SC-006, SC-011 | Paleta local, selección F1, catalog.css, cuatro viewports y teclado. |
| FR-005, FR-022; SC-008 | DEMO/sin venta oficial en tarjetas, Hero, ficha, ticker, cronograma y selección. |
| FR-015–016; SC-007 | Autorización registrada, suite oficial, preservación de estilos/historia y ausencia de publicación. |

## Límites existentes y decisiones

Vite mantiene el aviso previo de `/fonts/jetbrains-mono-medium.woff` ausente; se utiliza el fallback ya existente. No se atribuye a F2 su corrección ni se impide compilar. La revisión responsive fue automatizada en Chrome de escritorio emulando tamaños móviles; no se afirma ensayo en dispositivos físicos ni otros motores. Los recursos elegidos son arte original, no fotografías autorizadas; no se obtuvo ni se presupone permiso promocional de artistas. Los Vaguens utiliza fanzine tipográfico sin atribución fotográfica pendiente.

El reloj DEMO global continúa en 20/10/2026. Se comprueba adicionalmente vigencia al 20/11/2026; no se cambia por este sprint. La condición TOP es inicial: tras vencer su fecha, F1 selecciona el siguiente destacado válido.

## Balance de archivos

Los archivos Home.tsx, home.css, hero.ts y hero.test.ts ya contenían F1 local al iniciar. F2 conserva esa implementación, añade aviso DEMO en Home, paleta local en hero.ts y desacopla el escenario temporal de su prueba; home.css permanece byte a byte. La hoja nueva catalog.css se importa al final para preservar capas globales.

### Archivos modificados en el árbol respecto a Git

- `frontend/src/components/Chrome.tsx`
- `frontend/src/components/EventCard.tsx`
- `frontend/src/components/FilterPanel.tsx`
- `frontend/src/components/PulseCatalogSection.tsx`
- `frontend/src/components/TicketPicker.tsx`
- `frontend/src/components/TicketsModal.tsx`
- `frontend/src/data/editorial.ts`
- `frontend/src/data/events.ts`
- `frontend/src/lib/cart.test.ts`
- `frontend/src/lib/filters.test.ts`
- `frontend/src/pages/EventDetail.tsx`
- `frontend/src/pages/Events.tsx`
- `frontend/src/pages/Home.tsx`
- `frontend/src/styles/home.css`
- `frontend/src/styles/index.css`

`home.css` es cambio previo F1, no modificado por F2. `hero.ts` y `hero.test.ts` siguen sin seguimiento porque F1 no estaba confirmado; su evolución F2 se describe arriba.

### Archivos nuevos F2 y documentos de especificación conservados/actualizados

- `frontend/public/img/events/armonia-10-noche-de-cumbia-poster.svg`
- `frontend/public/img/events/armonia-10-noche-de-cumbia-wide.svg`
- `frontend/public/img/events/bad-bunny-urban-night-poster.svg`
- `frontend/public/img/events/bad-bunny-urban-night-wide.svg`
- `frontend/public/img/events/cigarettes-after-sex-poster.svg`
- `frontend/public/img/events/cigarettes-after-sex-wide.svg`
- `frontend/public/img/events/coldplay-colors-experience-poster.svg`
- `frontend/public/img/events/coldplay-colors-experience-wide.svg`
- `frontend/public/img/events/corazon-serrano-en-vivo-poster.svg`
- `frontend/public/img/events/corazon-serrano-en-vivo-wide.svg`
- `frontend/public/img/events/damaris-encuentro-andino-poster.svg`
- `frontend/public/img/events/damaris-encuentro-andino-wide.svg`
- `frontend/public/img/events/daniela-darcourt-salsa-night-poster.svg`
- `frontend/public/img/events/daniela-darcourt-salsa-night-wide.svg`
- `frontend/public/img/events/eva-ayllon-raices-del-peru-poster.svg`
- `frontend/public/img/events/eva-ayllon-raices-del-peru-wide.svg`
- `frontend/public/img/events/feid-ferxxo-session-poster.svg`
- `frontend/public/img/events/feid-ferxxo-session-wide.svg`
- `frontend/public/img/events/festival-bandas-ayacuchanas-poster.svg`
- `frontend/public/img/events/festival-bandas-ayacuchanas-wide.svg`
- `frontend/public/img/events/grupo-5-fiesta-nortena-poster.svg`
- `frontend/public/img/events/grupo-5-fiesta-nortena-wide.svg`
- `frontend/public/img/events/los-mirlos-psicodelia-amazonica-poster.svg`
- `frontend/public/img/events/los-mirlos-psicodelia-amazonica-wide.svg`
- `frontend/public/img/events/los-vaguens-poster.svg`
- `frontend/public/img/events/los-vaguens-wide.svg`
- `frontend/public/img/events/mar-de-copas-rock-peruano-poster.svg`
- `frontend/public/img/events/mar-de-copas-rock-peruano-wide.svg`
- `frontend/public/img/events/martin-garrix-electronic-night-poster.svg`
- `frontend/public/img/events/martin-garrix-electronic-night-wide.svg`
- `frontend/public/img/events/mon-laferte-noche-de-autor-poster.svg`
- `frontend/public/img/events/mon-laferte-noche-de-autor-wide.svg`
- `frontend/public/img/events/mustard-service-poster.svg`
- `frontend/public/img/events/mustard-service-wide.svg`
- `frontend/public/img/events/pelo-dambrosio-sonidos-andinos-poster.svg`
- `frontend/public/img/events/pelo-dambrosio-sonidos-andinos-wide.svg`
- `frontend/public/img/events/resource-manifest.json`
- `frontend/public/img/events/resource-manifest.md`
- `frontend/public/img/events/rufus-du-sol-after-dark-poster.svg`
- `frontend/public/img/events/rufus-du-sol-after-dark-wide.svg`
- `frontend/public/img/events/the-1975-aforo-sessions-poster.svg`
- `frontend/public/img/events/the-1975-aforo-sessions-wide.svg`
- `frontend/src/data/events.test.ts`
- `frontend/src/lib/fixtures/sprint01-events.ts`
- `frontend/src/styles/catalog.css`
- `specs/003-demo-catalog-visual-refinement/catalog-matrix.md`
- `specs/003-demo-catalog-visual-refinement/checklists/requirements.md`
- `specs/003-demo-catalog-visual-refinement/contracts/catalog-ui.md`
- `specs/003-demo-catalog-visual-refinement/data-model.md`
- `specs/003-demo-catalog-visual-refinement/evidence/art-directions.json`
- `specs/003-demo-catalog-visual-refinement/evidence/before-cartelera-1440.png`
- `specs/003-demo-catalog-visual-refinement/evidence/before-cartelera-360.png`
- `specs/003-demo-catalog-visual-refinement/evidence/before-explorar-1440.png`
- `specs/003-demo-catalog-visual-refinement/evidence/before-explorar-360.png`
- `specs/003-demo-catalog-visual-refinement/evidence/before-home-1440.png`
- `specs/003-demo-catalog-visual-refinement/evidence/before-home-360.png`
- `specs/003-demo-catalog-visual-refinement/evidence/browser-results.json`
- `specs/003-demo-catalog-visual-refinement/evidence/capture-before.cjs`
- `specs/003-demo-catalog-visual-refinement/evidence/cartelera-1024.png`
- `specs/003-demo-catalog-visual-refinement/evidence/cartelera-1440.png`
- `specs/003-demo-catalog-visual-refinement/evidence/cartelera-360.png`
- `specs/003-demo-catalog-visual-refinement/evidence/cartelera-768.png`
- `specs/003-demo-catalog-visual-refinement/evidence/crops-60.png`
- `specs/003-demo-catalog-visual-refinement/evidence/crops.html`
- `specs/003-demo-catalog-visual-refinement/evidence/detail-1440.png`
- `specs/003-demo-catalog-visual-refinement/evidence/detail-360.png`
- `specs/003-demo-catalog-visual-refinement/evidence/explorar-1024.png`
- `specs/003-demo-catalog-visual-refinement/evidence/explorar-1440.png`
- `specs/003-demo-catalog-visual-refinement/evidence/explorar-360.png`
- `specs/003-demo-catalog-visual-refinement/evidence/explorar-768.png`
- `specs/003-demo-catalog-visual-refinement/evidence/gallery.html`
- `specs/003-demo-catalog-visual-refinement/evidence/generate-art.py`
- `specs/003-demo-catalog-visual-refinement/evidence/hero-fallback.png`
- `specs/003-demo-catalog-visual-refinement/evidence/home-1024.png`
- `specs/003-demo-catalog-visual-refinement/evidence/home-1440.png`
- `specs/003-demo-catalog-visual-refinement/evidence/home-360.png`
- `specs/003-demo-catalog-visual-refinement/evidence/home-768.png`
- `specs/003-demo-catalog-visual-refinement/evidence/interaction-results.json`
- `specs/003-demo-catalog-visual-refinement/evidence/npm-check.txt`
- `specs/003-demo-catalog-visual-refinement/evidence/old-wallet-preserved.png`
- `specs/003-demo-catalog-visual-refinement/evidence/pre-f2-hashes.json`
- `specs/003-demo-catalog-visual-refinement/evidence/preservation-results.json`
- `specs/003-demo-catalog-visual-refinement/evidence/validate-browser.cjs`
- `specs/003-demo-catalog-visual-refinement/evidence/validate-interactions.cjs`
- `specs/003-demo-catalog-visual-refinement/plan.md`
- `specs/003-demo-catalog-visual-refinement/planning-review.md`
- `specs/003-demo-catalog-visual-refinement/quickstart.md`
- `specs/003-demo-catalog-visual-refinement/research.md`
- `specs/003-demo-catalog-visual-refinement/resource-policy.md`
- `specs/003-demo-catalog-visual-refinement/spec.md`
- `specs/003-demo-catalog-visual-refinement/tasks.md`

### Conservados

Studio y Access, backend, C4 e imagen original de arquitectura, recursos WebP anteriores, documentación histórica 001/002, .specify y .agents. Hashes de preservación comprobados para base.css, chrome.css, editorial.css, explore.css, home.css, regression.test.ts, store.tsx y aforo-enfoque-general.png: [preservation-results.json](evidence/preservation-results.json). No hay archivos propuestos para eliminar ni sustituciones históricas. No se crean ramas ni se ejecutan commits, merges o pushes.
