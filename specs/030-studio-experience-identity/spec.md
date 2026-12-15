# Spec Kit 030 — Studio Experience & Identity Management

- **Estado**: **Promovido y verificado en producción** (`AFORO API Core v1.0.8` en GHCR/Azure, migración `017` en Neon `production`, `AFORO Web` y `AFORO Studio` publicados en Vercel y verificados extremo a extremo con `AFORO Access`)
- **Fecha**: 2026-12-11
- **Rama**: `dev`
- **Arquitectura preservada**: Monolito Modular (ADR-001), Arquitectura Hexagonal (ADR-002), persistencia autoritativa en PostgreSQL 16 (ADR-003), cambios íntegros de Spec Kit 028 y 029.

---

## A. Experiencia posterior a la autenticación
- **Hub personalizado de organizaciones** ([CoreWorkspace.tsx](../../studio/src/CoreWorkspace.tsx), [workspace.css](../../studio/src/workspace.css)): Reemplaza la vista tipo formulario por un espacio de trabajo Carbon/Coral (y acento Lime para Administrador Plus) con cabecera `aforo STUDIO`, avatar/perfil superior, bienvenida personalizada `"Bienvenido, {firstName}."` y tarjetas limpias sin UUIDs técnicos.
- **Eliminación de nombres hardcodeados**: Se eliminó `"Astrid"` / `"Astrid Ramon"` de [data.ts](../../studio/src/data.ts) y [Dashboard.tsx](../../studio/src/pages/Dashboard.tsx); el saludo utiliza exclusivamente el perfil autenticado.
- **Recordatorio seguro de última organización**: Guarda `aforo-studio-last-org:<email>` y **revalida membresía y rol `ORGANIZER`** contra la respuesta en vivo del servidor antes de destacar/priorizar la tarjeta (`Último espacio utilizado`), sin auto-abrir sin revalidación.
- **Recibimiento diferenciado**: Organizador (identidad Coral + tarjetas de espacio de trabajo) vs. Administrador Plus (píldora Lime + acceso directo *Volver a Administrador Plus*).

## B. Gestión profesional de usuarios (Identity unificado)
- **Migración aditiva** ([017-identity-staff-profile.sql](../../backend/migrations/017-identity-staff-profile.sql)): Reutiliza `identity_users` agregando 5 columnas opcionales (`first_name`, `last_name`, `document_type`, `document_number`, `job_title`) con restricciones `CHECK` y par `identity_users_document_pair_check`. Compatible 100 % con cuentas antiguas; cero documentos inventados.
- **Privacidad y minimización**:
  - Documento opcional (`DNI` 8 dígitos, `CE`, `PASAPORTE`, `OTRO`).
  - `globalOverview` en [organizations.ts](../../backend/src/modules/identity/infrastructure/organizations.ts) proyecta únicamente `documentNumberMasked` (`****` + últimos 4 dígitos) y `hasDocument`; nunca expone el número completo en listados, logs ni `identity_global_audit`.
  - `deleteManagedAccount` aplica baja lógica limpiando PII (`first_name`, `last_name`, `job_title`, `document_type`, `document_number`, `phone`, `avatar`) y revocando sesiones, retos, membresías y asignaciones Access.
- **Interfaz administrativa** ([AdminOverview.tsx](../../studio/src/pages/AdminOverview.tsx)): Formularios seccionados (*Información personal*, *Información laboral*, *Seguridad de la cuenta*) para alta y edición de cuentas Studio/Access, ficha de detalle con documento enmascarado y gestión integrada de eventos/puertas para Access.

## C. Sistema global de navegación, carga y caché
- **Barra de progreso real** ([StudioProgressBar.tsx](../../studio/src/components/StudioProgressBar.tsx)): Coral en espacio de organizadores y Lime en Administrador Plus, vinculada únicamente a operaciones reales (`loading`, `busy`, `saving`, `refreshingWorkspace`), sin retrasos artificiales.
- **Skeletons por vista** ([StudioSectionSkeleton.tsx](../../studio/src/components/StudioSectionSkeleton.tsx)) y **lazy loading completo** en [App.tsx](../../studio/src/App.tsx), [CoreWorkspace.tsx](../../studio/src/CoreWorkspace.tsx) y [AdminOverview.tsx](../../studio/src/pages/AdminOverview.tsx) (`App.js` pasó de `157,97 kB` a `53,65 kB` al dividir `SalesAnalytics`, `Builder`, `VenueDesigner`, `TeamManagement`, `OrganizationSettings`, `ConnectedOperations`, `Events` y `EventDetail` en chunks independientes).
- **Caché privada de sesión** ([admin-cache.ts](../../studio/src/lib/admin-cache.ts)): `PrivateSessionCache` en memoria aislada por usuario/organización/rol, TTL 30 s, contador `epoch` anti-carrera, deduplicación, cancelación por `AbortController` y limpieza total en `signOut`, `401`, `login` y cambio de contraseña.

