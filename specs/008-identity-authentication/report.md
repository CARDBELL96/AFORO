# Entrega · Fase 008

26 de noviembre de 2026 · Rama dev · [Especificación](spec.md) · [Plan](plan.md) · [Tareas](tasks.md)

El [informe de refinamiento](refinement/report.md) añade el diagnóstico del proceso local, el flujo validado y las capturas actualizadas sin sustituir estas evidencias.

## Alcance implementado

AFORO Web conserva Home y catálogo públicos. Cuenta abre un flujo editorial con inicio de sesión, registro, verificación, recuperación, restablecimiento y perfil. Guardar un evento, abrir Wallet o confirmar una reserva pide la cuenta según corresponda. Volver al checkout conserva evento, sector y cantidad. El reloj comienza con la respuesta de reserva de API Core.

Identity guarda cuentas, sesiones revocables, desafíos, límites y auditoría en PostgreSQL. Argon2id protege contraseñas. La cuenta verificada usa su UUID como comprador en la reserva y pago simulado. Wallet consulta los pases de esa cuenta a Tickets. El navegador conserva los QR de cuenta en memoria al mostrarlos y la API mantiene la versión persistida. La opción local DEMO sigue disponible con configuración explícita.

| Endpoint | Requisito | Evidencia |
|---|---|---|
| `POST /api/v1/identity/register` y `/login` | I01, I04 | Alta genérica, rol FAN, credenciales, Argon2id y cookie. |
| `GET /api/v1/identity/profile`, `POST /renew`, `POST /logout` | I01 | Identidad de cookie, rotación y revocación. |
| `POST /api/v1/identity/verify-email` y `/resend-verification` | I02 | Sesión del mismo correo, código vencido o incorrecto, cinco intentos, reenvío y consumo. |
| `POST /api/v1/identity/forgot-password` y `/reset-password` | I02, I04 | Respuesta genérica, vencimiento, un solo uso y revocación de sesiones. |
| `GET /api/v1/tickets/mine` | I03 | Sesión verificada, dueño del boleto y pruebas cruzadas con otra cuenta. |
| `POST /api/v1/reservations/hold` y `/payments/demo` | I03, I05 | Rechazo de cuenta sin verificar, inventario y cuota, pago y emisión idempotentes. |

[Contrato OpenAPI](evidence/openapi.json) · [Pruebas Identity](../../backend/tests/identity.test.cjs) · [Pruebas de navegación](../../frontend/src/lib/identity/context.test.ts) · [Escenario Chrome](browser.cjs).

## Validación local

| Comprobación | Resultado |
|---|---|
| Jest en PostgreSQL 16.15 y Redis 7.4.11 | 21 de 21 en cinco suites, 88,94 % de líneas y 76,96 % de ramas. [Salida](evidence/jest.txt) · [LCOV](evidence/coverage.lcov) |
| Web | 70 de 70, TypeScript y build Vite correctos. [Salida](evidence/web.txt) |
| Chrome | Registro, OTP, retorno a checkout, reserva del mismo sector y cantidad, pago simulado, Wallet, renovación, recuperación e inicio de sesión contextual al guardar. Un solo POST de reserva, tras autenticar y confirmar. Se comprobó que el QR firmado no se escribió en localStorage. [Resultado](evidence/browser.json) |
| Regresión del modo académico | Migración repetida, catálogo de 20 propuestas, fallback Redis, reserva y pago simulados, dos pases y rechazo del segundo ingreso. [Salida](evidence/flow.json) |
| Contrato | Contrato servido y Swagger verificados. Se publican nueve operaciones de Identity y la consulta privada de Wallet, además de las rutas previas. [OpenAPI](evidence/openapi.json) |

Capturas de la cuenta. [Inicio en escritorio](evidence/login-escritorio.png) · [Inicio en móvil](evidence/login-movil.png) · [Registro](evidence/registro.png) · [Verificación](evidence/verificacion.png) · [Perfil](evidence/perfil.png) · [Recuperación](evidence/recuperacion.png) · [Restablecimiento](evidence/restablecer.png).

## Archivos y preservación

- Backend. Nuevos adaptadores de Identity y casos de uso, migración 002, consulta privada de Tickets y prueba de integración. Se modificaron composición, configuración, transporte HTTP, OpenAPI y Dockerfile para integrar el nuevo contrato.
- Web. Pantallas y estilo de cuenta, proveedor de sesión, navegación contextual, menú y adaptación acotada de checkout y Wallet.
- Spec Kit. Nueva característica 008 con arquitectura, variables, instrucciones y evidencias propias. Los resultados históricos de 006 y 007, el esquema original, los datos existentes, Studio y Access se conservan.

## Límites y acciones de conexión

El adaptador Resend se probó con HTTP simulado y el flujo completo usó un buzón local. La entrega real y el despliegue requieren configurar un dominio autorizado, remitente, credenciales y un origen Web compatible con la cookie. El adaptador de correo intenta el envío después de la transacción. Si el proveedor falla, la API conserva la respuesta genérica y el usuario puede volver a solicitarlo tras el intervalo previsto. La primera fase usa reintento por solicitud y carece de una cola duradera de correo.

La imagen compositiva TEMPO no venía en el adjunto disponible. Se siguió la composición indicada en el texto con una fotografía ya acreditada en el proyecto. La proyección Wallet se llena al emitir boletos en modo de cuenta. Las entradas DEMO anteriores siguen en su modo original. Los guardados viven en el navegador.

[Modelo de persistencia](architecture.md) · [Variables y pasos de conexión](quickstart.md).
