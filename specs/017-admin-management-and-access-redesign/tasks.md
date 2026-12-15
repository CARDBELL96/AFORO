# Tareas 017 — Gestión Administrativa Completa y Rediseño de AFORO Access

- [x] **T01** — Crear migración `backend/migrations/015-lifecycle-and-admin-management.sql` (`catalog_studio_events.lifecycle_status/archived_at/cancelled_at`, `identity_users.deleted_at`) y registrarla en `backend/src/db/deploy.ts`.
- [x] **T02** — Implementar en backend edición de cuentas, baja lógica segura con protección del último Administrador Plus y último propietario, análisis de impacto y eliminación segura de organizaciones, y asignación/revocación administrativa de puertas.
- [x] **T03** — Implementar ciclo de vida de eventos (`archive`, `restore`, `cancel`, `delete` con `409 EVENT_HAS_HISTORY`) y filtrar el catálogo público a `lifecycle_status = 'active'`.
- [x] **T04** — Omitir entregas Resend para dominios `.example` y conservar el flujo de contraseña provisional (24 h, un solo uso, cambio obligatorio, auditoría sin clave).
- [x] **T05** — Rediseñar **Cuentas Access**, menús contextuales, modales de edición/eliminación/asignaciones/impacto y toast accesible en AFORO Studio (`AdminOverview.tsx`, `admin-helpers.ts`, `admin-plus.css`, `CoreWorkspace.tsx`, `App.tsx`, `core.ts`, `models.ts`).
- [x] **T06** — Rediseñar AFORO Access (`access/src/main.ts`, `access/src/style.css`): estado vacío sin selectores rotos, tarjetas interactivas de eventos asignados, sincronización automática en `focus`/`visibilitychange` y aviso de recuperación.
- [x] **T07** — Ejecutar todas las pruebas automatizadas incluyendo integración PostgreSQL 16 + Redis 7.4:
  - API Core: **9/9 suites, 39/39 pruebas aprobadas, 0 omitidas, 0 fallidas** (`76.51 %` cobertura de sentencias).
  - AFORO Web (`npm run check`): **81/81 pruebas aprobadas** + `tsc --noEmit` + Vite + `check:metadata`.
  - AFORO Studio: **38/38 pruebas aprobadas** + `tsc -b` + Vite.
  - AFORO Access: **5/5 pruebas aprobadas** + Vite.
- [x] **T08** — Tomar respaldo verificable de Neon (`5,558,705 bytes`, SHA-256 `F0916FEF841EB761C96A50A98243496DEA67AF918762E17642451964CA6601B0`) y aplicar migración `015` en Neon producción (31 tablas, 20 eventos preservados).
- [x] **T09** — Publicar imagen API Core `v1.0.6` (`sha256:c75a413864cc8ef7f0f78052069c25f1da38f39ca025331b1962c405ac1ea847`) en GHCR y desplegar en Azure Container Apps.
- [x] **T10** — Desplegar únicamente `aforo-studio` (`dpl_5yQPprPJgEqUZpumxV96S2K5RNv9`) y `aforo-access` (`dpl_vVozogYDWXSdkgkZHzw3HtyZ5Pgo`) en Vercel.
- [x] **T11** — Validar en producción (`Test-AforoCloud.ps1` + flujos de organizador y operador) y capturar evidencias visuales en escritorio, tablet y móvil.
- [x] **T12** — Registrar despliegue y trazabilidad en Spec Kit (`specs/017-admin-management-and-access-redesign/` y `specs/012-azure-vercel-cloud/ops.md`).

- [x] **T13** — Verificar alias de producción, destino de Vercel, hashes públicos de JS/CSS y digest de Azure ante el reporte de interfaz anterior. Evidencia en [operaciones 012](../012-azure-vercel-cloud/ops.md#verificación-posterior-de-dominios-públicos-2026-12-03).
- [ ] **T14** — Reproducir el reporte visual con sesión de Administrador Plus en el dominio público y verificar las operaciones protegidas con sesión autorizada.

## Estabilización de interfaces

- [x] **T15** — Corregir la referencia al formulario tras el await y actualizar puestos y contadores con el identificador retornado.
- [x] **T16** — Contener tablas y acciones, compactar Administrador Plus y pulir los estados de Access.
- [x] **T17** — Verificar el caso reportado en solo lectura y la regresión de doble envío y canje en el laboratorio.
- [x] **T18** — Comprobar los siete tamaños con Playwright y preservar 179 pruebas de la suite base.
- [ ] **T19** — Completar la revisión interactiva de Administrador Plus en el dominio público con una sesión vigente.
- [x] **T20** — Publicar Studio y Access y comparar los hashes de JavaScript y CSS en los dos alias. [Evidencia de estabilización](estabilizacion.md).

- [x] **T21** — Simplificar directorios y añadir fichas reutilizables de cuenta, organización y auditoría, con operaciones existentes.
- [x] **T22** — Verificar fichas, teclado y regresión de asignación en el entorno autenticado de pruebas.
- [x] **T23** — Publicar únicamente Studio y verificar alias y hashes de los bundles.
- [ ] **T24** — Verificar el Directorio y las fichas de Administrador Plus en el dominio público con una sesión administrativa vigente.
