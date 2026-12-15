# Spec Kit 029 — Tareas y Resultados de Verificación

## Checklist de Tareas

- [x] **T001** Inspeccionar estado de Git y preservar íntegramente los cambios pendientes de Spec Kit 028.
- [x] **T002** Consultar guías de diseño web moderno (`modern-web-guidance`: `responsive-table`) y diagnosticar causas raíz en `admin-plus.css`, `styles.css` y `beta.css`.
- [x] **T003** Construir harness de verificación Playwright (`verify-admin-plus.cjs`) con sesión autenticada de Administrador Plus y datos de estrés (nombres, correos, organizaciones, eventos y acciones extensas).
- [x] **T004** Capturar línea base (*antes*) en `360`, `390`, `768`, `1024`, `1440` y `1920` px (`evidencias/antes/`).
- [x] **T005** Exponer estado real no sensible de integraciones en `GET /api/v1/studio/admin/overview` (`backend/src/modules/catalog/infrastructure/studio-http.ts`).
- [x] **T006** Implementar helpers puros en `studio/src/pages/admin-helpers.ts` (`computeAdminHealthIndicators`, `buildAuditCsv`, `formatCompactDate`, `formatFullDate`) y pruebas unitarias en `studio/tests/admin-plus.test.mjs`.
- [x] **T007** Crear componentes compartidos (`AdminStatusBadge`, `AdminFilterBar`, `AdminTable`) y refinar `AdminDetail`.
- [x] **T008** Reescribir `studio/src/pages/admin-plus.css` como sistema Carbon/Lime unificado y rediseñar las 8 secciones en `studio/src/pages/AdminOverview.tsx`.
- [x] **T009** Ejecutar validación estricta Playwright (*después*) en las 6 resoluciones, inspeccionar capturas visualmente y corregir hallazgos detectados (ancho de fecha `184px` en Auditoría y visibilidad móvil de `.admin-search` bloqueada por `beta.css`).
- [x] **T010** Verificar suites oficiales (`npm --prefix studio test`, `npm --prefix studio run build`, `npm --prefix backend run build`, `npm run check`).

---

## Resultados Comparativos (Antes vs. Después)

### Auditoría de geometría Playwright (6 resoluciones × 8 secciones)

| Resolución | Incidencias ANTES | Incidencias DESPUÉS | Estado |
| :--- | :---: | :---: | :---: |
| `360 × 800` | 12 (desborde en eventos + badges deformados) | **0** | Aprobado |
| `390 × 844` | 11 (desborde en eventos + badges deformados) | **0** | Aprobado |
| `768 × 1024` | 4 (desborde en eventos) | **0** | Aprobado |
| `1024 × 900` | 4 (desborde en eventos) | **0** | Aprobado |
| `1440 × 900` | 6 (desborde en eventos + badges `Activo`/`Aplicada` partidos) | **0** | Aprobado |
| `1920 × 1080` | 5 (desborde en eventos + badge `Activo` deformado) | **0** | Aprobado |
| **Total** | **42 incidencias** | **0 incidencias** | **Aprobado** |

- **Exportación CSV verificada en Playwright**: `true` (descarga `.csv` verificada desde la interfaz de Auditoría).
- **Fichas de detalle (`<dialog class="admin-detail">`)**: `true` (apertura, legibilidad de textos extensos y cierre con `Escape`).
- **Nota de transparencia (Principio IV)**: El daemon local de Docker Desktop se encontraba detenido durante la ejecución, por lo que el harness Playwright ejecutó **Studio real (Vite con `VITE_AFORO_STUDIO_CORE=1`)** autenticado mediante sesión real por cookie `HttpOnly` contra un servidor HTTP local que reproduce el contrato exacto de API Core con datos de estrés. No se modificó ninguna base de datos de producción ni se ejecutaron despliegues.

### Suites Automatizadas Ejecutadas

- `npm --prefix studio test`: **40/40 pruebas aprobadas** (`0` fallidas, `0` omitidas).
- `npm --prefix studio run build`: **`tsc -b && vite build` sin errores**.
- `npm --prefix backend run build`: **`tsc` sin errores**.
- `npm run check` (`frontend` — `typecheck`, `test`, `build`, `check:metadata`): **86/86 pruebas aprobadas** (`0` fallidas, `0` omitidas).

### Evidencias Capturadas
- Antes: `specs/029-admin-plus-ui-redesign/evidencias/antes/` (`report.json` + capturas en `360`, `390`, `768`, `1024`, `1440`, `1920`).
- Después: `specs/029-admin-plus-ui-redesign/evidencias/despues/` (`report.json` + capturas en `360`, `390`, `768`, `1024`, `1440`, `1920` + modal de detalle).
- Producción (`https://studio.aforo.tech`): `specs/029-admin-plus-ui-redesign/evidencias/produccion/` (`prod-verify.json`, `studio-prod-1440.png`, `studio-prod-390.png`).

