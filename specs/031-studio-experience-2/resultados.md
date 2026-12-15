# Resultados y Evidencias — Spec Kit 031 (AFORO Studio Experience 2.0)

- **Fecha de cierre**: 2026-12-14
- **Rama**: `dev` (sin commit, push ni merge, según instrucción)
- **Despliegue productivo Studio**: `dpl_DrzydUqzbeNVPUZmMJM2ECt85yTB` (`READY`, `production`)
- **Dominio verificado**: `https://studio.aforo.tech`
- **API Core productiva**: `v1.0.8` (sin cambios ni redespliegue requeridos)

---

## 1. Diagnóstico Real de Catálogo y Organizaciones (Neon `production`)

| Organización | ID | Estado | Eventos publicados | Miembros asignados |
| --- | --- | --- | ---: | ---: |
| `AFORO · Catálogo académico nacional` | `02300000-0000-4000-8000-000000000001` | Activa | 180 (`demo: true`) | 0 |
| `AFORO Demo Académico` | `3a62db8d-b32e-46a1-b07c-1a727cf71a6a` | Activa | 20 | 6 (incl. Carlos Mendeez `ORGANIZER`) |
| `EPIS` (x2) | `ca5e3c4e-...`, `cc6bb0cf-...` | Suspendida | 0 | 1 |
| **Total catálogo público (`/api/v1/catalog/published`)** | — | Activo | **200** | — |

- Se preservó estrictamente el aislamiento entre organizaciones: los organizadores ordinarios siguen viendo únicamente los eventos de su organización activa (`20` en `AFORO Demo Académico`).
- Se incorporó la sección **Eventos globales** en **Administrador Plus** (`studio/src/pages/AdminOverview.tsx`) con filtro por organización, estado, búsqueda y paginación real.

---

## 2. Verificación de Calidad y Pruebas Automatizadas

- **Pruebas unitarias Studio (`npm --prefix studio test`)**: **46 / 46 aprobadas** (`0` fallos), incluyendo 4 pruebas nuevas de Spec Kit 031 en `studio/tests/experience2.test.mjs`.
- **Compilación (`tsc -b && vite build`)**: limpia, `0` errores.

---

## 3. Métricas Comparativas Antes vs. Después (Playwright en `https://studio.aforo.tech` contra API Core real `v1.0.8`)

| Métrica | Antes (`studio.aforo.tech`) | Después (`dpl_DrzydUqzbeNVPUZmMJM2ECt85yTB`) |
| --- | ---: | ---: |
| `overflowX` en `360 px` (Ventas) | 108 px | **0 px** |
| `overflowX` en `390 px` (Ventas) | 108 px | **0 px** |
| `overflowX` en `768 / 1024 / 1440 / 1920 px` | 0 px | **0 px** |
| Ancho máx. miniatura Ranking Eventos (`1920 px`) | 712 px | **44 px** |
| Ancho máx. miniatura Ranking Eventos (`1440 px`) | 545 px | **44 px** |
| Ancho máx. miniatura Ranking Eventos (`360 px`) | 302 px | **40 px** |
| Tiempo de carga inicial en frío (`coldLoadMs`) | 1888 ms | **1764 ms** |
| Navegación caliente (`eventos` / `crear` / `ventas`) | 826 / 714 / 907 ms | **816 / 705 / 908 ms** |
| Descarga inicial transferida | 206 843 B | 209 624 B (+2.7 KB) |
| CLS acumulado | 0.4756 | **0.3534** (-25.7 %) |
| Solicitudes GET duplicadas a API Core | 0 | **0** |
| Recuperación de borrador local (`draftRecovered`) | true | **true** |
| Soporte `prefers-reduced-motion` | true | **true** |
| Errores de ejecución de página (`pageErrors`) | 0 | **0** |

> Nota sobre `consoleErrors`: las 2 respuestas HTTP `401`/`403` observadas corresponden al sondeo inicial de sesión sin cookie antes del login y al sondeo de permisos globales de una cuenta de organizador estándar (comportamiento esperado de aislamiento RBAC).

---

## 4. Hashes SHA-256 Verificados Bit a Bit en `https://studio.aforo.tech`

| Bundle | Tamaño (B) | SHA-256 (local = producción) |
| --- | ---: | --- |
| `index-CLszZbPv.js` | 260 748 | `58e0d3b5c554d62b2acd7e2f417f41f1e9edadc378f958318c54783cf45be261` |
| `index-BT46IUSe.css` | 107 377 | `5493eb6b6445fe0f578a8be2effbd4207a2ad10b6593bea637a5d1ab337f3839` |
| `App-CRNw3wv5.js` | 56 026 | `e7074bae172805c620cbcbf12f4e3b6db047840e1d74b69409c27cec36857eb9` |
| `Events-BGAFtdmK.js` | 10 477 | `327281e903bd911f0ada4713d2413bcfc237e40fd8e01fc12df319c5fe01e867` |
| `Builder-cWF5lnIl.js` | 35 863 | `e6fa5776a3fdeb71c713e4c4c1ed896a7281b1f79eb0ae589b1d599888a06913` |
| `SalesAnalytics-Buowb-hM.js` | 34 034 | `e7f464e7821997772fdb6099484600e4a2405dbdd174f29c0980785300f0866e` |
| `AdminOverview-DnlM2vY6.js` | 90 030 | `dac586a87152d0a16689b372bd850d764991aec8322591e418be2eb0670bce85` |

---

## 5. Evidencias Visuales Generadas

- **Antes**: `specs/031-studio-experience-2/evidencias/antes/` (`report.json`, `events-1440.png`, `create-chooser-1440.png`, `sales-1440.png`, `sales-360..1920.png`, `events-360..1920.png`).
- **Después (inspeccionadas visualmente)**: `specs/031-studio-experience-2/evidencias/despues/` (`report.json`, `events-1440.png`, `create-chooser-1440.png`, `create-steps-1440.png`, `sales-1440.png`, `sales-kpi-drawer-1440.png`, `sales-ranking-1440.png`, `sales-360..1920.png`, `events-360..1920.png`).
