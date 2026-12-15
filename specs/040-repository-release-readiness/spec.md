# Spec Kit 040 — Reorganización Profesional y Preparación de Entrega Definitiva

- **Fecha**: 2026-12-15
- **Estado**: En ejecución
- **Alcance**: Reorganización estructural del monorepositorio (`apps/{web,studio,access}` + `backend/`), higiene de raíz y `.gitignore`/`.dockerignore`, auditoría de seguridad y concurrencia Fase 039, README profesional, índice de `docs/`, validación integral (incluyendo `apps/access` y repetición de 5.000 peticiones simultáneas) y despliegue de la versión candidata final en Azure + Vercel.
- **Restricciones**: Sin nuevas funcionalidades ni rediseños visuales; sin Nx/Turborepo; sin cambiar Monolito Modular ni Arquitectura Hexagonal; sin alterar la estructura histórica de `docs/01..04` ni reescribir evidencias pasadas; sin `git commit`, `git push`, `git merge`, `git reset --hard` ni `git clean -fdx`.

## 1. Estructura Objetivo del Monorepositorio
- `frontend/` → `apps/web/`
- `studio/` → `apps/studio/`
- `access/` → `apps/access/`
- `backend/` (API Core — Monolito Modular Hexagonal, sin cambios de estilo arquitectónico)
- `lab/` (espacio experimental separado del producto)
- `docs/` (conserva intacta la jerarquía oficial `01-analisis-de-sistema/`, `02-arquitectura-software/`, `03-diseño-de-software/`, `04-modelo-c4/`, `complementos/`, `diagramas-exportados/`, más índice maestro `docs/README.md` y reubicación histórica de `AFORO_CONTEXTO_ACTUAL.md` en `docs/academic/`).
- Raíz limpia: eliminación controlada de artefactos temporales huérfanos (`debug.log`, `dist/` raíz, `backend/.env.identity-*` locales no versionados).

## 2. Criterios de Aceptación
1. Los tres clientes residen en `apps/{web,studio,access}` con total independencia y `0` referencias activas rotas.
2. Auditoría de concurrencia Fase 039 sin condiciones de carrera en capacidad, precio, estado de eventos, expiraciones ni cuotas.
3. Auditoría de seguridad: `0` secretos o credenciales expuestos en archivos entregables.
4. Las 4 aplicaciones (`apps/web`, `apps/studio`, `apps/access`, `backend`) compilan y superan sus suites de pruebas (incluyendo `npm run check:access` y Docker build).
5. Prueba crítica de 5.000 peticiones simultáneas revalidada sobre la versión candidata final con `0` sobreventas y `7/7` invariantes SQL.
6. README profesional completo, `docs/README.md` estructurado y Spec Kit 040 completo.
7. Versión candidata final desplegada en Azure (`API Core v1.1.1`) y Vercel (`aforo.tech`, `studio.aforo.tech`, `access.aforo.tech`) con rollback preservado y verificación en vivo.
