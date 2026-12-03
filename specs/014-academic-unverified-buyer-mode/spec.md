# 014 · Modo académico temporal para compradores sin verificación de correo

**Fecha**: 2026-12-02  
**Rama**: `dev`  
**Estado**: Temporal (sujeto a reversión al habilitar dominio verificado en Resend)  
**Alineación**: [Constitution](../../.specify/memory/constitution.md) (Principios I, II, IV y V), [008-identity-authentication](../008-identity-authentication/spec.md), [012-azure-vercel-cloud](../012-azure-vercel-cloud/ops.md).

## 1. Contexto y decisión temporal

En el entorno académico actual, el remitente de Resend (`onboarding@resend.dev`) restringe la entrega de correos de verificación OTP únicamente al correo titular de la cuenta Resend, lo cual impide que evaluadores o compradores externos completen la verificación por código de 6 dígitos en **AFORO Web**.

Para desbloquear la evaluación sin degradar la seguridad de cuentas privilegiadas ni falsificar el estado de verificación:
- Se introduce la variable de entorno **`AFORO_ALLOW_UNVERIFIED_BUYERS`** en API Core (`'0'` por defecto; solo acepta `'0'` o `'1'`).
- Se introduce la variable de construcción **`VITE_AFORO_UNVERIFIED_BUYER_MODE`** en AFORO Web (`'0'` por defecto).
- Cuando está habilitada (`1`), `httpServer` permite operar **exclusivamente al rol comprador (`FAN`)** en cotización, reserva (`hold`), pago simulado / Sandbox de Mercado Pago y consulta de Wallet (`/tickets/mine`) aunque `verified === false`.

## 2. Controles de seguridad preservados (innegociables)

1. **Sin falsificación de estado**: `identity_users.verified_at` permanece `NULL` y `Profile.verified` permanece `false`. La interfaz muestra explícitamente `Sin verificar (modo académico comprador)`.
2. **Aislamiento estricto de privilegios**: Studio (`/api/v1/studio/*`), Access (`/api/v1/gate/*`, `/api/v1/access/validate-entry`), invitaciones organizacionales y Administrador Plus continúan exigiendo `verified === true` y `verified_at IS NOT NULL` en aplicación y SQL (`403 EMAIL_NOT_VERIFIED`).
3. **Sin recuperación ni vinculación de correos no verificados**: `POST /api/v1/identity/forgot-password` sigue rechazando cuentas con `verified === false`, impidiendo recuperar o apropiarse de cuentas sin demostrar titularidad del correo.
4. **Higiene intacta**: Contraseñas mínimas de 12 caracteres (Argon2id), cookies `HttpOnly; SameSite=Lax; Secure`, rate limiting por IP y correo (`identity_limits`) e integración completa con Resend se conservan sin cambios.
5. **UX honesta en AFORO Web**: En modo académico temporal, el registro inicia sesión automáticamente como comprador y evita pedir códigos OTP que no pueden entregarse, manteniendo `/cuenta/verificar` intacto para cuando se reactive la verificación obligatoria.

## 3. Riesgos conocidos

- **Registro con correos de terceros sin confirmar titularidad**: Un usuario podría registrar una dirección ajena en AFORO Web como comprador (`FAN`). Mitigación: no puede recuperar contraseña, no puede escalar a Studio/Access/Administrador Plus, no recibe privilegios organizacionales y el límite de tasa sigue activo.
- **Acumulación de cuentas de prueba no verificadas**: Mitigación: todas las cuentas creadas sin verificación son identificables mediante `verified_at IS NULL` para limpieza posterior al periodo académico.

## 4. Procedimiento de reversión (cuando se verifique un dominio propio en Resend)

1. Configurar `AFORO_MAIL_FROM` con un remitente de dominio verificado en Resend (`Set-AforoCloudSecret.ps1 -Name AFORO_MAIL_FROM -ProductionMail`) y validar con `Test-AforoResend.ps1`.
2. Actualizar Azure Container Apps sin `-AllowUnverifiedBuyers` (fijando `AFORO_ALLOW_UNVERIFIED_BUYERS=0`).
3. Recompilar y publicar AFORO Web con `Stage-AforoVercel.ps1` (sin `-AllowUnverifiedBuyers`, fijando `VITE_AFORO_UNVERIFIED_BUYER_MODE=0`) y `Publish-AforoVercel.ps1 -Clients @('web') -Publish`.
4. Verificar que un comprador con `verified === false` vuelve a recibir `HTTP 403 EMAIL_NOT_VERIFIED` en `/api/v1/reservations/quote` y `/api/v1/tickets/mine`.
