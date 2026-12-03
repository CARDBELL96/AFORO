# Tareas F1 — Hero editorial dinámico

**Entrada**: [spec.md](spec.md), [plan.md](plan.md), investigación y contrato UI.

## Fase 1 — Preparación

- [x] T001 Verificar modelo, rutas, reloj y regresiones existentes en frontend/src/data/events.ts, frontend/src/lib/store.tsx y frontend/src/styles/regression.test.ts.
- [x] T002 Documentar alcance y plan en specs/002-editorial-dynamic-hero/spec.md y plan.md.
- [x] T003 Capturar línea base de cuatro tamaños y hashes de archivos protegidos, registrando resultados en specs/002-editorial-dynamic-hero/validation.md.

## Fase 2 — US1 Destacado determinista

- [x] T004 [US1] Añadir pruebas de selección, empates, vigencia e inmutabilidad en frontend/src/lib/hero.test.ts.
- [x] T005 [US1] Implementar selección y tema por identidad en frontend/src/lib/hero.ts.
- [x] T006 [US1] Integrar foto, metadatos y rutas reales en Hero de frontend/src/pages/Home.tsx.

## Fase 3 — US2 Composición y ambientación

- [x] T007 [US2] Incorporar paleta local, contraste y título fluido en frontend/src/styles/home.css, conservando el bloque inferior intacto.
- [x] T008 [US2] Verificar título largo, cuatro anchos, foco, enlaces, movimiento reducido y aislamiento de tokens; registrar en specs/002-editorial-dynamic-hero/validation.md.

## Fase 4 — US3 Resiliencia

- [x] T009 [US3] Mantener Hero institucional y geometría de carga en frontend/src/pages/Home.tsx y frontend/src/styles/home.css.
- [x] T010 [US3] Probar fallback sin featured, catálogo con error y respaldo de imagen mediante escenarios de navegador descritos en specs/002-editorial-dynamic-hero/quickstart.md.

## Fase 5 — Calidad y convergencia

- [x] T011 Ejecutar npm run check y comparar nuevas métricas y hashes en specs/002-editorial-dynamic-hero/validation.md.
- [x] T012 Contrastar implementación con FR-001 a FR-009 y SC-001 a SC-006; documentar convergencia en specs/002-editorial-dynamic-hero/validation.md.

## Dependencias y estrategia

T001–T003 preceden a US1. T004 precede a T005; T005 precede a T006. US2 y US3 se integran sobre ese contrato. T011–T012 cierran la entrega sin publicaciones.

La revisión de paleta y el diseño de escenarios de resiliencia pueden prepararse en paralelo por archivos distintos, pero la implementación se ejecuta secuencialmente para mantener un único alcance verificable. No se delegan agentes ni se crean ramas.
