# Plan técnico · 014 Modo académico temporal para compradores

1. **Backend (`backend/src/config.ts`, `backend/src/http.ts`, `backend/.env.example`)**:
   - Añadir validación estricta de `AFORO_ALLOW_UNVERIFIED_BUYERS` (`0` | `1`, defecto `false`).
   - En `authorize(req, role)`, permitir `!profile.verified` únicamente cuando `role === 'FAN' && policy.allowUnverifiedBuyers === true`.
   - Mantener sin alteración `studio-http.ts`, `organizations.ts`, `accounts.ts` (registro con `verified: false`, `forgot` solo para `verified: true`, Resend intacto).
   - Añadir pruebas en `backend/tests/identity.test.cjs` validando defecto cerrado, acceso `FAN` en modo académico y bloqueo `403` para Studio, Access y roles privilegiados.
2. **Frontend Web (`frontend/src/`)**:
   - Añadir `unverifiedBuyerMode` en `core-client.ts` (`VITE_AFORO_UNVERIFIED_BUYER_MODE === '1'`).
   - Exportar `canOperateAsBuyer(profile)` en `session.tsx` y aplicarlo en `Account.tsx`, `CoreCheckout.tsx`, `PurchaseHistory.tsx` y `store.tsx`.
   - Añadir pruebas unitarias en `frontend/src/lib/identity/session.test.ts`.
3. **Scripts de despliegue (`scripts/cloud/Invoke-AforoAzure.ps1`, `Stage-AforoVercel.ps1`)**:
   - Exponer switch opt-in `-AllowUnverifiedBuyers` (deshabilitado por defecto) y preservar `AFORO_STUDIO_ORIGIN`.
4. **Migración y despliegue**:
   - Aplicar migración pendiente `013-mercado-pago-test.sql` en Neon production.
   - Construir y publicar imagen `ghcr.io/cardbell96/aforo-api-core:v1.0.3` (verificando tag disponible), actualizar Azure Container Apps con `-AllowUnverifiedBuyers` y desplegar únicamente `aforo-web` en Vercel con `-AllowUnverifiedBuyers`.
   - Validar en producción: registro de comprador sin verificación, inicio de sesión, compra demo/Sandbox, Wallet, bloqueo en Studio/Access para la cuenta no verificada y admisión QR en Access con operador verificado.
