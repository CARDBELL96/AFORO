# Plan de Cierre Definitivo del Repositorio GitHub — AFORO v1.1.1

- **Repositorio**: `https://github.com/CARDBELL96/AFORO` (`public`, rama por defecto `main`)
- **Fecha de auditoría**: 2026-12-15
- **Estado**: **PREPARADO — EN ESPERA DE AUTORIZACIÓN EXPRESA** (ningún `commit`, `push`, `merge`, `tag`, eliminación de ramas ni publicación de Release ejecutados todavía)
- **Evidencias de auditoría**:
  - [`evidencias/git-closure-audit.json`](evidencias/git-closure-audit.json)
  - [`evidencias/github-api-audit.json`](evidencias/github-api-audit.json)
  - [`evidencias/pending-files-audit.json`](evidencias/pending-files-audit.json)

---

## 1. Auditoría de ramas locales, remotas y Pull Requests

| Rama | Ubicación | HEAD | Ancestro común con `dev` | Commits exclusivos no en `dev` | Commits de `dev` no en rama | Integración previa verificada | Decisión recomendada |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| `dev` | Local + `origin` | `c5dfb4e` | `c5dfb4e` | 0 | 0 | Rama activa de desarrollo (contiene todo `021–040` en working tree) | **Preservar** (commit definitivo `v1.1.1` + push) |
| `main` | Local + `origin` | `77346d4` | `c5dfb4e` | 2 (`34f5e83`, `77346d4`) | 0 | `git diff dev main` = **0 diferencias** (`77346d4` fue `Merge branch 'dev'` del 2026-12-03) | **Preservar** (integrar `dev → main` vía Pull Request con merge commit) |
| `chore/agent-skills-governance` | Local + `origin` | `20acc0b` | `20acc0b` | **0** | 25 | Integrada en `main` vía **PR #1** (`9727de8`, 2026-10-31) y ancestro directo de `dev` | **Eliminar de forma segura** (local y remoto) |
| `docs/architecture-c4-redesign` | Local + `origin` | `765bcab` | `765bcab` | **0** | 19 | Integrada en historial ancestral directo de `dev` y `main` (`0` archivos exclusivos) | **Eliminar de forma segura** (local y remoto) |
| `chore/frontend-restructure` | Solo local | `10248e4` | `10248e4` | **0** | 22 | Integrada en historial ancestral directo de `dev` y `main` (rama previa a `apps/`) | **Eliminar de forma segura** (solo local) |

**Conclusión de ramas auxiliares**: Ninguna de las tres ramas auxiliares (`chore/agent-skills-governance`, `docs/architecture-c4-redesign`, `chore/frontend-restructure`) contiene código, documentación ni commits exclusivos pendientes de integrar en `dev`. Todas son ancestros exactos de `dev` (`merge-base == HEAD` de cada rama).

---

## 2. Auditoría de las entradas pendientes y seguridad

- **Entradas en `git status --short`**: `543` entradas agrupadas (`3.011` archivos individuales al expandir directorios sin seguimiento, `262,54 MB` totales).
  - Eliminaciones por migración a `apps/`: `frontend/` (`293`), `studio/` (`81`), `access/` (`14`), `AFORO_CONTEXTO_ACTUAL.md` (`1`).
  - Nuevas rutas en `apps/`: `apps/web/` (`612`), `apps/studio/` (`108`), `apps/access/` (`20`).
  - Resto de cambios consolidados (Fases `021–040`): `specs/` (`1.534`), `lab/` (`199`), `backend/` (`103`), `scripts/` (`16`), `docs/` (`8`), `.agents/` (`11`), archivos raíz (`11`).
- **Archivos no deseados (`node_modules/`, `dist/`, `coverage/`, `test-results/`, `.vercel/`, `.env` reales, `debug.log`)**: **`0` detectados**.
- **Auditoría de secretos**: **`0` secretos reales**. Se detectaron 2 coincidencias sintéticas de prueba/ejemplo:
  1. `scripts/cloud/Set-AforoCloudSecret.ps1`: cadenas ficticias de ayuda y selftest (`fictional-instance.upstash.io`).
  2. `specs/034-intelligence-production/verify-gemini.cjs` línea 145: clave inválida sintética (`AIza...000`) usada en prueba negativa. *Nota preventiva*: su prefijo `AIza` + longitud 39 podría activar **GitHub Push Protection**; si lo autorizas, podemos reemplazar ese literal por una cadena no coincidente con el detector (p. ej. `INVALID_GEMINI_TEST_KEY_034`) antes del `push`.
- **Archivos pesados (`> 2 MB`)**: `11` videos `.webm` en `specs/024..037` (máximo `8,74 MB`, muy por debajo del límite de `100 MB` de GitHub). Se identificaron 3 grabaciones temporales de Playwright (`specs/036-creative-intelligence-wallet/evidencias/page@*.webm`, `16,27 MB` combinados) que pueden conservarse o excluirse según preferencia antes del commit.

---

## 3. Verificación de conflictos `dev → main` y hallazgos de CI (`.github/workflows/sprint2.yml`)

