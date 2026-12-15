import {
  identifierPattern, jsonBodyMaxBytes, operatorKeyMaxLength, routes, ticketTokenPattern, uuidPattern, type OperationId,
} from './http-contract';
import { QUOTA, TTL_SECONDS } from './modules/reservations/domain/rules';

const text = { type: 'string' };
const bool = { type: 'boolean' };
const count = { type: 'integer', minimum: 0 };
const schema = (name: string) => ({ $ref: '#/components/schemas/' + name });
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) =>
  ({ type: 'object', properties, required });
const array = (items: unknown) => ({ type: 'array', items });
const oneOfStrings = (...values: string[]) => ({ type: 'string', enum: values });
const email = { ...text, format: 'email', maxLength: 254 };
const password = { ...text, format: 'password', minLength: 12, maxLength: 512, writeOnly: true,
  description:'Mínimo 12 caracteres y máximo 512 bytes UTF-8.' };
const emailInput = object({ email });

const schemas = {
  Error: object({ error: object({ code: text, message: text }) }),
  Identifier: { ...text, pattern: identifierPattern.source },
  Uuid: { ...text, format: 'uuid', pattern: uuidPattern.source },
  Quantity: { type: 'integer', minimum: 1, maximum: QUOTA },
  DemoRole: oneOfStrings('FAN', 'GATE_OPERATOR'),
  PaymentMethod: oneOfStrings('card', 'yape', 'plin'),
  TicketToken: { ...text, pattern: ticketTokenPattern.source, description: 'Pase firmado por AFORO. Se usa para validar el ingreso.' },
  CacheMetrics: object({ enabled: bool, requests: count, hits: count, misses: count, readFailures: count,
    writeFailures: count, sourceLoads: count, coalesced: count }),
  Health: object({ service: oneOfStrings('aforo-api-core'), mode: oneOfStrings('academic-demo') }),
  PublicSector: object({ id: schema('Identifier'), name: text, priceCents: count }),
  PublicEvent: object({ id: schema('Identifier'), slug: text, title: text, sectors: array(schema('PublicSector')) }),
  DemoSessionRequest: object({ role: schema('DemoRole'), operatorKey: {
    ...text, writeOnly: true, maxLength: operatorKeyMaxLength, description: 'Obligatoria para GATE_OPERATOR.',
  } }, ['role']),
  DemoSession: object({ token: { ...text, description: 'JWT HS256 con sub, role y exp. Vigencia de una hora.' } }),
  ReservationSelection: object({ eventId: schema('Identifier'), sectorId: schema('Identifier'), quantity: schema('Quantity') }),
  HoldRequest: { allOf:[schema('ReservationSelection'), {type:'object',properties:{expectedUnitCents:{...count,
    description:'Precio unitario en céntimos aceptado por el comprador.'}}}] },
  ReservationQuote: object({unitCents:count}),
  Reservation: object({
    id: schema('Uuid'), buyerId: schema('Uuid'), eventId: schema('Identifier'), sectorId: schema('Identifier'),
    quantity: schema('Quantity'), unitCents: count, expiresAt: { ...text, format: 'date-time' },
    status: oneOfStrings('PENDING_PAYMENT', 'CONFIRMED', 'EXPIRED'),
  }),
  DemoPaymentRequest: object({ reservationId: schema('Uuid'), method: schema('PaymentMethod') }),
  PaidOrder: object({
    id: schema('Uuid'), reservationId: schema('Uuid'), buyerId: schema('Uuid'), eventId: schema('Identifier'),
    sectorId: schema('Identifier'), quantity: schema('Quantity'), totalCents: count, method: schema('PaymentMethod'),
  }),
  SignedTicket: object({
    id: schema('Uuid'), orderId: schema('Uuid'), ordinal: { type: 'integer', minimum: 1 },
    eventId: schema('Identifier'), sectorId: schema('Identifier'), token: schema('TicketToken'),
  }),
  DemoPayment: object({ order: schema('PaidOrder'), tickets: array(schema('SignedTicket')), simulation: { ...bool, enum: [true] } }),
  EntryRequest: object({ token: schema('TicketToken'), attemptId: schema('Uuid') }),
  Admission: object({ ticketId: schema('Uuid'), admitted: bool }),
  WalletEntry: { allOf:[schema('SignedTicket'),object({unitCents:count,issuedAt:{...text,format:'date-time'}})] },
  Profile: object({ id: schema('Uuid'), email, name: text, role: schema('DemoRole'), verified: bool, phone:text,avatar:text,city:text,genres:{type:'array',items:text} },
    ['id','email','name','role','verified']),
  Accepted: object({ accepted: { ...bool, enum:[true] } }),
  Registration: object({ email, name:{...text,minLength:1,maxLength:100}, password }),
  Login: object({ email, password:{...password,minLength:1,description:'Máximo 512 bytes UTF-8.'} }),
  EmailRequest: emailInput,
  Verification: object({ email, code:{...text,pattern:'^[0-9]{6}$',writeOnly:true} }),
  PasswordReset: object({ token:{...text,pattern:'^[a-zA-Z0-9_-]{43}$',writeOnly:true}, password }),
  ProfileUpdate: object({name:{...text,maxLength:100},phone:{type:'string',nullable:true},
    city:{type:'string',nullable:true,maxLength:100},genres:{type:'array',maxItems:10,items:text},
    avatar:{type:'string',nullable:true,maxLength:65536,description:'Imagen JPEG en data URL, o null para retirar.'}},[]),
  EmailChangeRequest: object({email:{...text,format:'email'},currentPassword:{...text,writeOnly:true}}),
  EmailChangeConfirmation: object({code:{...text,pattern:'^[0-9]{6}$',writeOnly:true}}),
  PasswordChange: object({currentPassword:{...text,writeOnly:true},password}),
  EmptyRequest: object({}),
};

