# Contratos y migración 003

El prefijo de todas las rutas es /api/v1. Las mutaciones y lecturas privadas usan sesión HttpOnly de una cuenta verificada. Los organizadores están limitados a su membresía. El estado GATE_OPERATOR de una membresía no habilita el JWT académico ni cambia el rol global FAN de la cuenta.

| Rutas | Módulo / requisito | Contrato |
|---|---|---|
| GET y POST /studio/organizations | Identity, ST-01 | Lista membresías propias o crea una organización y su titular |
| POST /studio/workspace | Catalog, ST-01/02/04 | organizationId → recintos, eventos privados y proyección de inventario, ventas simuladas y asistencia |
| POST /studio/venues y /studio/events | Catalog, ST-02 | organizationId, id opcional, details. El vínculo de recinto y medios se coteja por organización |
| POST /studio/publish | Catalog → Reservations, ST-03 | organizationId e id de borrador → eventId. Publicación repetible, oferta e inventario en transacción |
| GET /catalog/published | Catalog → Reservations, ST-03 | Metadatos públicos y precio en céntimos. Disponibilidad informativa. La reserva decide el último cupo |
| POST /studio/media y /studio/media/read | Catalog, ST-05 | Carga base64 JPG/PNG/WebP hasta 2 MiB, lectura por ámbito |
| GET /catalog/media?id=… | Catalog, ST-05 | Portada o banner referenciado por publicación. La organización conserva los demás recursos privados |
| POST /studio/ai/{status,events/proposal,events/refine,venues/suggest,sales/insights} | Catalog, ST-05 | organizationId y request versionado donde aplica. Límite por proceso y organización. Sin escrituras automáticas |
| POST /studio/assignments | Identity → Access, AC-01 | Cuenta verificada (correo), evento publicado propio, puerta y sector; establece membresía de operación y asignación |
| GET /gate/assignments | Access, AC-01 | Asignaciones de la cuenta con membresía vigente |
| POST /gate/history | Access, AC-04 | assignmentId → hasta 50 intentos persistidos y admisiones totales |
| POST /gate/scan | Access → Tickets, AC-02/03 | assignmentId, attemptId UUID, token firmado. Respuesta {ticketId,admitted}. Códigos para otro evento, sector, puerta, token inválido, anulación y reintento incompatible |

Ver [OpenAPI](../../backend/src/openapi.ts), [registro de rutas](../../backend/src/http-contract.ts) y [prueba integrada](../../backend/tests/ecosystem.test.cjs).

## DDL aditivo

Las 17 tablas de 001 y 002, incluido el registro del migrador, se preservan. 003 añade ocho tablas, índices de consulta y created_at nullable en payments para conservar pagos anteriores sin atribuirles una fecha artificial. Se mantiene la huella original de 001 y 002. La oferta publicada usa UUID estable del borrador bajo prefijo studio-, conserva un snapshot del recinto y es inmutable en este corte.

```mermaid
erDiagram
  identity_organizations ||--o{ identity_memberships : incluye
  identity_users ||--o{ identity_memberships : integra
  identity_organizations ||--o{ catalog_venues : posee
  identity_organizations ||--o{ catalog_media : posee
  identity_organizations ||--o{ catalog_studio_events : posee
  catalog_venues o|--o{ catalog_studio_events : vincula
  catalog_events o|--o| catalog_studio_events : publica
  identity_memberships ||--o{ access_gate_assignments : faculta
  catalog_studio_events ||--o{ access_gate_assignments : asigna
  access_gate_assignments ||--o{ access_gate_log : registra
  access_attempts ||--o| access_gate_log : atribuye
  tickets ||--o| ticket_revocations : contiene
```

La admisión conserva la PK de ticket_id existente. El intento, el resultado y el vínculo atribuido a puerta se persisten en una sola transacción. Las relaciones de medios dentro de JSON se validan en Catalog. El adaptador media usa PostgreSQL en el perfil inicial, con un límite por imagen. Un proveedor de objetos puede sustituir ese adaptador posteriormente.

## Identidad y operación de equipos

POST /api/v1/studio/team recibe organizationId y lista id, nombre, correo, rol y estado de cada miembro. POST /api/v1/studio/team/status recibe organizationId, memberId y suspended booleano. Ambos requieren una sesión verificada y el rol ORGANIZER en la misma organización.

## Revocación definitiva de operadores

La migración aditiva 007 registra fecha de revocación y distingue la acción en el historial existente. La revocación conserva el operador, los puestos y las admisiones históricas. El contrato team/status acepta revoke=true con suspended=true. El operador revocado no puede reactivarse ni reasignarse con la ruta existente. Studio permite buscar por nombre o correo y filtrar por estado.

## Contratos de operación

- POST /api/v1/studio/operations devuelve inventario, actividad de los últimos 100 intentos y una página de hasta 25 boletos. Acepta organización, evento, sector, prefijo o fragmento de UUID y número de página.
- POST /api/v1/studio/settings lee o guarda nombre, correo y logotipo de una organización. La actualización se audita. El logotipo es un medio privado de la organización.
- CSV de Entradas exporta la página visible. Audiencia exporta únicamente agregados, con compradores únicos por evento o sector. El histórico de compradores omite boletos sin registro en Wallet.

POST /api/v1/studio/assignments/list recibe organizationId. POST /api/v1/studio/assignments/revoke agrega assignmentId. Ambas operaciones requieren organizador de la misma organización. La reasignación del mismo puesto revocado devuelve conflicto.
