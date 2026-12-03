# Identity local y configuración para Railway

## Laboratorio local

Usa PostgreSQL de laboratorio, el usuario de la guía del Sprint 2 y Node 22. Redis conserva la función auxiliar de catálogo.

```powershell
npm ci --prefix backend
npm ci --prefix frontend
$env:DATABASE_URL = 'postgresql://aforo@127.0.0.1:55432/aforo_test'
$env:AFORO_JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$env:AFORO_IDENTITY_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$env:AFORO_IDENTITY_ENABLED = '1'
$env:AFORO_WEB_ORIGIN = 'http://127.0.0.1:4182'
$env:AFORO_MAIL_OUTBOX = Join-Path $env:TEMP ('aforo-mail-'+[guid]::NewGuid().ToString('N')+'.jsonl')
$env:AFORO_SEED_DEMO = '1'
$env:PORT = '4311'
npm --prefix backend run build:deploy
npm --prefix backend run db:deploy
npm --prefix backend start
```

En otra terminal:

```powershell
$env:VITE_AFORO_CORE = '1'
$env:AFORO_DEV_API_TARGET = 'http://127.0.0.1:4311'
npm --prefix frontend run dev -- --host 127.0.0.1 --port 4182 --strictPort
```

Visita `/cuenta/registro` y consulta el buzón local para obtener el OTP o enlace. Usa datos ficticios. Este archivo contiene material de un solo uso. Consérvalo fuera de Git y elimínalo al finalizar el laboratorio. Usa siempre `127.0.0.1` tanto para abrir Web como en `AFORO_WEB_ORIGIN`. `/docs` en el puerto 4311 sirve Swagger.

Tras iniciar ambos procesos, ejecuta `node backend/scripts/check-identity.cjs http://127.0.0.1:4311 http://127.0.0.1:4182` desde la raíz. Comprueba el contrato y envía un cuerpo vacío. Un API operativo debe responder 400 `INVALID_INPUT` directamente y a través del proxy. El 404 de una API antigua y el 503 de una API nueva con Identity deshabilitado se distinguen por contrato y código HTTP.

Para repetir las capturas, con API y Web activos en una base de ensayo, ejecuta `node specs/008-identity-authentication/refinement/browser.cjs` desde la raíz y proporciona la misma variable `AFORO_MAIL_OUTBOX`. Usa Playwright disponible localmente o indica su módulo con `AFORO_PLAYWRIGHT_MODULE`. `AFORO_BROWSER_EXECUTABLE` permite elegir Chrome y `AFORO_BROWSER_WEB` cambiar el origen del laboratorio. El ensayo emite un pase con datos ficticios. Las capturas de la implementación original se conservan en `evidence/`.

Para la continuidad de compra, ejecuta el recorrido vigente descrito en el [informe contextual](continuity/report.md). Usa los contratos, el panel y el encadenamiento Studio → Web → Wallet → Access actuales.

Para el flujo histórico de compra integrada usa `AFORO_DEMO_AUTH=1` en la API y `VITE_AFORO_CORE=1`, `VITE_AFORO_IDENTITY=0` en Web. Para la demostración totalmente local basta dejar `VITE_AFORO_CORE` desactivado. La sesión DEMO de operador requiere `AFORO_OPERATOR_KEY`.

## Railway y Resend

| Variable | Configuración |
|---|---|
| `DATABASE_URL`, `REDIS_URL` | Referencias privadas de PostgreSQL y Redis de 007. Redis es opcional para Identity. |
| `AFORO_JWT_SECRET` | Secreto histórico de al menos 32 bytes. |
| `AFORO_IDENTITY_SECRET` | Secreto distinto de al menos 32 bytes. La rotación invalida cookies, OTP y enlaces activos. |
| `AFORO_IDENTITY_ENABLED` | `1` exige configuración del servicio de cuenta al arrancar. |
| `AFORO_WEB_ORIGIN` | Origen público HTTPS exacto de Web. |
| `AFORO_CORS_ORIGINS` | Incluye el origen exacto de Web. La respuesta permite credenciales solo para orígenes autorizados. |
| `RESEND_API_KEY` | Clave autorizada con permiso de envío. Guardar en Railway. |
| `AFORO_MAIL_FROM` | Remitente de un dominio verificado en Resend. |
| `AFORO_MAIL_OUTBOX` | Dirección de archivo exclusiva del laboratorio local. En producción se usa Resend. |
| `AFORO_DEMO_AUTH`, `AFORO_OPERATOR_KEY` | Habilitar DEMO únicamente en un entorno académico explícito. Clave distinta y de al menos 24 bytes para operador cuando se habilita en producción. |
| `VITE_AFORO_CORE` | `1` para compra integrada. Identity se activa por defecto en ese modo. |
| `VITE_AFORO_API_ORIGIN` | Origen HTTPS público de API Core o ausente si Web reenvía `/api/v1` en el mismo origen. |
| `AFORO_DEV_API_TARGET` | Destino local del proxy Vite. Se usa en desarrollo. El valor por compatibilidad es `http://127.0.0.1:4310`. Configura 4311 cuando uses el arranque con Identity. |

1. Revisa el despliegue 007 y toma una copia de seguridad. La imagen incluye la migración 002 y el comando de predeploy versionado de 007 la aplica de forma aditiva.
2. Verifica un dominio autorizado en Resend y configura DNS y remitente. Configura los secretos en el servicio backend.
3. Usa HTTPS y dominios del mismo sitio registrable, por ejemplo `web.example.test` y `api.example.test`, o un proxy HTTPS del mismo origen que conserve cookies. Un hosting Web y un dominio Railway de sitios distintos no comparten la cookie SameSite=Lax en fetch.
4. En un entorno autorizado verifica entrega de OTP y recuperación con una cuenta controlada, revocación, CORS, cookie Secure y aislamiento de Wallet. Configura los límites del proxy si los visitantes comparten IP de entrada.

[Fase Railway 007](../007-railway-cloud/railway.md) · [API oficial de correo de Resend](https://resend.com/docs/api-reference/emails/send-email).