## D. Regresión de los 4 componentes y Playwright
- **AFORO Web (`npm run check`)**: **86/86** pruebas aprobadas, `tsc --noEmit`, `vite build` y `check:metadata`.
- **AFORO Studio (`npm --prefix studio test`)**: **42/42** pruebas aprobadas + `tsc -b && vite build`.
- **AFORO Access (`npm run check:access`)**: **5/5** pruebas aprobadas + `tsc` + `vite build`.
- **API Core (`npm --prefix backend run build`)**: `tsc` sin errores.
- **Playwright (6 resoluciones: `360`, `390`, `768`, `1024`, `1440`, `1920` px)**: **0 incidencias**, `csvVerified: true`, `modalsVerified: true`, `interactiveMetricsVerified: true`, `overviewApiRequests: 1`.
- *Transparencia*: Docker Desktop continuó detenido en el host local (`dockerDesktopLinuxEngine` no disponible), por lo que la prueba de integración local de migración `017` contra PostgreSQL 16 + Redis 7.4 queda documentada como prerrequisito antes de promover API Core a Azure.


## E. Despliegue Verificado en Producción (`https://studio.aforo.tech`)
- **Alcance publicado**: Exclusivamente **AFORO Studio** (`cardbell/aforo-studio`). API Core en Azure (`v1.0.7`) y migración `017` en Neon permanecen sin promover hasta ejecutar respaldo Neon (`MIGRATION-017-ROLLBACK.md`) y prueba local de migración con Docker Desktop (PostgreSQL 16 + Redis 7.4).
- **Deployment ID**: `dpl_8oKUuizCze71aBs4j821aBdnS6c6` (`READY`, `production`)
- **URL**: `https://aforo-studio-lqam3raxd-cardbell.vercel.app` → alias **`https://studio.aforo.tech`**
- **Rollback**: `dpl_EdVzdMLyVPJNgtENHLteAK1EWhva`
- **Verificación bit-a-bit SHA-256 (local vs. remoto en `https://studio.aforo.tech`)**:
  - `assets/index-Cqf1DLNo.js`: `DFEF03B607993D8EBE32D2C0D0E5F5C038FA73EF5D8DAF3F2B578707205E6994`
  - `assets/AdminOverview-Dzg-Fp9l.js`: `4A0C1890E4F249A93541969549FA0857C43A09D834B9D61A690CAC90C0A9BEFA`
  - `assets/App-BiaDPGZU.js`: `99E72A6F48F12DA44F465BFE8A7DEF01AFDC79884DCD9F55EE05358EA43B096E`
  - `assets/index-BnPzYbQh.css`: `5D9AC870314BA8E784EC1711B95737DF3347197401932E6362BA95ECEF5E3BC4`
  - `assets/AdminOverview-C6xohN07.css`: `534C47E93F00FEAE3EE888A28F9B09446FCA60E99C91D0EF29C6FCC85839BA9E`
- **Endpoints vía proxy `https://studio.aforo.tech/api/v1/*`**: `/catalog/published` → `200`, `/studio/admin/overview` (sin sesión) → `401`, `/identity/profile` (sin sesión) → `401`.

## F. Continuidad · 12 de diciembre de 2026

- [x] Registrar la migración 017 en el ejecutor y ejecutar la suite de integración local.
- [x] Comprobar la publicación previa de Studio y el catálogo público servido.
- [x] Completar los recorridos autenticados de tarjeta y Yape DEMO en local.
- [x] Promover y verificar el conjunto autenticado en producción tras cumplir los prerrequisitos (`SEC-028-01..04` **`APROBADO`**, respaldo Neon restaurado en aislamiento `--network none`, migración `017` aplicada, `API Core v1.0.8`, invalidación segura Redis, Vercel `aforo-web` `dpl_9DHADoJjZF2RuaSYVFZtzYBubDge` y `aforo-studio` `dpl_BwTZ3tzFXkkb4P7KNGQdZjNxdw2c`, verificación E2E autenticada en `aforo.tech`, `studio.aforo.tech` y `access.aforo.tech`).

Los resultados, huellas, evidencias y rollback quedan registrados en el [registro de cierre](CIERRE-2026-12-12.md).