const docTags = {
  Catalog: 'Lectura pública del catálogo y precios referenciales en céntimos.',
  Identity: 'Emisión de sesiones JWT de demostración.',
  Reservations: 'Bloqueo temporal de aforo y cuota por comprador.',
  Payments: 'Pago simulado y entrega de los pases emitidos.',
  Tickets: 'Emisión y verificación interna de boletos y consulta privada de Wallet.',
  Access: 'Control de ingreso en línea con resultado de admisión.',
  System: 'Salud de la API y documentación interactiva.',
  Observability: 'Contadores de caché del proceso API.',
};
type Tag = keyof typeof docTags;
type Role = 'FAN' | 'GATE_OPERATOR';

const exampleError = (code: string, message: string) => ({ value: { error: { code, message } } });
const json = (description: string, shape: unknown, example: unknown) =>
  ({ description, content: { 'application/json': { schema: shape, example } } });
const error = (description: string, examples: Record<string, ReturnType<typeof exampleError>>) =>
  ({ description, content: { 'application/json': { schema: schema('Error'), examples } } });
const originDenied = exampleError('ORIGIN_NOT_ALLOWED', 'Origen no autorizado.');
const roleDenied = exampleError('FORBIDDEN', 'Permiso insuficiente.');
const notVerified = exampleError('EMAIL_NOT_VERIFIED', 'Verifica tu correo para continuar.');
const invalidInput = exampleError('INVALID_INPUT', 'Revisa los campos de la solicitud.');
const forbidden = error('Origen rechazado cuando se aplica la política CORS.', { originDenied });
const protectedForbidden = error('Rol insuficiente, correo sin verificar u origen rechazado por CORS.', { roleDenied, notVerified, originDenied });
const internal = error('Error interno de la API.', {
  internal: exampleError('INTERNAL_ERROR', 'No se pudo completar la operación.'),
});
const sharedResponses = { 403: forbidden, 500: internal };
const notFound = error('Recurso no encontrado.', { missing: exampleError('NOT_FOUND', 'Recurso no encontrado.') });
const invalidRequest = error('Campos o JSON inválidos.', { invalidInput });
const bodyResponses = {
  413: error('Cuerpo superior a ' + jsonBodyMaxBytes + ' bytes.', {
    tooLarge: exampleError('BODY_TOO_LARGE', 'Solicitud demasiado grande.'),
  }),
  415: error('Se requiere Content-Type application/json.', {
    unsupported: exampleError('UNSUPPORTED_MEDIA_TYPE', 'Envía application/json.'),
  }),
};
const authenticatedResponses = {
  401: error('JWT ausente, inválido o expirado.', {
    missingSession: exampleError('UNAUTHORIZED', 'Inicia una sesión de demostración.'),
  }),
  403: protectedForbidden,
};
const requestBody = (name: keyof typeof schemas, examples: Record<string, { value: unknown }>) =>
  ({ required: true, content: { 'application/json': { schema: schema(name), examples } } });
const requireRole = (role: Role): { security: Record<string,string[]>[]; 'x-required-role':Role } =>
  ({ security: [{ sessionCookie: [] }, { bearerAuth: [] }], 'x-required-role': role });
const idempotent = { parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }] };
type Operation = {
  tag: Tag;
  summary: string;
  description: string;
  responses: Record<number, unknown>;
  security?: Record<string, string[]>[];
  'x-required-role'?: Role;
  parameters?: Record<string,unknown>[];
  requestBody?: {required:boolean;content:Record<string,unknown>};
};

