# Release Checklist — Spec Kit 040 (Congelamiento Técnico Pre-Entrega)

Fecha de verificación: `2026-12-15`

| # | Criterio de aceptación (Fase 040 §13) | Estado | Evidencia verificable |
| --- | --- | --- | --- |
| 1 | Los tres frontends están agrupados en `apps/` (`apps/web/`, `apps/studio/`, `apps/access/`) | **PASS** | Árbol del repositorio y `mapa-migracion-rutas.md` |
| 2 | El repositorio presenta una estructura limpia y coherente (`debug.log`, `dist/` raíz y `.env.identity-*` eliminados; `AFORO_CONTEXTO_ACTUAL.md` reubicado) | **PASS** | `inventario-archivos.md`, `.gitignore`, `.dockerignore` |
| 3 | No existen referencias activas rotas en scripts, workflows, Dockerfiles, pruebas ni documentación operativa | **PASS** | `npm run check:all`, `docker build`, validador de enlaces internos (`0` enlaces rotos) |
| 4 | No existen secretos expuestos en los archivos de entrega ni en el historial Git | **PASS** | Auditoría de workspace + `git log --all` (`0` credenciales reales); `npm audit --omit=dev` (`0` vulnerabilidades) |
| 5 | Las cuatro aplicaciones compilan correctamente (`web`, `studio`, `access`, `backend`) y Docker compila limpio | **PASS** | `apps/web`, `apps/studio`, `apps/access`, `backend` y `aforo-api-core:v1.1.1` |
| 6 | Las pruebas pertinentes superan las regresiones (incluyendo `Access` faltante en 038) | **PASS** | `237/237` tests PASS (`Web 97/97`, `Studio 51/51`, `Access 5/5`, `Backend 79/79`, `Gobernanza 5/5`) |
| 7 | Las evidencias históricas (`docs/01..04`, ADRs, C4, `specs/001..039`, `reporte-5000.html`) se conservan intactas | **PASS** | `evidencias/pre-040-git-snapshot.txt`, `docs/README.md` |
| 8 | La prueba crítica de 5.000 peticiones mantiene sus garantías sobre el candidato final `v1.1.1` | **PASS** | `evidencias/concurrency-v111-verify.json` (`5000/5000`, `500/4500`, `1/4999`, `0` errores técnicos, `7/7` SQL) |
| 9 | Los dominios públicos y API Core funcionan tras el despliegue final | **PASS** | `evidencias/prod-verification-040.json` y `evidencias/playwright-prod-smoke-040.json` (`aforo.tech`, `studio.aforo.tech`, `access.aforo.tech`, `API Core v1.1.1`) |
| 10 | `README.md` y `docs/README.md` permiten comprender, instalar, probar y evaluar AFORO | **PASS** | `README.md` y `docs/README.md` verificados sin enlaces rotos |
| 11 | La trazabilidad de GitHub Spec Kit está completa y actualizada | **PASS** | `specs/040-repository-release-readiness/{spec,plan,tasks,resultados,inventario-archivos,mapa-migracion-rutas,release-checklist}.md` |
| 12 | Ninguna operación destructiva ni commits/pushes/merges sin autorización | **PASS** | Cambios locales en `dev`, rollback `v1.1.0` preservado |
