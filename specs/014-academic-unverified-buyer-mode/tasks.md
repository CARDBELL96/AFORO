# Tareas · 014 Modo académico temporal para compradores

- [x] T001 Implementar `AFORO_ALLOW_UNVERIFIED_BUYERS` (deshabilitada por defecto) en `backend/src/config.ts` y `backend/src/http.ts` exclusivamente para rol `FAN`.
- [x] T002 Adaptar `frontend/` (`core-client.ts`, `session.tsx`, `Account.tsx`, `CoreCheckout.tsx`, `PurchaseHistory.tsx`, `store.tsx`) mediante `VITE_AFORO_UNVERIFIED_BUYER_MODE` (deshabilitada por defecto).
- [x] T003 Añadir pruebas unitarias en `backend/tests/identity.test.cjs` y `frontend/src/lib/identity/session.test.ts`.
- [x] T004 Ejecutar suites de pruebas y compilaciones (`backend` 8 suites / 23 pruebas ejecutadas sin fallos + `npm run check` 77/77 pruebas, Vite build y metadata).
- [x] T005 Aplicar migración pendiente `013-mercado-pago-test` en Neon (20 eventos preservados), construir y publicar imagen `ghcr.io/cardbell96/aforo-api-core:v1.0.4` (`sha256:ade7f1d2d0723cfc417f80ce3b719ce0b676f7fe12a05d935125b50db1f2fbf2`) en GHCR.
- [x] T006 Actualizar Azure Container Apps (`aforo-api-core--latest`, `AFORO_ALLOW_UNVERIFIED_BUYERS=1`) y desplegar únicamente AFORO Web en Vercel (`dpl_Ea9ofk32mMEz6HnHE6M3bMUSBKqA`, `VITE_AFORO_UNVERIFIED_BUYER_MODE=1`).
- [x] T007 Validar en producción registro (`202`), login y perfil (`verified: false`, `role: FAN`), bloqueo `403 EMAIL_NOT_VERIFIED` en Studio/Access/Administrador Plus, `forgot-password`, flujo de compra simulada (`/payments/demo`), Wallet (`/tickets/mine`), admisión QR y rechazo de reescaneo en Access (`admitted: true` -> `admitted: false`), y UI de `/cuenta/registro`.
