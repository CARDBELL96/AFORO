# Plan de Ejecución · Spec Kit 040 — Reorganización y Entrega Definitiva

## 1. Recuperación Segura y Auditoría Previa
- Snapshot del estado Git previo en `specs/040-repository-release-readiness/evidencias/pre-040-git-snapshot.txt`.
- Inventario completo de archivos (`inventario-archivos.md`) y mapa de migración de rutas (`mapa-migracion-rutas.md`).
- Auditoría de secretos en árbol de trabajo e historial Git.

## 2. Revisión Definitiva de Concurrencia (Fase 039)
- Auditar `backend/src/modules/reservations/application/facade.ts` y `infrastructure/postgres.ts`.
- Eliminar la posible condición de carrera de lectura de precio (`catalog.sector`) previa al lock `FOR UPDATE`: leer `price_cents` atómicamente junto a `sector_inventory` bajo `SELECT ... FOR UPDATE OF i` (0 round-trips extra y consistencia atómica capacidad + precio).

## 3. Reorganización Física y Actualización de Rutas
- Crear `apps/` y mover `frontend/` → `apps/web/`, `studio/` → `apps/studio/`, `access/` → `apps/access/` preservando `node_modules` y archivos locales.
- Reubicar `AFORO_CONTEXTO_ACTUAL.md` → `docs/academic/AFORO_CONTEXTO_SPRINT01_HISTORICO.md`.
- Limpiar temporales locales no versionados (`debug.log`, `dist/` raíz, `backend/.env.identity-*`) y depurar `.gitignore` y `.dockerignore`.
- Actualizar todas las referencias activas: `package.json`, `Dockerfile`, `.github/workflows/sprint2.yml`, `apps/access/{vite.config.mjs,tsconfig.json}`, `backend/scripts/*.ts`, `backend/src/modules/catalog/infrastructure/og-image.ts`, `scripts/{run-local.mjs,exhibition.cjs,coverage-clients.cjs,brand/*,cloud/Stage-AforoVercel.ps1}`, `AGENTS.md`, `CLAUDE.md`.

## 4. Documentación Profesional (`README.md` y `docs/README.md`)
- Redactar `README.md` técnico, visual y reproducible con Mermaid, arquitectura, resultados de 5.000 peticiones, limitaciones honestas y guía de evaluación académica.
- Crear `docs/README.md` como índice maestro diferenciando Arquitectura, Desarrollo, Instalación, Despliegue, Operaciones, Seguridad, Pruebas, Evidencias y Documentación Académica.

## 5. Validación Integral y Despliegue de Versión Candidata Final
- Ejecutar `npm run check` (`apps/web`), `npm run check:studio` (`apps/studio`), `npm run check:access` (`apps/access`), `npm --prefix backend test` (`PostgreSQL 16 + Redis 7`), build Docker `aforo-api-core:v1.1.1`, auditoría de dependencias y repetición de la prueba crítica de 5.000 peticiones sobre `v1.1.1`.
- Publicar `aforo-api-core:v1.1.1` en GHCR + Azure Container Apps (conservando `v1.1.0` como rollback) y publicar `web`, `studio`, `access` en Vercel (`aforo.tech`, `studio.aforo.tech`, `access.aforo.tech`).
- Verificar en producción todos los dominios y cerrar `resultados.md` y `release-checklist.md`.
