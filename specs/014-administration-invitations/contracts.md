# Contratos y modelo

- POST /api/v1/studio/team/invitations rota la consulta de invitaciones sin exponer su digest. Los sufijos create y cancel emiten o cancelan un enlace. El sufijo accept exige sesión y coincidencia de correo verificado, aplica caducidad y consume el token junto con la inserción de la membresía.
- GET /api/v1/studio/admin/overview exige un usuario verificado con autorización global persistida. Devuelve indicadores de Identity y hasta cien organizaciones.
- Migraciones 010 y 011 agregan invitaciones y autorización global. 009 sigue siendo la migración de revocación individual de puestos.

## Permisos

| Capacidad | Cuenta verificada | Organizador de la organización | SUPER_ADMIN |
| --- | --- | --- | --- |
| Aceptar enlace dirigido a su correo | Sí | Sí | Sí |
| Emitir y cancelar invitaciones | No | Sí | Solo si posee además la membresía autorizada |
| Ver resumen global | No | No | Sí |
| Escanear una entrada | Solo con membresía activa y puesto autorizado | Según su membresía | Según su membresía |

El enlace constituye una entrega manual. El destinatario nuevo establece su contraseña con el registro y completa el correo de verificación de Identity. La alternativa manual no sustituye ese correo. Resend con remitente de prueba sigue sujeto a su restricción de entrega a terceros.

## Inicialización controlada

1. Preparar una cuenta AFORO verificada por Identity y aplicar la migración 011.
2. Cargar DATABASE_URL desde el mecanismo protegido del entorno. Definir AFORO_ADMIN_EMAIL con el correo de esa cuenta.
3. Ejecutar node backend/scripts/bootstrap-global-admin.cjs desde la raíz. El script registra la concesión inicial y rechaza inicializaciones posteriores.
4. Ingresar en Studio con la cuenta y su contraseña existente. API Core determina la ruta global.

POST /api/v1/studio/team/invitations/renew recibe organizationId e invitationId. El organizador de la misma organización puede reemplazar una invitación pendiente o vencida. Una sola sentencia cancela el enlace anterior y emite otro por 24 horas, conservando correo, nombre y rol.

## Controles globales

La migración 012 agrega suspensión global de cuentas y organizaciones, propietarios y auditoría. El adaptador serializa mutaciones sensibles con un bloqueo transaccional compartido con el script de inicialización. El servidor impide retirar o suspender al último administrador activo y retirar o suspender al último propietario activo. Una suspensión de cuenta invalida sus sesiones, y una suspensión organizacional desautoriza las operaciones de Studio y Access. Los eventos y el historial permanecen en PostgreSQL.

POST /api/v1/studio/admin/action admite crear y renombrar organizaciones, suspender y reactivar organizaciones y cuentas, añadir o retirar propietarios y conceder o retirar administración global. El listado incluye cuentas, organizaciones y las últimas operaciones auditadas. Se conservaron las organizaciones existentes. Al migrar, un único organizador activo es identificable como propietario inicial; los casos ambiguos requieren designación explícita desde Administrador Plus.

Para intentar entrega de invitaciones con Resend, configurar AFORO_STUDIO_ORIGIN con el origen exacto de Studio ya autorizado en CORS. Si el proveedor rechaza el mensaje o falta la configuración, se devuelve únicamente el estado de entrega manual. La aceptación por Resend no confirma entrega al buzón.
