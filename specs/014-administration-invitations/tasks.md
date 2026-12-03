## Tareas

- [x] Implementar y probar emisión manual, cancelación y aceptación de invitaciones verificadas.
- [ ] Implementar Administrador Plus, propietarios y gestión global.
- [ ] Validar en navegador y preparar promoción con respaldo.

## Evidencia

Chrome autenticado en PostgreSQL local confirmó el resumen de Administrador Plus, la aceptación de un enlace con el correo ya verificado, la asignación a una puerta, la admisión y el rechazo del reingreso. Las capturas del recorrido no contienen el enlace. La integración REST cubre registro del operador después de emitir la invitación, rechazo antes de verificar el correo, aceptación concurrente, destinatario incorrecto, vencimiento, cancelación y denegación entre organizaciones.

[Administrador Plus](evidence/studio-administrador-plus.png) · [Aceptación de invitación](evidence/studio-invitacion-aceptada.png) · [Equipo](evidence/studio-equipo-operador-asignado.png) · [Access](evidence/access-entrada-usada.png)

Pendientes: gestión global de organizaciones y cuentas, propietarios, control del último propietario y último administrador en operaciones de baja, renovación de invitaciones y entrega externa por Resend. Producción conserva su revisión anterior.

Resultado final local: API Core 37/37 con PostgreSQL y Redis, Studio 33/33, Access 4/4 y Web 75/75. Compilaciones exitosas. Migraciones 010 y 011 ejecutadas en esquemas de ensayo. Producción sin cambios.

La UI permite renovar enlaces pendientes o vencidos. El nuevo token no aparece en la lista ni en Git. La integración comprueba aislamiento y evita dos renovaciones concurrentes de la misma invitación.

Se incorporaron controles globales, propietarios y auditoría en la migración 012. Validar la entrega externa de Resend por separado de la aceptación local.

## Verificación y publicación de controles globales

- [x] Gestión global de organizaciones, cuentas, propietarios y permisos globales, con auditoría.
- [x] Verificar protección del último propietario y administrador en API Core.
- [x] Renovar invitaciones y conectar entrega Resend con alternativa manual.
- [x] Chrome autenticado, migraciones restauradas y humo público de cuentas académicas.
- [x] Confirmar entrega institucional y habilitar la primera cuenta Administrador Plus verificada.

API Core 37/37, Studio 33/33, Access 4/4 y Web 75/75. Producción aplica 001 a 012 y ejecuta v1.0.2. La cuenta inicial aún requiere verificación externa y por ello no se ha concedido su autorización global. El registro operativo y la reversión están en la fase 012.

### Correo institucional de Administrador Plus

Resend rechaza con HTTP 403 destinatarios externos a la cuenta remitente mientras se use resend.dev. El registro de la cuenta propietaria de Resend recibió el código de Identity con evento delivered. El remitente temporal sigue restringido hasta verificar un dominio propio. Las invitaciones externas mantienen la alternativa de enlace privado y requieren un correo verificado por Identity.

La cuenta personal pendiente quedó suspendida mediante una transacción comprobada sin membresías ni permisos globales. Se invalidaron un desafío y dos sesiones, con registro de auditoría. Se conservó su fila. La cuenta institucional se registró con credenciales nuevas en el almacén protegido y debe completar el código antes de recibir autorización global.

Resultado de producción: la cuenta institucional verificó su correo y recibió la autorización global mediante el script auditado. Studio confirmó login HTTP 200, resumen global HTTP 200 con 20 eventos, logout HTTP 200 y rechazo HTTP 401 tras revocar la sesión. El login anterior quedó rechazado con HTTP 401.