---

## Despliegue Exclusivo de AFORO Studio en Vercel (2026-12-11)

- **Alcance**: Publicación exclusiva de **AFORO Studio** (`cardbell/aforo-studio`) en Vercel producción. No se desplegó API Core (Azure), AFORO Web ni AFORO Access. Se preservaron intactos todos los cambios pendientes de Spec Kit 028 (incluido `frontend/dist/`).
- **Compatibilidad con API Core en Azure (`v1.0.7`)**:
  - Verificada contra `https://aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io/health` (`200`, `{"service":"aforo-api-core","mode":"academic-demo"}`) y vía proxy `https://studio.aforo.tech/api/v1/*` (`/catalog/published`: `200`, `/studio/admin/overview` sin sesión: `401`, `/identity/profile` sin sesión: `401`).
  - Todas las rutas administrativas existentes permanecen 100 % compatibles. El campo opcional `integrations` en `AdminOverview` degrada limpiamente a *«No reportado»* hasta que se promueva API Core tras cerrar la auditoría de seguridad de Spec Kit 028 (`SEC-028-01` Alta y `SEC-028-02`/`SEC-028-03` Media).
- **Nota de validación local PostgreSQL + Redis**: Docker Desktop permaneció detenido en el equipo (`dockerDesktopLinuxEngine` no disponible), por lo que no se levantaron contenedores locales de PostgreSQL ni Redis; se reporta explícitamente sin simular servicios.
- **Servidor local para revisión visual**: AFORO Studio activo en `http://127.0.0.1:5175/`.
- **Identificador de despliegue Vercel**:
  - **Deployment ID**: `dpl_72NhzBhm2QL9yZw2Dg1H6u3uCNKt`
  - **URL de despliegue**: `https://aforo-studio-dgnlwowx0-cardbell.vercel.app`
  - **Alias de producción**: `https://studio.aforo.tech` (`READY`, `production`)
  - **Punto de reversión (rollback)**: `dpl_ALhXn87VAoDFE5JcLyZjNPxBKkEW` (Promoción 025)
- **Verificación bit-a-bit de bundles publicados en `https://studio.aforo.tech`**:
  - `assets/index-LfThuZ1w.js` — SHA-256 local y remoto idéntico: `4516F1C712AC543D109C7898F9AA5D004E8B0C0586DAEA309CEBF7FFB6EA3F0F`
  - `assets/index-BJaqyNKz.css` — SHA-256 local y remoto idéntico: `AD49717179E33ACFFC77A4E843A230D38B88F2005C37E06D57B7053A59B130E5`
  - Comprobaciones en vivo (`prod-verify.json`): `httpStatus: 200`, `overflow1440: 0`, `overflow390: 0`, `pageErrors: []`, y presencia verificada en los bundles remotos de `Exportar CSV`, `Operadores sin asignaciones`, `Estado real de integraciones`, `admin-feed-list`, `@container (max-width: 740px)`, `admin-table--responsive`, `admin-badge` con `flex-shrink: 0` y `.admin-shell .admin-search`.
  - *Nota de sesión pública*: La verificación autenticada en `https://studio.aforo.tech` con credenciales reales de Administrador Plus queda lista para revisión directa del Product Owner (no se almacenan ni exponen credenciales administrativas de producción en el repositorio).

---

## Refinamiento Final: Identidad Sobria, Indicadores Interactivos y Rendimiento (2026-12-11)

### 1. Cambios aplicados
- **Identidad cromática refinada (WCAG AA)**: Números blancos (`#F4F0E8`) en los 6 KPI, reducción del verde neón a acentos mínimos de marca/CTA, acentos moderados por categoría (`--ad-cat-orgs`, `--ad-cat-buyers`, `--ad-cat-events`, `--ad-cat-organizers`, `--ad-cat-operators`, `--ad-cat-neutral`) con micro-barra e indicador `↗`, y paleta semántica sobria para estados (`--ad-ok`, `--ad-amber`, `--ad-coral`, neutro).
- **10 indicadores interactivos**: Los 6 KPI principales y los 4 indicadores operativos abren [AdminMetricDrawer.tsx](../../studio/src/components/admin/AdminMetricDrawer.tsx) con desglose real, filtros internos, registros clicables, estados de carga/vacío/error, cierre con `Escape` y navegación al directorio conservando los filtros seleccionados.
- **Rendimiento, code-splitting y caché privada de sesión**:
  - `React.lazy` + `Suspense` + skeletons (`.admin-skeleton`) para `App`, `AdminOverview`, `AdminMetricDrawer`, `AdminAuditSection` y `AdminSettingsSection`, con precarga selectiva en `onMouseEnter`/`onFocus`.
  - [admin-cache.ts](../../studio/src/lib/admin-cache.ts): `PrivateSessionCache` en memoria aislada por `${email}:admin-plus` (TTL 30 s, sin `localStorage`), deduplicación de solicitudes concurrentes, cancelación mediante `AbortController` (`api(..., { signal })`), invalidación en cada mutación y limpieza total al cerrar o cambiar de sesión.

