# Plan y Tareas · 015 Estabilización final para entrega

- [x] T001 Migración aditiva `014-admin-accounts-and-password-rotation.sql` registrada en `backend/src/db/deploy.ts`.
- [x] T002 Endpoints y lógica de creación directa de cuentas, contraseña temporal con expiración 24 h, revocación de sesiones y bloqueo `403 PASSWORD_CHANGE_REQUIRED` en `identity`, `http.ts` y `studio-http.ts`.
- [x] T003 UI de creación directa y copia única de credenciales en `studio/src/pages/AdminOverview.tsx` y cambio obligatorio de contraseña en Studio (`CoreWorkspace.tsx`) y Access (`access/src/main.ts`).
- [x] T004 Refuerzo integral de validación QR en `tickets`, `access`, `studio-http.ts` y `access/src/` (rechazo de Yape/Plin, URLs, texto libre y falsificados; alertas diferenciadas visuales y sonoras; `firstAdmittedAt`/`firstGate`; sincronización Wallet `admittedAt` y Studio `admitted`).
- [x] T005 Pruebas locales y compilación de los 4 paquetes (`Web 77/77`, `Studio 33/33`, `Access 5/5`, `API Core 8/8 suites · 23/23`).
- [x] T006 Respaldo verificable de Neon (`production.dump`, 5 552 678 bytes, SHA-256 verificado), aplicación de migración `014`, publicación `v1.0.5` en GHCR y despliegue en Azure (con Mercado Pago Sandbox y modo académico) y Vercel (Web, Studio, Access).
- [x] T007 Validación E2E en producción (registro/login comprador, aislamiento 403, creación organizador/operador en Administrador Plus, cambio obligatorio de contraseña, Mercado Pago Sandbox start, rechazos QR Yape/URL/texto/falsificado/otro evento/otro sector, escaneo concurrente 2 operadores = 1 admitido / 1 denegado, reescaneo segundo dispositivo con hora/puerta, sincronización Wallet y Access).