const reservationId = '6c6a7794-cc9f-4a46-8bbb-f41bd76a8cb4';
const buyerId = '649c4744-0fb0-4e11-9861-dc5ff2a513c1';
const orderId = 'a04ba83c-b0e3-48ce-b66c-04f25aa27a19';
const ticketId = '33b77123-9650-413c-8d16-8568b1d1b097';
const token = 'cGFzZS1kZW1v.ZmlybWEtZWplbXBsbw';
const selection = { eventId: 'demo-f2-the-1975-aforo-sessions', sectorId: 'general', quantity: 1 };
const hold: Operation = {
  tag: 'Reservations',
  summary: 'Crear una reserva temporal',
  description: `Requiere sesión FAN verificada o JWT FAN académico habilitado. Retiene aforo durante ${TTL_SECONDS} s, con una cuota de ${QUOTA} por comprador y evento. Repetir la selección con la misma clave y comprador devuelve la reserva existente y su estado actual. Cambiar la selección con esa clave da 409. Una reserva nueva con precio esperado distinto del vigente obtiene PRICE_CHANGED y no retiene cupos.`,
  ...requireRole('FAN'), ...idempotent,
  requestBody: requestBody('HoldRequest', { selection: { value: selection } }),
  responses: {
    ...sharedResponses, ...bodyResponses, ...authenticatedResponses,
    200: json('Reserva creada o recuperada.', schema('Reservation'), {
      ...selection, id: reservationId, buyerId, unitCents: 18000, expiresAt: '2026-11-26T16:10:00Z', status: 'PENDING_PAYMENT',
    }),
    400: error('Campos, clave o cantidad inválidos.', {
      invalidInput, quantity: exampleError('INVALID_QUANTITY', 'Selecciona entre una y cuatro entradas.'),
    }),
    404: notFound,
    409: error('Aforo, cuota o clave incompatibles con la solicitud.', {
      capacity: exampleError('SECTOR_CAPACITY_EXCEEDED', 'Aforo insuficiente.'),
      quota: exampleError('QUOTA_EXCEEDED', 'Límite de cuatro entradas por comprador y evento.'),
      key: exampleError('IDEMPOTENCY_CONFLICT', 'La clave ya corresponde a otra selección.'),
      price: exampleError('PRICE_CHANGED', 'El precio cambió. Revisa y confirma el importe actualizado.'),
    }),
  },
};

const exampleEmail = 'fan@example.test';
const exampleProfile = {id:buyerId,email:exampleEmail,name:'Ana',role:'FAN',verified:false};
const accountProfile = json('Perfil de la cuenta.',schema('Profile'),exampleProfile);
const identityUnavailable = error('Identity está deshabilitado en este entorno.',{
  disabled:exampleError('IDENTITY_UNAVAILABLE','El servicio de cuenta no está habilitado en esta API.'),
});
const cookieProfile = {
  ...accountProfile,
  headers: { 'Set-Cookie': { description:'Sesión HttpOnly con SameSite=Lax y Secure en producción.', schema:text } },
};
const cookieSecurity = {security:[{sessionCookie:[]}]};
const receipt = (description:string) => json(description,schema('Accepted'),{accepted:true});
const identityPost = (summary:string, description:string, input:keyof typeof schemas, example:unknown,
  responses:Record<number,unknown>):Operation => ({
  tag:'Identity', summary, description, requestBody:requestBody(input,{example:{value:example}}),
  responses:{ ...sharedResponses,...bodyResponses,400:invalidRequest,503:identityUnavailable, ...responses },
});
const limit = error('Se alcanzó el límite temporal.',{limit:exampleError('RATE_LIMITED','Espera unos minutos antes de reintentar.')});
const badChallenge = error('Campos, código o enlace inválido, vencido o agotado.',{
  invalidInput, challenge:exampleError('INVALID_CHALLENGE','El código o enlace es inválido o venció.'),
});
const noSession = error('Sesión ausente, vencida o revocada.',{session:exampleError('UNAUTHORIZED','Inicia sesión para continuar.')});

