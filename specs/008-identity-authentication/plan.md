# Plan 008

Usar un adaptador HTTP dentro de API Core, un servicio de aplicación de Identity con puertos para repositorio, criptografía y correo, y adaptadores PostgreSQL, Argon2id y Resend. Guardar solo huellas de sesión, OTP y recuperación. Mantener el usuario como identificador estable del comprador. Web conserva el carrito en su almacén existente y reanuda acciones locales tras autenticar.

Validar primero la experiencia de cuenta, después integración HTTP y esquema PostgreSQL. La política de correo usa el outbox local explícito para ensayos. Las pruebas externas quedan ligadas al dominio y credenciales autorizados.

## Refinamiento

Extraer una composición compartida de las pantallas de credenciales y mantener el perfil en la navegación comercial. Comprobar el contrato publicado por el proceso activo y reproducir la solicitud a través del proxy de desarrollo. Registrar nuevas capturas, resultados HTTP y evidencia de persistencia en `refinement/`.

## Plan incremental · 2026-12-02

1. Consultar cotización autenticada mediante Reservations y PostgreSQL. Mantener Catalog como origen del precio mediante su fachada y comprobar el precio esperado al crear una reserva con la misma transacción de inventario.
2. Reutilizar formularios y sesión de Identity en un diálogo nativo. Capturar la intención en memoria y consumirla una vez al confirmar una sesión verificada. Mantener rutas dedicadas, autenticación FAN y modo local.
3. Conectar taquilla, ficha rápida, carrito, checkout, perfil y Wallet al diálogo. Derivar el historial de compras de los boletos autenticados.
4. Verificar contratos, regresión de módulos, navegador en escritorio y móvil y flujos de correo de laboratorio.

## Perfil persistente

La migración aditiva 004 agrega el teléfono opcional. Identity actualiza el perfil dentro de una transacción auditada. Los clientes reutilizan la sesión con cookie y el contrato OpenAPI de API Core.

## Identidad y operación de equipos

La migración aditiva 006 incorpora un campo de fotografía acotado. Se amplía únicamente el límite de cuerpo del endpoint de edición de perfil.
