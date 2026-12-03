# Contratos de API Core observados

Inventario estático del árbol local. La fuente de rutas es [http-contract.ts](../../backend/src/http-contract.ts), la ejecución está en [http.ts](../../backend/src/http.ts) y el [adaptador de cuentas](../../backend/src/modules/identity/infrastructure/http.ts). [OpenAPI 3.0.3](../../backend/src/openapi.ts) consume el mismo registro y agrupa por los seis módulos, System y Observability. El [contrato capturado de 008](../../specs/008-identity-authentication/refinement/evidence/openapi.json) y la [matriz histórica de 006](../../specs/006-api-core-sprint2/api-rest/traceability.md) corresponden a cortes diferenciados.

## Inventario de operaciones

Prefijo /api/v1 para todas las rutas de negocio en la tabla. Los códigos indicados corresponden a respuestas principales y errores de negocio. Se aplican además los errores transversales descritos debajo.

| Método y ruta | operationId | Autorización | Entrada, respuesta y reglas |
|---|---|---|---|
| GET /catalog/events | listEvents | Pública | 200 lista de id, slug, title y sectores {id,name,priceCents}. Sin disponibilidad, recinto, fecha, estado editorial ni organización |
| POST /identity/demo-session | createDemoSession | Modo académico habilitado, clave para operador | role FAN/GATE_OPERATOR, operatorKey opcional en cuerpo. 200 {token}, 403 clave, 404 función apagada. Nuevo sujeto por emisión |
| POST /identity/register | registerAccount | Pública, límite persistente | email,name,password → 202 {accepted}. Alta FAN y solicitud OTP, respuesta genérica |
| POST /identity/login | loginAccount | Pública, límite persistente | email,password → 200 perfil y cookie, 401 credenciales |
| POST /identity/logout | logoutAccount | Cookie opcional | {} → 200 {accepted}, revoca sesión existente y limpia cookie |
| POST /identity/renew | renewAccount | Cookie vigente, límite | {} → 200 perfil y cookie rotada, 401 sesión |
| GET /identity/profile | getProfile | Cookie vigente | 200 perfil, permite cuenta sin verificar, 401 sesión |
| POST /identity/verify-email | verifyEmail | Cookie de la misma cuenta, límite | email,code → 200 {accepted}, 400 desafío inválido, 401 sesión, 403 cuenta distinta |
| POST /identity/resend-verification | resendVerification | Pública, límite | email → 202 {accepted}, reenvío con intervalo, invalida el anterior |
| POST /identity/forgot-password | forgotPassword | Pública, límite | email → 202 {accepted}, enlace de recuperación para cuenta verificada |
| POST /identity/reset-password | resetPassword | Enlace opaco de un solo uso, límite | token,password → 200 {accepted}, 400 desafío inválido. Revoca sesiones |
| POST /reservations/hold | holdReservation | FAN verificado o JWT FAN académico habilitado | Idempotency-Key, eventId,sectorId,quantity → 200 reserva con buyerId, id, unitCents, expiresAt y status, 404 recurso y 409 por conflicto, aforo o cuota |
| POST /reservations | holdReservationAlias | Igual que hold | Alias histórico con mismo contrato e idempotencia |
| POST /payments/demo | approveDemoPayment | FAN verificado o JWT FAN académico habilitado | Idempotency-Key, reservationId UUID, method card/yape/plin → 200 {order,tickets,simulation:true}, 404 reserva ajena/ausente, 409 vencida, confirmada o clave incompatible |
| GET /tickets/mine | listMyTickets | Solo cookie FAN verificada | 200 pases propios {id,orderId,ordinal,eventId,sectorId,token,unitCents,issuedAt}, 401/403 sesión/rol, 404 si cuentas apagadas |
| POST /access/validate-entry | validateEntry | GATE_OPERATOR verificado o JWT académico habilitado | token firmado y attemptId UUID → 200 {ticketId,admitted}. Otro intento sobre el mismo boleto da false. Repetir el intento original repite su resultado. 400 firma/entrada inválida, 409 intento incompatible |

Operaciones sin prefijo: GET /health → getHealth (200 servicio/modo, 503 PostgreSQL/inventario inaccesibles), GET /metrics/cache → getCacheMetrics (200 contadores del proceso), GET /openapi.json → getOpenApi y GET /docs → showSwagger. Sin rol de aplicación. Son **20 operaciones registradas**, incluidas las nueve de cuentas, más GET de /docs/swagger-ui.css y /docs/swagger-ui-bundle.js servidos fuera de OpenAPI y preflight OPTIONS 204 para origen admitido.

## Semántica transversal

- Errores JSON con {error:{code,message}}. POST exige objeto JSON, máximo 16.384 bytes y tipo application/json. Incluye 400, 413, 415, 403 de origen, 404 de ruta y 500 genérico. Las rutas de cuenta devuelven 503 IDENTITY_UNAVAILABLE cuando no hay instancia de Accounts, con 429 donde aplica limitación. El navegador envía credenciales y cabecera de idempotencia cuando corresponde.
- Perfil {id,email,displayName,role,verified}. Sesión opaca HttpOnly, SameSite=Lax, Secure en producción y Path=/api/v1. El login permite continuar a la verificación. Argon2id, OTP de 10 minutos/cinco intentos, reset de 15 minutos. La política de autorización no tiene contexto de miembro, evento o puerta.
- El token QR contiene datos firmados y el verificador consulta el boleto persistido. No tratar el JWT académico como credencial individual de producción, ni el mero resultado de firma como autorización de acceso.
- Resend/buzón sirven Identity. El contrato no demuestra entrega de correo de compra. El modo de pago sigue simulado. El documento de Swagger describe opciones condicionadas a configuración y no acredita su disponibilidad en el proceso activo.

## Brechas para Studio y Access

| Área | Capacidad faltante en Core |
|---|---|
| Organizaciones | Organización, membresía, roles contextuales, invitación, administración y asignación auditada |
| Catálogo | Detalle completo, alta/edición, publicación/pausa, recintos, versiones de geometría, fases y recursos multimedia |
| Inventario | Capacidad/estado para vendedor, cambios transaccionales y lecturas operativas. No extender la caché pública a escrituras |
| Ventas | Agregados por evento, periodo y sector, exportación, reportes con estado financiero y asistencia diferenciados |
| Pagos/Tickets | Pasarela, webhook, notificación de compra, cancelación/reembolso, reemisión, revocación y ciclo explícito ISSUED/ACTIVE/USED del diseño |
| Access | Turnos, puertas, alcance por evento/sector, listados de auditoría, precarga, reconciliación y vencimiento de padrón |
| Externos | Gemini, Geo y almacenamiento multimedia no formaban parte de las rutas de Core inspeccionadas |

Preservar respuestas y rutas consumidas por Web y por la prueba de 006. Antes de activar Access real, exigir identidad individual y contexto asignado derivado de servidor, incluida verificación del evento/sector del boleto antes de admitir. Versionar la extensión si cambia la semántica del contrato y documentar el retiro del acceso académico global del perfil publicado. Mantener los errores de negocio y la semántica de reintento para compatibilidad.