function ecosystem(tag:Tag,summary:string,description:string,status:number,fields:Record<string,unknown>|undefined,
  required:string[], secured:boolean):Operation {
  return {tag,summary,description,...(secured?cookieSecurity:{}),
    ...(fields?{requestBody:{required:true,content:{'application/json':{
      schema:{type:'object',properties:fields,required},
    }}}}:{}),
    responses:{...sharedResponses,...(fields?{...bodyResponses,400:invalidRequest}:{}),
      ...(secured?{401:noSession,404:notFound,409:{description:'Conflicto de estado o intento.'},
        422:{description:'Datos incompletos o fuera del ámbito de la operación.'},
        429:limit,503:{description:'Capacidad o proveedor no disponible.'}}:{}),
      [status]:{description:'Operación completada.'}},
  };
}
const operations: Record<OperationId, Operation> = {
  listOrganizations: ecosystem('Identity','Consultar organizaciones','Membresías de la cuenta verificada.',200,undefined,[],true),
  createOrganization: ecosystem('Identity','Crear organización','Crea la organización y la membresía de organizador.',201,{name:text},["name"],true),
  getStudioWorkspace: ecosystem('Catalog','Consultar espacio Studio','Lista recintos y eventos propios con indicadores operativos.',200,{organizationId:schema('Uuid')},["organizationId"],true),
  getStudioOperations: ecosystem('Catalog','Consultar operación de evento','Devuelve inventario, página de boletos sin QR, compradores agregados y actividad de accesos. Solo para eventos publicados de la organización autorizada.',200,
    {organizationId:schema('Uuid'),eventId:schema('Uuid'),page:{type:'integer',minimum:0,maximum:2000},sector:text,query:text},['organizationId','eventId'],true),
  studioOrganizationSettings: ecosystem('Identity','Consultar o editar organización','Lee o guarda nombre, correo de contacto y logotipo privado con autorización de organizador.',200,
    {organizationId:schema('Uuid'),settings:object({name:text,contactEmail:{type:'string',nullable:true},logoId:{type:'string',nullable:true}})},['organizationId'],true),
  listOrganizationMembers: ecosystem('Identity','Consultar equipo','Lista miembros de la organización propia.',200,{organizationId:schema('Uuid')},['organizationId'],true),
  listOrganizationInvitations: ecosystem('Identity','Listar invitaciones','Lista invitaciones sin tokens de la organización autorizada.',200,{organizationId:schema('Uuid')},['organizationId'],true),
  getGlobalStudioOverview: ecosystem('Identity','Resumen de Administrador Plus','Requiere autorización global persistida, independiente de la membresía de organización.',200,undefined,[],true),
  applyGlobalStudioAction: ecosystem('Identity','Administrar cuentas y organizaciones','Operación global auditable. Protege el último administrador y el último propietario activo.',200,
    {action:{type:'string',enum:['createOrganization','suspendOrganization','resumeOrganization','renameOrganization','suspendAccount','resumeAccount','addOwner','removeOwner','grantAdmin','revokeAdmin']},
      target:schema('Uuid'),organizationId:schema('Uuid'),name:text},['action','target'],true),
  createGlobalStudioInvitation: ecosystem('Identity','Invitar a una organización desde Administrador Plus','Requiere autorización global y conserva verificación de correo y uso único.',201,
    {organizationId:schema('Uuid'),email,name:text,role:{type:'string',enum:['ORGANIZER','GATE_OPERATOR']}},['organizationId','email','name','role'],true),
  createOrganizationInvitation: ecosystem('Identity','Crear invitación','Devuelve una sola vez un token para entrega manual protegida.',201,
    {organizationId:schema('Uuid'),email,name:text,role:{type:'string',enum:['ORGANIZER','GATE_OPERATOR']}},['organizationId','email','name','role'],true),
  cancelOrganizationInvitation: ecosystem('Identity','Cancelar invitación','Inhabilita una invitación pendiente.',200,{organizationId:schema('Uuid'),invitationId:schema('Uuid')},['organizationId','invitationId'],true),
  renewOrganizationInvitation: ecosystem('Identity','Renovar invitación','Reemplaza en una operación atómica una invitación pendiente o vencida y devuelve el enlace de entrega manual.',201,{organizationId:schema('Uuid'),invitationId:schema('Uuid')},['organizationId','invitationId'],true),
  acceptOrganizationInvitation: ecosystem('Identity','Aceptar invitación','Consume la invitación con una sesión del correo verificado destinatario.',200,{token:{...text,writeOnly:true}},['token'],true),
  setOperatorSuspended: ecosystem('Identity','Modificar acceso de operador','Suspende, reactiva o revoca un operador de la organización propia. Para revocar, envía suspended y revoke en true. La revocación es definitiva y preserva el historial.',200,
    {organizationId:schema('Uuid'),memberId:schema('Uuid'),suspended:bool,revoke:bool},['organizationId','memberId','suspended'],true),
  saveStudioVenue: ecosystem('Catalog','Guardar recinto','Conserva la ficha privada de una organización.',200,{organizationId:schema('Uuid'),id:schema('Uuid'),details:{type:'object'}},["organizationId","details"],true),
  saveStudioEvent: ecosystem('Catalog','Guardar borrador','Vincula un recinto propio. No permite modificar una oferta publicada.',200,{organizationId:schema('Uuid'),id:schema('Uuid'),details:{type:'object'}},["organizationId","details"],true),
  publishStudioEvent: ecosystem('Catalog','Publicar oferta','Crea sectores e inventario en una sola transacción.',200,{organizationId:schema('Uuid'),id:schema('Uuid')},["organizationId","id"],true),
  assignGateOperator: ecosystem('Access','Asignar operador','Vincula una cuenta verificada a un sector y puerta de un evento propio.',201,{organizationId:schema('Uuid'),eventId:schema('Uuid'),email:email,gate:text,sectorId:text},["organizationId","eventId","email","gate","sectorId"],true),
  listOrganizationAssignments: ecosystem('Access','Consultar puestos','Lista puestos activos y revocados de la organización propia.',200,{organizationId:schema('Uuid')},['organizationId'],true),
  revokeOrganizationAssignment: ecosystem('Access','Revocar puesto','Inhabilita una asignación individual, conservando su historial.',200,{organizationId:schema('Uuid'),assignmentId:schema('Uuid')},['organizationId','assignmentId'],true),
  listGateAssignments: ecosystem('Access','Consultar asignaciones','Devuelve las asignaciones vigentes de la cuenta.',200,undefined,[],true),
  getGateHistory: ecosystem('Access','Consultar intentos','Devuelve intentos recientes y total de admisiones.',200,{assignmentId:schema('Uuid')},["assignmentId"],true),
  scanAssignedGate: ecosystem('Access','Validar en puerta asignada','Verifica ámbito y QR. Un attemptId repetido conserva el resultado.',200,{assignmentId:schema('Uuid'),attemptId:schema('Uuid'),token:text},["assignmentId","attemptId","token"],true),
  listPublishedEvents: ecosystem('Catalog','Listar ofertas publicadas','Proyección editorial con disponibilidad informativa de PostgreSQL e identificación DEMO cuando corresponde.',200,undefined,[],false),
  getDiscoverStatus: ecosystem('Catalog','AFORO Discover · estado','Disponibilidad y límites del asistente inteligente de descubrimiento para compradores.',200,undefined,[],false),
  queryDiscover: ecosystem('Catalog','AFORO Discover · consulta','Interpreta la intención del comprador y consulta el catálogo real publicado sin inventar eventos ni mutar inventario. Cache-Control private, no-store.',200,
    {version:{type:'integer',enum:[1]},query:text,history:{type:'array',items:{type:'object'}},preferences:{type:'object'},filters:{type:'object'}},['version','query'],false),
  getEventSocialMeta: {...ecosystem('Catalog','Metadatos sociales de evento publicado','Devuelve título, descripción, portada verificada y hash de versión para Open Graph sin exponer borradores.',200,undefined,[],false),
    parameters:[{name:'slug',in:'query',required:true,schema:schema('Identifier')}]},
  getEventOgImage: {...ecosystem('Catalog','Imagen social Open Graph 1200×630','Genera imagen JPEG 1200×630 verificada para un evento publicado con invalidación por versión.',200,undefined,[],false),
    parameters:[{name:'slug',in:'query',required:true,schema:schema('Identifier')},{name:'v',in:'query',required:false,schema:text}],
    responses:{...sharedResponses,400:invalidRequest,404:notFound,200:{description:'Imagen social JPEG 1200×630.',content:{'image/jpeg':{schema:{type:'string',format:'binary'}}}}}},
  uploadStudioMedia: ecosystem('Catalog','Cargar imagen','JPEG, PNG o WebP de hasta 2 MiB en base64. Persiste bajo el dueño de la organización.',
    201,{organizationId:schema('Uuid'),type:text,content:{type:'string',format:'byte'}},['organizationId','type','content'],true),
  readStudioMedia: ecosystem('Catalog','Leer imagen privada','Recupera la imagen de la organización autorizada.',200,
    {organizationId:schema('Uuid'),id:schema('Uuid')},['organizationId','id'],true),
  getPublicMedia: {...ecosystem('Catalog','Mostrar una imagen publicada','Entrega bytes de una portada o banner publicado.',200,undefined,[],false),
    parameters:[{name:'id',in:'query',required:true,schema:schema('Uuid')}],
    responses:{...sharedResponses,400:invalidRequest,404:notFound,200:{description:'Imagen publicada.',content:
      Object.fromEntries(['image/jpeg','image/png','image/webp'].map(type=>[type,{schema:{type:'string',format:'binary'}}]))}}},
  studioAI0: ecosystem('Catalog','AFORO Intelligence · status','Servicio de propuestas limitado por organización. Sin mutación de oferta.',200,{organizationId:schema('Uuid')},["organizationId"],true),
  studioAI1: ecosystem('Catalog','AFORO Intelligence · events/proposal','Servicio de propuestas limitado por organización. Sin mutación de oferta.',200,{organizationId:schema('Uuid'),request:{type:'object'}},["organizationId","request"],true),
  studioAI2: ecosystem('Catalog','AFORO Intelligence · events/refine','Servicio de propuestas limitado por organización. Sin mutación de oferta.',200,{organizationId:schema('Uuid'),request:{type:'object'}},["organizationId","request"],true),
  studioAI3: ecosystem('Catalog','AFORO Intelligence · venues/suggest','Servicio de propuestas limitado por organización. Sin mutación de oferta.',200,{organizationId:schema('Uuid'),request:{type:'object'}},["organizationId","request"],true),
  studioAI4: ecosystem('Catalog','AFORO Intelligence · sales/insights','Servicio de propuestas limitado por organización. Sin mutación de oferta.',200,{organizationId:schema('Uuid'),request:{type:'object'}},["organizationId","request"],true),
  registerAccount: identityPost('Solicitar registro','Crea una cuenta FAN y solicita el correo OTP. Devuelve la misma respuesta para cuentas existentes.',
    'Registration',{email:exampleEmail,name:'Ana',password:'una-clave-de-ejemplo'},{202:receipt('Solicitud aceptada.'),429:limit}),
  loginAccount: identityPost('Iniciar sesión','Valida las credenciales y emite una cookie opaca.',
    'Login',{email:exampleEmail,password:'una-clave-de-ejemplo'},{200:cookieProfile,401:error('Credenciales incorrectas.',{
      credentials:exampleError('INVALID_CREDENTIALS','Correo o contraseña incorrectos.'),
    }),429:limit}),
  logoutAccount: identityPost('Cerrar sesión','Revoca la sesión si existe y limpia la cookie. Se puede repetir sin sesión.',
    'EmptyRequest',{}, {200:receipt('Sesión cerrada.')}),
  renewAccount: {...identityPost('Renovar sesión','Rota la cookie y revoca el identificador anterior. Vigencia de siete días.',
    'EmptyRequest',{}, {200:cookieProfile,401:noSession,429:limit}),...cookieSecurity},
  getProfile: {tag:'Identity',summary:'Obtener perfil',description:'Consulta la cuenta de la sesión activa, incluso si falta verificar el correo.',
    ...cookieSecurity,responses:{...sharedResponses,200:accountProfile,401:noSession,503:identityUnavailable}},
  updateProfile: {...identityPost('Editar perfil','Actualiza nombre, teléfono, fotografía, ciudad y preferencias de la cuenta de la sesión.',
    'ProfileUpdate',{name:'Nombre Apellido',phone:null},{200:accountProfile,401:noSession,429:limit}),...cookieSecurity},
  requestEmailChange: {...identityPost('Solicitar cambio de correo','Exige contraseña actual y envía un código al nuevo correo.',
    'EmailChangeRequest',{email:exampleEmail,currentPassword:'clave-anterior'},{202:receipt('Solicitud aceptada.'),401:noSession,429:limit}),...cookieSecurity},
  confirmEmailChange: {...identityPost('Confirmar cambio de correo','Confirma el código, cambia el correo y revoca otras sesiones.',
    'EmailChangeConfirmation',{code:'123456'},{200:accountProfile,400:badChallenge,401:noSession,429:limit}),...cookieSecurity},
  revokeOtherSessions: {...identityPost('Cerrar otras sesiones','Revoca las demás sesiones de la cuenta y conserva la sesión actual.',
    'EmptyRequest',{}, {200:receipt('Sesiones revocadas.'),401:noSession,429:limit}),...cookieSecurity},
  changePassword: {...identityPost('Cambiar contraseña','Comprueba la contraseña actual y revoca las sesiones de la cuenta.',
    'PasswordChange',{currentPassword:'clave-anterior',password:'clave-nueva-larga'},{200:receipt('Contraseña actualizada.'),401:noSession,429:limit}),...cookieSecurity},
  verifyEmail: {...identityPost('Verificar correo','Exige la sesión de la cuenta. El OTP vence tras 10 minutos o cinco intentos y se consume al verificar.',
    'Verification',{email:exampleEmail,code:'123456'},{200:receipt('Correo verificado.'),400:badChallenge,401:noSession,
      403:error('La sesión corresponde a otro correo o el origen no está autorizado.',{
        otherAccount:exampleError('FORBIDDEN','Verifica el correo de tu cuenta.'),originDenied,
      }),429:limit}),...cookieSecurity},
  resendVerification: identityPost('Solicitar otro código','Permite un envío por minuto. Un código nuevo invalida el anterior. Respuesta genérica.',
    'EmailRequest',{email:exampleEmail},{202:receipt('Solicitud aceptada.'),429:limit}),
  forgotPassword: identityPost('Solicitar recuperación','Envía un enlace de recuperación de 15 minutos a cuentas verificadas. Respuesta genérica.',
    'EmailRequest',{email:exampleEmail},{202:receipt('Solicitud aceptada.'),429:limit}),
  resetPassword: identityPost('Restablecer contraseña','Consume el enlace una vez, cambia la contraseña y revoca todas las sesiones.',
    'PasswordReset',{token:'X'.repeat(43),password:'una-clave-de-ejemplo'},{200:receipt('Contraseña actualizada.'),400:badChallenge,429:limit}),
  getHealth: {
    tag: 'System', summary: 'Comprobar disponibilidad',
    description: 'Comprueba que PostgreSQL responde y que el esquema de inventario está accesible. Redis es auxiliar.',
    responses: {
      ...sharedResponses,
      200: json('API disponible.', schema('Health'), { service: 'aforo-api-core', mode: 'academic-demo' }),
      503: error('PostgreSQL o el esquema de inventario no están disponibles.', {
        database: exampleError('DATABASE_NOT_READY', 'Base de datos no disponible.'),
      }),
    },
  },
  getCacheMetrics: {
    tag: 'Observability', summary: 'Consultar métricas de caché',
    description: 'Contadores acumulados de Cache-Aside en este proceso. enabled indica si se configuró un adaptador de caché.',
    responses: {
      ...sharedResponses,
      200: json('Contadores de catálogo.', schema('CacheMetrics'), {
        enabled: true, requests: 2, hits: 1, misses: 1, readFailures: 0, writeFailures: 0, sourceLoads: 1, coalesced: 0,
      }),
    },
  },
  getOpenApi: {
    tag: 'System', summary: 'Obtener el contrato OpenAPI',
    description: 'Devuelve este documento OpenAPI en JSON. El ejemplo es un extracto.',
    responses: { ...sharedResponses, 200: json('Documento OpenAPI.', { type: 'object' }, {
      openapi: '3.0.3', info: { title: 'AFORO API Core', version: '0.1.0' },
    }) },
  },
  showSwagger: {
    tag: 'System', summary: 'Abrir Swagger UI',
    description: 'Interfaz HTML que utiliza /openapi.json y los recursos CSS y JavaScript de /docs.',
    responses: { ...sharedResponses, 200: { description: 'Interfaz Swagger.', content: { 'text/html': { schema: text } } } },
  },
  listMyTickets: {
    tag:'Tickets',summary:'Listar mis boletos en Wallet',
    description:'Requiere sesión FAN verificada. Devuelve exclusivamente los pases emitidos a esa cuenta con su token QR.',
    ...cookieSecurity,'x-required-role':'FAN',
    responses:{...sharedResponses,401:noSession,403:protectedForbidden,404:notFound,
      200:json('Boletos de la cuenta.',array(schema('WalletEntry')),[])},
  },
  listEvents: {
    tag: 'Catalog', summary: 'Listar eventos y sectores',
    description: 'Catálogo público DEMO ordenado por slug. Incluye precios de sector en céntimos de sol. El aforo se decide en Reservations.',
    responses: { ...sharedResponses, 200: json('Eventos disponibles en el catálogo.', array(schema('PublicEvent')), [{
      id: selection.eventId, slug: 'the-1975-aforo-sessions', title: 'The 1975 — AFORO Sessions',
      sectors: [{ id: selection.sectorId, name: 'General', priceCents: 18000 }],
    }]) },
  },
  createDemoSession: {
    tag: 'Identity', summary: 'Emitir una sesión de demostración',
    description: 'Disponible si el servidor habilitó AFORO_DEMO_AUTH. GATE_OPERATOR requiere la clave del operador. Cada emisión asigna un nuevo identificador de sesión.',
    requestBody: requestBody('DemoSessionRequest', {
      fan: { value: { role: 'FAN' } },
      operator: { value: { role: 'GATE_OPERATOR', operatorKey: '<clave de operador>' } },
    }),
    responses: {
      ...sharedResponses, ...bodyResponses,
      200: json('Credencial emitida, ejemplo ilustrativo.', schema('DemoSession'), { token: '<JWT>' }),
      400: invalidRequest,
      404: notFound,
      403: error('Clave de operador ausente o incorrecta, u origen rechazado.', {
        operatorDenied: exampleError('FORBIDDEN', 'Clave de operador incorrecta.'), originDenied,
      }),
    },
  },
  quoteReservation: {
    tag:'Reservations', summary:'Validar selección y cotizar entradas',
    description:'Comprueba aforo vigente, cuota del comprador y precio unitario en PostgreSQL. La consulta no retiene cupos. La reserva formal vuelve a verificar estas condiciones.',
    ...requireRole('FAN'), requestBody:requestBody('ReservationSelection',{selection:{value:selection}}),
    responses:{...sharedResponses,...bodyResponses,...authenticatedResponses,
      200:json('Selección válida.',schema('ReservationQuote'),{unitCents:18000}),
      400:hold.responses[400],404:notFound,409:error('Aforo o cuota insuficientes.',{
        capacity:exampleError('SECTOR_CAPACITY_EXCEEDED','Aforo insuficiente.'),
        quota:exampleError('QUOTA_EXCEEDED','Límite de cuatro entradas por comprador y evento.'),
      })},
  },
  holdReservation: hold,
  getMercadoPagoTest: ecosystem('Payments','Disponibilidad de Mercado Pago Sandbox','Indica si API Core tiene el canal de prueba habilitado.',200,undefined,[],false),
  startMercadoPagoTest: ecosystem('Payments','Iniciar Checkout Pro Sandbox','Crea o recupera una orden de prueba para una reserva propia. El importe procede de PostgreSQL.',200,
    {reservationId:schema('Uuid')},['reservationId'],true),
  checkMercadoPagoTest: ecosystem('Payments','Conciliar Checkout Pro Sandbox','Consulta Orders y confirma la reserva únicamente si la orden de prueba coincide y está acreditada.',200,
    {reservationId:schema('Uuid')},['reservationId'],true),
  receiveMercadoPagoWebhook: {
    tag:'Payments',summary:'Notificar una orden de prueba',description:'Autentica la firma de Mercado Pago y consulta la orden en Orders API.',
    responses:{...sharedResponses,200:{description:'Notificación recibida.'},403:{description:'Firma o identificador de prueba inválido.'},502:{description:'Proveedor no disponible.'}},
  },
  holdReservationAlias: {
    ...hold, summary: 'Crear una reserva mediante el alias EAC-02',
    description: 'Alias compatible de POST /api/v1/reservations/hold usado en EAC-02. Comparte contrato y claves de idempotencia.',
  },
  approveDemoPayment: {
    tag: 'Payments', summary: 'Aprobar el pago simulado y devolver los boletos',
    description: 'Requiere una sesión FAN verificada o JWT FAN académico habilitado y una reserva propia vigente. El método es simulado. Repetir el mismo pago devuelve el pedido y los boletos ya emitidos.',
    ...requireRole('FAN'), ...idempotent,
    requestBody: requestBody('DemoPaymentRequest', { card: { value: { reservationId, method: 'card' } } }),
    responses: {
      ...sharedResponses, ...bodyResponses, ...authenticatedResponses,
      200: json('Pago simulado confirmado o recuperado, con sus boletos firmados.', schema('DemoPayment'), {
        order: { ...selection, id: orderId, reservationId, buyerId, totalCents: 18000, method: 'card' },
        tickets: [{ id: ticketId, orderId, eventId: selection.eventId, sectorId: selection.sectorId, ordinal: 1, token }],
        simulation: true,
      }),
      400: invalidRequest,
      404: notFound,
      409: error('Reserva expirada, ya confirmada o incompatible con la clave.', {
        expired: exampleError('RESERVATION_EXPIRED', 'La reserva venció. Inicia una nueva compra.'),
        confirmed: exampleError('ALREADY_CONFIRMED', 'La reserva ya tiene un pago.'),
        key: exampleError('IDEMPOTENCY_CONFLICT', 'La clave o reserva ya corresponde a otro pago.'),
      }),
    },
  },
  validateEntry: {
    tag: 'Access', summary: 'Validar firma y registrar ingreso',
    description: 'Requiere sesión GATE_OPERATOR verificada o JWT de operador académico habilitado. Tickets verifica la firma Ed25519 y Access registra el ingreso en forma atómica. Otro intento para un boleto ya utilizado responde 200 con admitted false.',
    ...requireRole('GATE_OPERATOR'),
    requestBody: requestBody('EntryRequest', {
      scan: { value: { token, attemptId: '30de2f8c-bacc-4914-a716-37297eaedb62' } },
    }),
    responses: {
      ...sharedResponses, ...bodyResponses, ...authenticatedResponses,
      200: { description: 'Resultado del control de ingreso.', content: { 'application/json': {
        schema: schema('Admission'), examples: {
          firstEntry: { value: { ticketId, admitted: true } }, alreadyUsed: { value: { ticketId, admitted: false } },
        },
      } } },
      400: error('Campos inválidos, boleto desconocido o firma inválida.', {
        invalidInput, invalidTicket: exampleError('INVALID_TICKET', 'Firma o boleto inválido.'),
      }),
      409: error('El intento ya pertenece a otro boleto.', {
        key: exampleError('IDEMPOTENCY_CONFLICT', 'El intento pertenece a otro boleto.'),
      }),
    },
  },
};

