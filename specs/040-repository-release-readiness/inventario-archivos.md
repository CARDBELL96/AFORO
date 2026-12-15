# Inventario de Clasificación del Repositorio · Spec Kit 040

- **Fecha**: 2026-12-15
- **Snapshot previo de recuperación**: [`evidencias/pre-040-git-snapshot.txt`](evidencias/pre-040-git-snapshot.txt)

## 1. Directorios Principales (Clasificación)

| Ruta Anterior | Ruta Objetivo | Categoría | Acción | Justificación |
|---|---|---|---|---|
| `frontend/` | `apps/web/` | Aplicación cliente (AFORO Web) | **Mover** | Agrupar clientes SPA bajo `apps/` preservando independencia |
| `studio/` | `apps/studio/` | Aplicación cliente (AFORO Studio + Admin Plus) | **Mover** | Agrupar clientes SPA bajo `apps/` preservando independencia |
| `access/` | `apps/access/` | Aplicación cliente (AFORO Access PWA) | **Mover** | Agrupar clientes SPA bajo `apps/` preservando independencia |
| `backend/` | `backend/` | API Core (Monolito Modular Hexagonal) | **Conservar** | Mantener raíz explícita para API Core, migraciones SQL y Docker |
| `docs/` | `docs/` | Documentación oficial (Análisis, Arquitectura, Diseño, C4, ADRs) | **Conservar + añadir índice** | Regla `AGENTS.md §6.4`: estructura oficial inmutable; se añade `docs/README.md` y `docs/academic/` |
| `lab/` | `lab/` | Espacio experimental | **Conservar** | Separado del producto |
| `scripts/` | `scripts/` | Herramientas operativas, cloud, marca y gobernanza | **Conservar + actualizar rutas** | Mantener compatibilidad con pipelines y scripts PowerShell |
| `specs/` | `specs/` | GitHub Spec Kit (`001` a `040`) | **Conservar íntegro** | Fuente central de trazabilidad histórica y evidencias |
| `tests/` | `tests/` | Pruebas E2E Playwright de exhibición | **Conservar** | Orquestado por `playwright.config.cjs` |
| `.agents/`, `.specify/`, `.github/` | Sin cambio | Infraestructura SDD, skills y CI | **Conservar + actualizar CI/docs** | Requerido por Constitution §V |

## 2. Archivos Sueltos y Temporales Auditados

| Archivo / Carpeta | Clasificación | Acción | Justificación |
|---|---|---|---|
| `AFORO_CONTEXTO_ACTUAL.md` | Documento histórico Sprint 01 (2026-10-30) | **Reubicar** → `docs/academic/AFORO_CONTEXTO_SPRINT01_HISTORICO.md` | Limpiar raíz conservando íntegro el contenido histórico |
| `debug.log` (`13.7 KB`) | Log temporal de depuración local (ignorado por `.gitignore`) | **Eliminar** | Artefacto local de depuración sin valor versionable |
| `dist/` (raíz, 24 archivos) | Compilación local huérfana (ignorada por `.gitignore`) | **Eliminar** | Cada app compila en su propio `apps/*/dist/` o `backend/dist/` |
| `backend/.env.identity-*` (5 archivos) | Temporales de dev local (ignorados por `.gitignore`) | **Eliminar** | Evitar archivos `.env.*` locales residuales; se conserva `.env.example` |
| `.gitignore` / `.dockerignore` | Configuración de higiene | **Depurar** | Eliminar bloque duplicado en `.gitignore` y actualizar exclusiones `apps/*/dist`, `apps/*/node_modules` |

## 3. Auditoría de Secretos
- Escaneo en árbol de trabajo (`node_modules`, `dist`, `.git` excluidos): **`0` API keys reales**, **`0` claves privadas**, **`0` tokens de producción** (`7` falsos positivos corresponden únicamente a credenciales de laboratorio Docker local `postgres:5432/aforo_test`).
- Historial Git (`git log --all --stat -- "*.env" "*.env.*" "*.pem" "*.key" "*.dpapi"`): únicamente archivos `.env.example` sin valores reales.
