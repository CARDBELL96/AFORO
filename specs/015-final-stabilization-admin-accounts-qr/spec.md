# Especificación 015 · Estabilización final: cuentas directas en Administrador Plus y validación integral de QR

- **Fecha**: 2026-12-02
- **Rama**: `dev`
- **Estado**: Implementado, desplegado y validado en producción.
- **Relación con specs previas**: Complementa `specs/014-academic-unverified-buyer-mode/` (modo académico temporal de compradores) y `specs/012-azure-vercel-cloud/ops.md`.

## 1. Alcance implementado

1. **Creación directa de cuentas desde Administrador Plus (`AFORO Studio` + `API Core`)**:
   - Migración aditiva `014-admin-accounts-and-password-rotation.sql` sobre `identity_users` (`administratively_activated_at`, `must_change_password`, `temporary_password_expires_at`).
   - Endpoints exclusivos de Administrador Plus (`verified_at IS NOT NULL` + `identity_global_administrators`):
     - `POST /api/v1/studio/admin/accounts/create`: crea cuentas `ORGANIZER` o `GATE_OPERATOR` vinculadas a una organización activa, genera contraseña temporal criptográficamente segura (18 caracteres, Argon2id, vigencia 24 h), permite activación administrativa en modo académico **sin marcar `verified_at`**, y exige cambio obligatorio en el primer inicio de sesión.
     - `POST /api/v1/studio/admin/accounts/reset-password`: emite nueva contraseña temporal de 24 h, fuerza `must_change_password = true`, revoca sesiones y protege cuentas de Administrador Plus (`409 PROTECTED_ADMIN`).
     - `POST /api/v1/studio/admin/action` (`revokeSessions` además de `suspendAccount`/`resumeAccount`/etc.).
   - Bloqueo en backend (`403 PASSWORD_CHANGE_REQUIRED`) de cualquier operación hasta completar `POST /api/v1/identity/change-password`.
   - UI en `AdminOverview.tsx` (formulario de creación directa, copia única de credenciales iniciales, listado con estado real de verificación) y flujo de cambio obligatorio en `CoreWorkspace.tsx` (Studio) y `access/src/main.ts` (Access).
   - Cuenta inicial `frank.cardenas.27@unsch.edu.pe` preservada intacta.

2. **Validación integral de códigos QR en AFORO Access y sincronización**:
   - Rechazo explícito en servidor (`422`/`400 INVALID_TICKET`) y cliente (sin abrir enlaces ni almacenar contenido ajeno) de QR de Yape/Plin, URLs, texto arbitrario y tokens falsificados/manipulados.
   - Validación en PostgreSQL mediante operación atómica `INSERT INTO access_admissions(ticket_id) VALUES ($1) ON CONFLICT DO NOTHING`, devolviendo `admittedAt` en primer ingreso y `firstAdmittedAt` + `firstGate` en reescaneos autorizados.
   - Alertas diferenciadas en AFORO Access (verde lima `#D8F36A` / rojo `#FF5538`, iconos, metadatos, tonos diferenciados Web Audio API y cooldown anti-repetición de cámara de 3.5 s).
   - Sincronización post-canje: `/api/v1/tickets/mine` devuelve `admittedAt` y `revoked` para marcar entradas como `Utilizada` en Wallet; `/api/v1/studio/buyers` y `studioPage` devuelven conteo `admitted` para asistencia en Studio; `/api/v1/gate/history` refleja el historial de Access.

3. **Habilitación de Mercado Pago Sandbox en Azure**:
   - `Invoke-AforoAzure.ps1 -EnableMercadoPagoTest` inyecta las credenciales protegidas DPAPI (`AFORO_MERCADO_PAGO_TEST=1`), habilitando `GET /api/v1/payments/mercado-pago` (`enabled: true`) y `POST /api/v1/payments/mercado-pago/start` con redirección oficial Sandbox (`https://www.mercadopago.com.pe/checkout/v1/redirect`).

## 2. Limitaciones y procedimiento de reversión

- El modo académico de compradores (`AFORO_ALLOW_UNVERIFIED_BUYERS=1` / `VITE_AFORO_UNVERIFIED_BUYER_MODE=1`) y la activación administrativa sin correo verificado responden a la restricción actual de Resend con remitente de prueba (`onboarding@resend.dev`).
- **Reversión**: Al verificar un dominio en Resend, redesplegar Azure sin `-AllowUnverifiedBuyers` y AFORO Web sin `-AllowUnverifiedBuyers`. Ninguna cuenta creada durante el modo académico tiene `verified_at` alterado falsamente.


## 3. Cierre adicional: Checkout simulado rediseñado y actualización de fechas (2026-12-02)

- **Checkout de pago simulado** (`frontend/src/pages/CoreCheckout.tsx`, `CoreCheckout.css`, `frontend/src/lib/commerce/simulated-payment.ts`):
  - Formularios diferenciados e iconografía para **Tarjeta** (16 dígitos ficticios sin Luhn, titular, MM/AA vigente, CVV 3 dígitos), **Yape** (celular 9 dígitos + código 6 dígitos) y **Plin** (celular 9 dígitos + código 6 dígitos).
  - Banner permanente `Pago simulado — Sin cobros reales` y advertencia de uso exclusivo de datos ficticios.
  - Ningún dato bancario, CVV, celular ni código se envía al backend, se guarda en storage ni se registra en logs; `/api/v1/payments/demo` recibe únicamente `{ reservationId, method }` con `Idempotency-Key`.
  - Mercado Pago Sandbox se mantiene como sección independiente y activa (`enabled: true`).
- **Actualización de fechas del catálogo** (`frontend/src/data/events.ts`, `specs/003-demo-catalog-visual-refinement/catalog-matrix.md`, `scripts/cloud/Update-AforoEventDates.ps1`):
  - Los 20 eventos académicos fueron reprogramados progresivamente entre `2026-12-18` y `2027-03-12` (todos ≥ 15 de diciembre de 2026), conservando IDs, recintos, sectores, precios, inventarios, compras, boletos y admisiones históricas.
  - Los tokens QR firmados Ed25519 no contienen la fecha del evento, por lo que ninguna entrada previamente emitida resultó invalidada.
- **Respaldo previo**: `production.dump` (`5 556 345 bytes`, SHA-256 `BF296F45E3D944D1348418225428DEDE5247BB6B147212A07412248428823864`).
- **Despliegue afectado**: AFORO Web en Vercel (`dpl_3oMfznmdmr4Y7Z9t7Cuc8nDD1CMi`, `READY`, alias `https://aforo-web-coral.vercel.app`) y actualización SQL idempotente en Neon (`20/20` filas actualizadas).

- **Nota de trazabilidad sobre numeración Spec Kit**: Coexisten dos directorios con prefijo `014` (`specs/014-administration-invitations/` para invitaciones y administración global, y `specs/014-academic-unverified-buyer-mode/` para la excepción temporal de compradores sin verificación de correo). Se conservan ambos nombres sin renombrar para preservar enlaces e historial de entregas académicas.