- **Conflictos `dev → main`**: **0 conflictos esperados**. Actualmente `git diff dev main` está completamente vacío y `dev` (`c5dfb4e`) es ancestro directo de `main` (`77346d4`). Un commit sobre `dev` seguido de un PR `dev → main` (merge commit) integrará limpiamente sin reescribir historial.
- **Hallazgos críticos detectados para que CI (`AFORO checks`) pase en verde en el PR**:
  1. `scripts/exhibition.cjs` (línea 55): `path.join(cache, app + '.jsonl')` falla al pasar `app = 'apps/web'` porque `test-results/raw/apps/` no existe. Solución puntual: `path.join(cache, path.basename(app) + '.jsonl')`.
  2. `specs/009-studio-integration/browser-smoke.cjs` (líneas 60, 66, 148, 169, 173, 175): invocado por `tests/exhibition/ecosystem.spec.cjs` durante `npm run demo:tests` en CI; aún referencia `'frontend'`, `'studio'` y `'access'` en lugar de `'apps/web'`, `'apps/studio'` y `'apps/access'`.
  - **Propuesta**: Aplicar exclusivamente esos 2 ajustes de rutas de pruebas antes del commit definitivo en `dev` (sin alterar ninguna funcionalidad de aplicación) y validar `npm run demo:unit` para garantizar CI verde en el PR.

---

## 4. Paridad con `v1.1.1` desplegado

- `backend/src/` y `Dockerfile` corresponden a la imagen publicada `ghcr.io/cardbell96/aforo-api-core@sha256:9cf1fd538f4131fa5a6344905e5349fdf36d4aa44182b15fa0121bacfc326878` (`v1.1.1`).
- Los artefactos de `apps/web/dist/index.html`, `apps/studio/dist/index.html` y `apps/access/dist/index.html` coinciden byte a byte (SHA-256) con los despliegues activos en Vercel (`dpl_A2EpabjJdMFk2cppr5B7NeEieCxf`, `dpl_CPGeM4ZEG8p6PDMp9jj8bbfYWtSr`, `dpl_DcggiWA8v5gJsp8UJtcoVUeaohuD`).

---

## 5. Borradores preparados (esperando autorización)

### 5.1 Commit definitivo en `dev`

```text
release(v1.1.1): consolidate AFORO platform, monorepo apps/ structure, 5k concurrency validation, and academic release readiness

- Reorganize independent client apps under apps/ (apps/web, apps/studio, apps/access) preserving backend/ modular monolith and hexagonal architecture
- Consolidate Phases 021–040: Escena Local Ayacucho & national catalog (200 events), AFORO Intelligence Creative Workspace, AFORO Discover floating AI assistant, Digital Wallet mobile-first with Ed25519 QR, brand identity system, and Open Graph previews
- Harden Reservations.hold() atomic locking inside SELECT FOR UPDATE while preserving modular boundaries (0 overselling, 7/7 SQL invariants across 5,000 simultaneous requests in Docker Linux lab)
- Clean repository root, relocate historical Sprint 01 context to docs/academic/, add docs/README.md index and production README.md
- Complete Spec Kit 021–040 traceability and verify live deployments (API Core v1.1.1 on Azure + Web/Studio/Access on Vercel)
```

### 5.2 Pull Request `dev → main`

- **Título**: `release: AFORO v1.1.1 — Entrega académica final y reorganización profesional`
- **Base / Head**: `main` ← `dev` (merge commit normal conservando historial completo; sin squash ni rebase destructivo).
- **Verificación CI**: `AFORO checks` (`verify` + `image`) verde antes de fusionar.

### 5.3 Etiqueta y GitHub Release `v1.1.1`

- **Tag anotado** sobre el commit de merge resultante en `main`: `v1.1.1` (`AFORO v1.1.1 — Entrega Académica Definitiva`).
- **Contenido de la GitHub Release**:
  - Resumen del ecosistema AFORO (descubrimiento cultural regional con foco en Ayacucho + adquisición concurrente transaccional).
  - Dominios públicos verificados (`https://aforo.tech`, `https://studio.aforo.tech`, `https://access.aforo.tech`, API Core `v1.1.1` en Azure Container Apps con digest `sha256:9cf1fd538f4131fa5a6344905e5349fdf36d4aa44182b15fa0121bacfc326878`).
  - Arquitectura preservada: Monolito Modular (6 módulos: `Catalog`, `Reservations`, `Payments`, `Tickets`, `Access`, `Identity`) + Arquitectura Hexagonal + PostgreSQL 16 como fuente de verdad + Redis 7 auxiliar + firmas QR Ed25519.
  - Resultados de pruebas (`237/237` PASS) y validación experimental de **5.000 peticiones simultáneas** en laboratorio Docker Linux (`A: 5.000/5.000`, `B: 500 exitosas / 4.500 rechazos 409`, `C: 1 exitosa / 4.999 rechazos 409`, `0` errores técnicos, `0` sobreventas, `7/7` invariantes SQL).
  - Limitaciones transparentes: pagos en modo `[DEMO / SIMULADO]`, latencias de cola bajo contención extrema por serialización `SELECT FOR UPDATE`, y diferenciación explícita entre capacidad de laboratorio (4 réplicas Docker Linux) y despliegue académico público.