### 2. Métricas comparativas Antes vs. Después

| Métrica | Antes (Spec 029 inicial) | Después (Refinamiento final) | Variación |
| :--- | :---: | :---: | :---: |
| Bundle inicial JS (`index-*.js`) | `499,15 kB` (`142,59 kB` gz) | **`247,32 kB` (`77,09 kB` gz)** | **−50,5 % raw / −45,9 % gz** |
| Descarga inicial Admin Plus (`index` + `AdminOverview` + `AccountMenu`) | `499,15 kB` (`142,59 kB` gz) | **`339,32 kB` (`98,05 kB` gz)** | **−32,0 % raw / −31,2 % gz** |
| Bundle inicial CSS (`index-*.css`) | `121,47 kB` (`25,27 kB` gz) | **`83,70 kB` (`18,60 kB` gz)** | **−31,1 % raw / −26,4 % gz** |
| Solicitudes `/admin/overview` en 48 transiciones | Múltiples / sin caché | **`1` solicitud** (deduplicada y cacheada por sesión) | **0 duplicadas** |
| Latencia navegación lazy (Playwright) | N/A | Auditoría `~70 ms`, Configuración `~68 ms` | Fluida con skeleton |
| Incidencias visuales (6 resoluciones × 8 secciones) | 42 (línea base) → 0 | **`0`** (`360`, `390`, `768`, `1024`, `1440`, `1920` px) | **Aprobado** |
| Pruebas unitarias Studio (`npm --prefix studio test`) | 40/40 | **41/41** (incluye `PrivateSessionCache`) | **Aprobado** |

### 3. Despliegue exclusivo en Vercel (`https://studio.aforo.tech`)
- **Deployment ID**: `dpl_EdVzdMLyVPJNgtENHLteAK1EWhva` (`READY`, `production`)
- **URL**: `https://aforo-studio-kepqlpl30-cardbell.vercel.app` → alias **`https://studio.aforo.tech`**
- **Rollback**: `dpl_72NhzBhm2QL9yZw2Dg1H6u3uCNKt`
- **Verificación bit-a-bit SHA-256 (local vs. remoto en `https://studio.aforo.tech`)**:
  - `assets/index-BXPyEd1x.js`: `E78CF175767C34D13127AFEC827B4401A49A5EA5885C97D7FC817C2DD37E13A1`
  - `assets/AdminOverview-ndEpIZGU.js`: `83884EDE33126F01F1D796F819A86E4D11CE912455788103A6697292823D94B7`
  - `assets/AdminMetricDrawer-DIxu6_Ye.js`: `DCA94BB42FDA9C3A39155EEB503D210D145D4F2EF65468BF4717DBB8A14A4E8F`
  - `assets/index-_iOSDO9e.css`: `407E93816BE8C74FFF818C153CC9E0C75D1F64408CFA80398AB07812A67686C7`
  - `assets/AdminOverview-CRuWpeZe.css`: `41687E2B7F10BC1DCC6F4CF8EDB0FB53189A751B549F270BF37050AD3D97FEB2`
- **Endpoints reales en producción (Azure API Core `v1.0.7`)**: `/api/v1/catalog/published` → `200`, `/api/v1/studio/admin/overview` (sin sesión) → `401`, `/api/v1/identity/profile` (sin sesión) → `401`.
- **Bloqueador de backend respetado**: API Core no fue promovido por mantenerse abierto el dictamen `CON HALLAZGOS — BLOQUEADO PARA DESPLIEGUE A PRODUCCIÓN` de Spec Kit 028.

## Continuidad · 12 de diciembre de 2026

El bundle público de Studio coincide con el despliegue posterior de la fase 030. La regresión local detectó y corrigió el registro faltante de la migración 017, de la que depende la consulta administrativa. La promoción y verificación autenticada del conjunto quedan pendientes. [Evidencia de continuidad](../030-studio-experience-identity/CIERRE-2026-12-12.md)
