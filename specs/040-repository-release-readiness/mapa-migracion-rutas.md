# Mapa de Migración de Rutas · Spec Kit 040

## 1. Correspondencia de Directorios
| Ruta Histórica (Fases 001–039) | Ruta Definitiva (Fase 040) |
|---|---|
| `frontend/` | `apps/web/` |
| `studio/` | `apps/studio/` |
| `access/` | `apps/access/` |
| `AFORO_CONTEXTO_ACTUAL.md` | `docs/academic/AFORO_CONTEXTO_SPRINT01_HISTORICO.md` |

## 2. Archivos Activos Actualizados

| Archivo | Referencia Anterior | Referencia Nueva |
|---|---|---|
| `package.json` | `--prefix frontend`, `--prefix studio`, `frontend/node_modules/...`, `access/...` | `--prefix apps/web`, `--prefix apps/studio`, `apps/web/node_modules/...`, `apps/access/...` + nuevo `check:studio` |
| `Dockerfile` | `COPY frontend/src/data/... /app/frontend/src/data/`, `COPY frontend/public/img/... /app/frontend/public/img/` | `COPY apps/web/src/data/... /app/apps/web/src/data/`, `COPY apps/web/public/img/... /app/apps/web/public/img/` |
| `.dockerignore` | `frontend/node_modules`, `studio/`, `access/` | `apps/*/node_modules`, `apps/*/dist`, `apps/studio`, `apps/access` |
| `.github/workflows/sprint2.yml` | `npm ci --prefix frontend`, `--prefix studio` | `npm ci --prefix apps/web`, `--prefix apps/studio` |
| `apps/access/vite.config.mjs` | `../frontend/node_modules/jsqr/dist/jsQR.js` | `../web/node_modules/jsqr/dist/jsQR.js` |
| `apps/access/tsconfig.json` | `../frontend/node_modules/jsqr` | `../web/node_modules/jsqr` |
| `backend/src/modules/catalog/infrastructure/og-image.ts` | `../frontend/public`, `frontend/public`, `/app/frontend/public` | Prioriza `../apps/web/public`, `apps/web/public`, `/app/apps/web/public` (conservando fallback legado) |
| `backend/scripts/export-demo.ts` | `../../frontend/src/data/events`, `../frontend/src/data/national-media.json` | `../../apps/web/src/data/events`, `../apps/web/src/data/national-media.json` |
| `backend/scripts/provision-academic.ts` | `../../frontend/src/data/events`, `../../frontend/public` | `../../apps/web/src/data/events`, `../../apps/web/public` |
| `backend/scripts/seed-national.ts` | Referencias a `frontend/` si existen | `apps/web/` |
| `backend/scripts/setup.ts` | Referencias a `frontend/` si existen | `apps/web/` |
| `scripts/cloud/Stage-AforoVercel.ps1` | `frontend/dist`, `--prefix frontend`, `studio/dist`, `--prefix studio`, `access/dist` | `apps/web/dist`, `--prefix apps/web`, `apps/studio/dist`, `--prefix apps/studio`, `apps/access/dist` |
| `scripts/brand/generate-brand-assets.mjs` | `frontend/public`, `studio/public`, `access/public` | `apps/web/public`, `apps/studio/public`, `apps/access/public` |
| `scripts/coverage-clients.cjs` | `frontend`, `studio`, `access` | `apps/web`, `apps/studio`, `apps/access` |
| `scripts/exhibition.cjs` | `frontend`, `studio`, `access` | `apps/web`, `apps/studio`, `apps/access` |
| `scripts/run-local.mjs` | `frontend`, `studio`, `access` | `apps/web`, `apps/studio`, `apps/access` |
| `AGENTS.md` y `CLAUDE.md` | `frontend/src/...` | `apps/web/src/...` (preservando trazabilidad histórica) |
| `README.md` | Estructura anterior | Estructura definitiva `apps/{web,studio,access}` + `backend/` |

> **Nota sobre documentos y evidencias históricas**: las especificaciones pasadas (`specs/001..039`) y los documentos académicos históricos en `docs/01..04` no se modifican retrospectivamente; este mapa sirve como tabla oficial de equivalencia entre rutas históricas y definitivas.