export const spec = {
  openapi: '3.0.3',
  info: {
    title: 'AFORO API Core', version: '0.1.0',
    description: 'API del monolito modular académico. El pago es simulado. Los ejemplos son ilustrativos. Las solicitudes JSON admiten hasta ' + jsonBodyMaxBytes + ' bytes.',
  },
  servers: [{ url: '/' }],
  tags: Object.entries(docTags).map(([name, description]) => ({ name, description })),
  components: {
    schemas,
    securitySchemes: { sessionCookie:{type:'apiKey',in:'cookie',name:'aforo_session',
      description:'Cookie HttpOnly establecida al iniciar sesión. Usa Swagger en el mismo sitio que la API.'}, bearerAuth: {
      type: 'http', scheme: 'bearer', bearerFormat: 'JWT',
      description: 'Usa el token de POST /api/v1/identity/demo-session con el rol indicado en cada operación.',
    } },
    parameters: { IdempotencyKey: {
      name: 'Idempotency-Key', in: 'header', required: true, schema: schema('Identifier'),
      description: 'Identificador de reintento por comprador y operación. Usa una clave nueva para una operación nueva.',
      example: '75627d7a-bb50-4c26-b7ed-48bdf6568e25',
    } },
  },
  paths: (Object.keys(routes) as OperationId[]).reduce<Record<string,Record<string,unknown>>>((paths,operationId) => {
    const { method, path } = routes[operationId];
    const { tag, ...operation } = operations[operationId];
    (paths[path] ??= {})[method.toLowerCase()]={ operationId, tags: [tag], ...operation };
    return paths;
  },{}),
};
