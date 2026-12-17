# Plan Operativo — Fase 046

- **Principios I–V (Constitution)**: preservados sin cambios en código fuente, arquitectura hexagonal, contratos ni base de datos.
- **Mecanismos reutilizados**:
  1. Consola **Administrador Plus** en `https://studio.aforo.tech` (`apps/studio/src/pages/AdminOverview.tsx`).
  2. Casos de uso `Organizations.create`, `Organizations.createManagedAccount` y `Organizations.administer` (`grantAdmin`, `revokeAdmin`, `revokeSessions`, `suspendAccount`, `deleteManagedAccount`, `deleteOrganization`).
- **Entregable**: guía paso a paso en [`procedimiento-admin-evaluador.md`](procedimiento-admin-evaluador.md).
