# Plan y Tareas · 016 Rediseño profesional de Administrador Plus

- [x] T001 Cambiar a `dev` y capturar evidencias **ANTES** en 5 resoluciones (`1920x1080`, `1440x900`, `1366x768`, `834x1112`, `390x844`).
- [x] T002 Crear `studio/src/pages/admin-plus.css` y `studio/src/pages/admin-helpers.ts` (segmentación de cuentas, paginación, traducción de auditoría).
- [x] T003 Rediseñar `studio/src/pages/AdminOverview.tsx` con layout independiente (`admin-shell`), 8 secciones, tablas filtrables/paginadas, modales accesibles y `AccountMenu` unificado desde `CoreWorkspace.tsx`.
- [x] T004 Pulir controles nativos en `studio/src/workspace.css` sin afectar módulos de organizador ni backend.
- [x] T005 Añadir pruebas unitarias en `studio/tests/admin-plus.test.mjs` y superar `npm --prefix studio run test` (`38/38`) y `build`.
- [x] T006 Desplegar exclusivamente AFORO Studio en Vercel (`dpl_7qf1RXcehEFCg2hbQuGrXR315eSH`), validar rol organizador y aislamiento `403` en producción, y capturar evidencias **DESPUÉS** (`evidencias/despues/`).
