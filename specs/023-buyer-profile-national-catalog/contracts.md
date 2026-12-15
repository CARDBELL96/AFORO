# Contratos y arquitectura de la fase 023

## Identity

La cookie de sesión existente identifica la cuenta propietaria. El cuerpo nunca selecciona el usuario de destino.

| Operación bajo /api/v1/identity | Datos | Resultado |
| --- | --- | --- |
| GET /profile | Cookie | Nombre, correo, verificación y campos privados de perfil. |
| POST /profile | Campos editables de perfil. | Guarda nombre, teléfono, avatar, ciudad y preferencias. Los campos omitidos conservan su valor. |
| POST /request-email-change | Nuevo correo y contraseña actual. | Conserva el correo vigente hasta validar el nuevo. |
| POST /confirm-email-change | Código de seis dígitos. | Verifica el correo nuevo y revoca otras sesiones. |
| POST /revoke-other-sessions | Objeto vacío. | Conserva la sesión actual. |
| POST /change-password | Contraseña actual y nueva. | Cambia el hash, invalida desafíos pendientes de recuperación y cambio de correo y cierra todas las sesiones. |

El código de cambio vence en diez minutos y admite cinco intentos. Se almacena un digest vinculado al usuario y al nuevo correo. La confirmación consume el código, cambia el correo e invalida las otras sesiones en la misma transacción.

## Catalog

GET /api/v1/catalog/published conserva su contrato e incorpora los campos opcionales demo, territory, originalSlug, tags, accent y distrito del recinto. Las ilustraciones se sirven desde /api/v1/catalog/media con el mismo mecanismo de Studio.

El seed usa los IDs base y claves estables para las nuevas publicaciones. Crea una organización académica aislada sin asignar membresías. En una transacción agrega publicaciones, inventario, sectores y recursos visuales. Preserva filas preexistentes y se detiene al alcanzar 200 publicaciones futuras activas. Una base preexistente puede tener otra distribución. PostgreSQL aporta disponibilidad y Redis invalida la caché auxiliar tras confirmar la transacción.

Web conserva fotos editoriales acreditadas para los 20 eventos base. Las nuevas composiciones geométricas son originales de AFORO y se autorizan para su uso académico en esta plataforma. Las fichas DEMO usan ubicaciones territoriales referenciales y carecen de coordenadas de calle.

## Complemento al nivel C4 de código

- Identity HTTP llama a Accounts. Accounts usa los puertos IdentityRepository, IdentityStore e IdentityMail. PgIdentityStore adapta PostgreSQL y registra auditoría. LocalMail entrega en un buzón local.
- Catalog publica a través de PgStudioCatalog y obtiene disponibilidad por el puerto existente de inventario. Studio mantiene los alcances de organización y Web lee el catálogo público.
- Las relaciones externas y contenedores de C1 y C2 se preservan. Estas extensiones siguen [ADR-001](../../docs/complementos/adrs/ADR-001-seleccion-estilo-monolito-modular.md) y [ADR-002](../../docs/complementos/adrs/ADR-002-adopcion-arquitectura-hexagonal.md).

## Decisiones

- Ciudad admite texto de hasta 100 caracteres para incluir localidades sin eventos actuales.
- Guardados conserva la persistencia existente del navegador. Wallet e historial usan la sesión de API Core.
- Studio aplica los permisos de la organización titular. La asignación de operadores y organizadores usa su flujo de administración.
