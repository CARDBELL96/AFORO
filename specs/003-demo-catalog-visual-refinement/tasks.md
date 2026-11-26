# Tareas F2 — Catálogo DEMO y refinamiento visual

Entrada: spec.md, plan.md, research.md, data-model.md y contracts/catalog-ui.md de esta carpeta. Revisión 2026-11-20: matriz aprobada con ocho observaciones incorporadas. Autorización final recibida el 2026-11-20; las casillas reflejan avance real. No implementar hasta autorización final explícita de dirección; no hacer commit, merge ni push.

## Fase 1 — Autorización y preparación

- [x] T001 Registrar autorización final explícita de implementación en specs/003-demo-catalog-visual-refinement/plan.md antes de editar código o recursos; la matriz ya está aprobada con observaciones y no sustituye esta autorización.
- [x] T002 Registrar estado Git y capturas previas de Inicio/Cartelera/Explorar en specs/003-demo-catalog-visual-refinement/validation.md, preservando F1 local.

## Fase 2 — Fundamentos

- [x] T003 Inventariar referencias en frontend/src/data/events.ts, frontend/src/data/editorial.ts y frontend/src/lib/store.tsx; documentar mapa de IDs/slugs y tratamiento seguro de estados antiguos en specs/003-demo-catalog-visual-refinement/data-model.md. Nueva identidad artística implica ID/slug nuevos; no atribuir estados anteriores a otro artista.
- [x] T004 Preparar manifiesto frontend/public/img/events/resource-manifest.md conforme a specs/003-demo-catalog-visual-refinement/resource-policy.md; verificar permiso antes de integrar cada recurso de terceros.

## Fase 3 — US1: veinte propuestas DEMO (P1)

Prueba independiente: veinte resultados sin filtros, veinte rutas correctas y contexto DEMO visible.

- [x] T005 [US1] Añadir comprobaciones significativas en frontend/src/data/events.test.ts: exactamente las veinte propuestas de la matriz sin sustituciones, veinte IDs/slugs únicos, vigencia al 2026-11-20 y precio mínimo publicado igual al mínimo de sectores DEMO; comprobar coherencia de agotados, opciones comprables y disponibilidad.
- [x] T006 [US1] Ajustar frontend/src/data/events.ts a las veinte filas de catalog-matrix.md; fechas ISO con zona horaria peruana; endsAt, si existe, posterior a startsAt; precios no negativos; sectores con identificadores únicos por evento; conservar siete GenreId.
- [x] T007 [US1] Ajustar referencias editoriales y pases iniciales en frontend/src/data/editorial.ts; comprobar estados persistidos con frontend/src/lib/store.tsx sin reciclar IDs de otros artistas ni vaciar almacenamiento.
- [x] T008 [US1] Añadir DEMO y «evento ficticio; sin venta oficial» junto a fechas/precios y acciones en frontend/src/components/EventCard.tsx y frontend/src/pages/EventDetail.tsx; revisar Home.tsx y Events.tsx para no aparentar venta oficial de artistas reales, no ocultar registros y conservar rutas.

## Fase 4 — US2: TOP The 1975 (P1)

Prueba independiente: reordenar catálogo conserva TOP, enlaces y fallbacks.

- [x] T009 [US2] Adaptar frontend/src/lib/hero.test.ts al catálogo nuevo preservando selección, vigencia, desempate y fallbacks F1; verificar los tres destacados con TOP cronológicamente primero. Documentar prioridad editorial configurable solo como evolución futura en plan.md; no implementarla en F2.
- [x] T010 [US2] Calibrar paleta local en frontend/src/lib/hero.ts con portada elegida en T012; verificar lectura, foco, DEMO y enlaces en frontend/src/pages/Home.tsx sin reescribir selección.

## Fase 5 — US3: recursos diferenciados (P1)

Prueba independiente: hoja de contacto de veinte primarios, procedencia y fallbacks comprobados.

- [x] T011 [US3] Obtener fotografía autorizada o crear arte DEMO original para cada propuesta en frontend/public/img/events/; completar frontend/public/img/events/resource-manifest.md sin atribuciones falsas y conservar activos anteriores.
- [x] T012 [US3] Optimizar y enlazar veinte primarios distintos y respaldos desde frontend/src/data/events.ts, con textos alternativos honestos; comprobar comportamiento de frontend/src/components/Photo.tsx.
- [x] T013 [US3] Revisar hashes, hoja de contacto, fallos de carga y veinte portadas sin repetición ni composiciones genéricas idénticas. Validar las veinte en tarjeta vertical, destacado y Hero horizontal (sesenta casos), con variantes/puntos de enfoque si hacen falta; registrar recortes y pesos/dimensiones reales en specs/003-demo-catalog-visual-refinement/validation.md.

## Fase 6 — US4: geometría editorial (P2)

Prueba independiente: Inicio, Cartelera y Explorar consistentes y utilizables en cuatro anchos.

