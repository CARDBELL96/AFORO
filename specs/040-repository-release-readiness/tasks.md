# Tareas · Spec Kit 040 — Reorganización y Entrega Definitiva

- [x] T01: Auditar árbol actual, referencias activas, archivos temporales, `access/` y secretos en workspace + historial Git.
- [x] T02: Crear snapshot de recuperación local, `spec.md`, `plan.md`, `tasks.md`, `inventario-archivos.md` y `mapa-migracion-rutas.md`.
- [x] T03: Corregir potencial condición de carrera de precio/estado en `Reservations.hold()` ejecutando `catalog(db).sector(...)` dentro del lock `FOR UPDATE` (preservando fronteras modulares sin joins SQL entre módulos) y validar con `backend` tests (`79/79`).
- [x] T04: Reubicar `AFORO_CONTEXTO_ACTUAL.md` a `docs/academic/AFORO_CONTEXTO_SPRINT01_HISTORICO.md`, limpiar temporales (`debug.log`, `dist/` raíz, `backend/.env.identity-*`) y depurar `.gitignore` + `.dockerignore`.
- [x] T05: Mover `frontend/ → apps/web/`, `studio/ → apps/studio/`, `access/ → apps/access/` y actualizar todas las referencias activas (`package.json`, `Dockerfile`, CI, `scripts/`, `backend/`, `apps/access/`, `AGENTS.md`, `CLAUDE.md`).
- [x] T06: Redactar `README.md` profesional y `docs/README.md` como índice maestro sin alterar rutas históricas de `docs/01..04`.
- [x] T07: Ejecutar validación completa: `apps/web` (`97/97`), `apps/studio` (`51/51`), `apps/access` (`5/5`), `backend` (`79/79`), gobernanza (`5/5`), build Docker `v1.1.1`, auditoría de dependencias (`0` vulns), verificación de enlaces (`0` rotos) y repetición crítica de 5.000 peticiones (`0` errores técnicos, `7/7` SQL).
- [x] T08: Publicar versión candidata final (`aforo-api-core:v1.1.1` en GHCR/Azure + `web`, `studio`, `access` en Vercel) y verificar flujos en producción (`aforo.tech`, `studio.aforo.tech`, `access.aforo.tech`).
- [x] T09: Consolidar `resultados.md` y `release-checklist.md` sin `commit`, `push` ni `merge`.
