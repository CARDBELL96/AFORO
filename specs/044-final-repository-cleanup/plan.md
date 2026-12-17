# Plan Técnico — Fase 044 (Reorganización Final y Sincronización `main`)

## Verificación Constitucional (*Constitution Check*)

- **Principio I (Monolito Modular Hexagonal)**: Preservado íntegramente. No se modifican módulos, puertos, adaptadores ni contratos en `backend/` o `apps/`.
- **Principio II (Integridad Transaccional)**: Sin cambios en esquemas SQL, migraciones, bloqueos ni firmas Ed25519.
- **Principio III (Coherencia Visual)**: Sin cambios en UI/UX ni diseño de producto.
- **Principio IV (Honestidad Técnica)**: Todas las mediciones, hashes SHA-256, salidas de pruebas y limitaciones se reportan exactamente según ejecución real; no se crean carpetas ficticias (`04_PRESENTACION/`).
- **Principio V (SDD y Trazabilidad)**: Fases `001`–`043` conservadas sin renumerar; la reorganización se documenta en `specs/044-final-repository-cleanup/`.

## Estrategia de Ejecución y Compuertas (Protocolo 020)

| Compuerta | Clasificación | Criterio de verificación |
|---|---|---|
| `G01` | Obligatoria | Especificación, plan, tareas, informe de reorganización y evidencias completas en `specs/044-final-repository-cleanup/`. |
| `G02` / `G03` | Obligatoria | `node --test scripts/governance/checkpoint.test.cjs`, `npm run check:all` y `npm run demo:unit` en código 0. |
| `G04` | No aplica | Sin cambios en base de datos, migraciones ni servicios de persistencia. |
| `G05` | Parcial / CI | Validación de reproducción de videos con FFmpeg y E2E en GitHub Actions (`sprint2.yml`). |
| `G06` | Obligatoria | Escaneo de secretos, auditoría `.gitignore`/`.dockerignore`, des-escenificación de MP4 y exclusión de grabaciones/datos personales. |
| `G07` | Obligatoria | `git diff` vacío sobre `apps/`, `backend/`, `docs/01..04`, `Dockerfile` y `package.json`. |
| `G08` | No aplica | Sin cambios de rendimiento ni ejecución de carga contra producción. |
| `G09` | Obligatoria | Verificación de hashes SHA-256 pre/post movimiento, resolución XML/scripts y 0 enlaces Markdown rotos. |
| `G10` | Obligatoria | Push a `origin/dev`, PR hacia `main`, CI en verde, merge seguro, sincronización `dev`/`main` y verificación de sitios públicos. |

## Seguridad de Workflows

Se inspeccionó `.github/workflows/sprint2.yml`: contiene únicamente los jobs `verify` (pruebas, auditoría npm, builds y Playwright E2E) e `image` (`docker build` local sin push). **No existen despliegues automáticos** vinculados al merge en `main`.