- [x] T014 [US4] Aplicar reglas por función en frontend/src/styles/base.css, cards.css, editorial.css, explore.css y home.css: píldoras, tarjetas moderadas, etiquetas pequeñas y paneles discretos. Conservar identidad y navegación globales; personalizar principalmente la experiencia individual sin recolorear tokens globales ni ampliar la paleta local F1 a la navegación.
- [x] T015 [US4] Ajustar solo donde corresponda frontend/src/components/FilterPanel.tsx, PulseCatalogSection.tsx, PeruDiscoverySection.tsx y CategoriesMosaicSection.tsx; comprobar interacción y visibilidad de etiquetas sin rediseñar otras aplicaciones.
- [x] T016 [US4] Revisar 360, 768, 1024 y 1440px a zoom 100%, foco, teclado, selección y movimiento reducido; documentar capturas y regresiones en specs/003-demo-catalog-visual-refinement/validation.md.

## Fase 7 — Cierre y convergencia

- [x] T017 Ejecutar npm run check desde la raíz y escenarios de specs/003-demo-catalog-visual-refinement/quickstart.md; registrar tipos, número real de pruebas pasando/fallando y compilación en validation.md.
- [x] T018 Confrontar resultados con spec.md, plan.md y tasks.md, incluyendo las ocho observaciones; verificar preservación de F1, Studio, Access y documentación histórica. Añadir trabajo pendiente real y documentar archivos creados/modificados/conservados y limitaciones en specs/003-demo-catalog-visual-refinement/validation.md. Sin operaciones Git de publicación.

## Dependencias y estrategia

T001 bloquea todas las tareas siguientes. T002 → T003/T004 → US1. US2 depende de US1 y T012 para calibrar portada. US3 depende del manifiesto y del mapa de identidades; US4 se aplica tras datos y recursos para validar composición real. Cierre después de las cuatro historias.

Orden práctico: preparación → US1 → US3 → US2 → US4 → cierre. MVP: veinte propuestas DEMO navegables (US1), todavía sin considerar terminado F2. Cada historia tiene su prueba independiente arriba.

Oportunidades de trabajo independiente: después de US1, búsqueda de recursos US3 y preparación de criterios visuales US4 pueden avanzar en archivos diferentes; no editar events.ts simultáneamente. Este plan no solicita ni inicia subagentes.

Total inicial: 18 tareas; US1: 4, US2: 2, US3: 3, US4: 3; preparación/fundamentos: 4; cierre: 2.

## Cierre de ejecución — 2026-11-20

18/18 tareas completadas. Suite oficial: 44 pruebas pasando, 0 fallidas, tipos y build correctos. Veinte rutas verificadas en escritorio y móvil, cuatro anchos en las tres vistas y sesenta recortes. Evidencia y balance exacto en [validation.md](validation.md). Sin commit, merge ni push. La prioridad editorial configurable permanece fuera de F2.

## Fase 8 — Enmienda F2.1: mejora fotográfica autorizada

Las dieciocho tareas F2 previas permanecen completadas e históricas. La dirección autoriza esta mejora directamente, sin nuevos puntos de aprobación.

- [x] T019 Registrar baseline y enmienda F2.1 en specs/003-demo-catalog-visual-refinement/spec.md, plan.md y evidence/photographic-refinement/; preservar datos e historial.
- [x] T020 Investigar veinte propuestas, registrar candidatos y verificar fuente/autor/licencia/restricciones en evidence/photographic-refinement/; decidir fotografía o SVG con motivo por evento.
- [x] T021 Descargar y optimizar fotografías autorizadas en frontend/public/img/events/photography/; añadir manifiesto y atribución, sin modificar SVG F2.
- [x] T022 Integrar variantes responsivas, encuadres y fallback en frontend/src/data/events.ts y frontend/src/components/Photo.tsx sin alterar artistas, precios, fechas, géneros ni selección F1.
- [x] T023 Refinar Hero y tarjeta de entradas en frontend/src/pages/Home.tsx y frontend/src/styles/photographic.css, con imagen protagonista y lectura responsive.
- [x] T024 Integrar créditos accesibles en frontend/src/pages/EventDetail.tsx y frontend/src/components/Photo.tsx; comprobar tres formatos y veinte identidades visuales.
- [x] T025 Verificar catálogo real, fallback, licencias, preservación de datos y ejecutar npm run check; evidencia en evidence/photographic-refinement/.
- [x] T026 Revisar Home, Explorar y fichas en escritorio/móvil, capturas antes/después y convergencia; entregar inventario, archivos y límites en photographic-validation.md. Sin publicación Git.

Dependencias: T019 → T020 → T021 → T022 → T023/T024 → T025 → T026. Prioridad máxima de imagen: The 1975. No crear ramas.

### Cierre de enmienda F2.1 — 2026-11-20

T019–T026 completadas: 18 fotos verificadas, 73 variantes WebP, 2 eventos con SVG principal, 40 SVG intactos, 48 pruebas correctas y cero fallidas. Galería antes/después e inventario en photographic-validation.md. Las dieciocho tareas F2 previas siguen completadas; sin commit, merge ni push.

## Integración fotográfica definitiva — ejecución autorizada

- [x] T027 Completar selección definitiva de los veinte eventos, mejorar fotos ambientales y tratamiento editorial, preservar versiones previas, validar suite y vistas; evidencia e inventario en photographic-final-report.md. Autorización directa de dirección, sin nuevos checkpoints ni planificación adicional.

Cierre definitivo: T027 completada; veinte fotos verificadas, 49 pruebas correctas, cuarenta recorridos y sesenta recortes. Datos, SVG y variantes anteriores preservados. Entrega en photographic-final-report.md; sin publicación Git.
