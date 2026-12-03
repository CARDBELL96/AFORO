# Auditoría de PostgreSQL y Redis

Corte local del 1 de diciembre de 2026. Esquema derivado de [001](../../backend/schema.sql), [002](../../backend/migrations/002-identity.sql) y [registro de migraciones](../../backend/src/db/deploy.ts). Las conexiones TCP locales a 5432 y 55432 no se establecieron. El inventario documenta **DDL implementado**, sin certificar qué versiones están aplicadas en una instancia externa, sus filas ni el estado de sus estadísticas. Hay [evidencia histórica de PostgreSQL](../../specs/006-api-core-sprint2/closure/evidence/postgres.txt) de alcance Sprint 2.

## Diccionario físico

Los campos son NOT NULL salvo los marcados con ?. PK y restricciones UNIQUE generan índices implícitos. Los índices adicionales se listan abajo. Los nombres corresponden al SQL.

| Tabla | Columnas y tipos | Claves y restricciones explícitas |
|---|---|---|
| catalog_events | id text, slug text, title text | PK id, UNIQUE slug |
| catalog_sectors | event_id text, id text, name text, price_cents integer | PK (event_id,id), FK event_id → catalog_events, precio ≥ 0 |
| sector_inventory | event_id text, sector_id text, capacity integer, sold_count integer, active_holds_count integer | PK (event_id,sector_id), tres valores ≥ 0, vendidos + retenidos ≤ capacidad, contadores DEFAULT 0 |
| reservations | id uuid, buyer_id uuid, event_id text, sector_id text, quantity integer, unit_cents integer, idempotency_key text, expires_at timestamptz, status text | PK id, UNIQUE (buyer_id,idempotency_key), FK (event_id,sector_id) → sector_inventory, cantidad 1–4, precio ≥ 0, estados PENDING_PAYMENT/CONFIRMED/EXPIRED |
| payments | id uuid, reservation_id uuid, buyer_id uuid, idempotency_key text, method text, total_cents integer | PK id, UNIQUE reservation_id y (buyer_id,idempotency_key) |
| outbox_events | id uuid, payload jsonb, processed_at timestamptz? | PK id |
| ticket_keys | event_id text, private_pem text, public_pem text | PK event_id |
| tickets | id uuid, order_id uuid, ordinal integer, event_id text, sector_id text, token text | PK id, UNIQUE (order_id,ordinal) |
| access_attempts | attempt_id uuid, ticket_id uuid, admitted boolean | PK attempt_id |
| access_admissions | ticket_id uuid, admitted_at timestamptz | PK ticket_id, fecha DEFAULT now() |
| identity_users | id uuid, email text, display_name text, password_hash text, role text, verified_at timestamptz?, created_at timestamptz | PK id, UNIQUE email, correo en minúsculas, roles FAN/GATE_OPERATOR, DEFAULT FAN y fecha now() |
| identity_sessions | digest text, user_id uuid, expires_at timestamptz | PK digest, FK user_id → identity_users ON DELETE CASCADE |
| identity_challenges | user_id uuid, purpose text, digest text, issued_at timestamptz, expires_at timestamptz, attempts integer | PK (user_id,purpose), FK user_id → identity_users ON DELETE CASCADE, verify/reset, intentos 0–5 DEFAULT 0 |
| identity_limits | bucket text, count integer, expires_at timestamptz | PK bucket, count > 0 |
| identity_audit | id bigint GENERATED ALWAYS AS IDENTITY, user_id uuid?, action text, occurred_at timestamptz | PK id, FK user_id → identity_users ON DELETE SET NULL, fecha DEFAULT now() |
| ticket_wallet_entries | ticket_id uuid, buyer_id uuid, unit_cents integer, issued_at timestamptz | PK y FK ticket_id → tickets, precio ≥ 0, fecha DEFAULT now() |
| aforo_schema_migrations | version text, checksum text, applied_at timestamptz | PK version, fecha DEFAULT now(), creada por el ejecutor |

| Índice adicional | Clave y predicado |
|---|---|
| reservation_expiry | expires_at WHERE status = PENDING_PAYMENT |
| reservation_buyer_event | (buyer_id,event_id) |
| reservation_sector | (event_id,sector_id) WHERE status = PENDING_PAYMENT |
| identity_sessions_user | user_id |
| identity_sessions_expiry | expires_at |
| identity_reset_digest | UNIQUE digest WHERE purpose = reset |
| identity_limits_expiry | expires_at |
| ticket_wallet_buyer | (buyer_id,issued_at DESC) |

## Modelo entidad-relación físico

Solo se conectan claves foráneas declaradas. Las entidades aisladas siguen siendo parte del modelo.

```mermaid
erDiagram
  catalog_events ||--o{ catalog_sectors : contiene
  sector_inventory ||--o{ reservations : respalda
  identity_users ||--o{ identity_sessions : abre
  identity_users ||--o{ identity_challenges : recibe
  identity_users o|--o{ identity_audit : registra
  tickets ||--o| ticket_wallet_entries : proyecta
  payments {
    uuid id PK
  }
  outbox_events {
    uuid id PK
  }
  ticket_keys {
    text event_id PK
  }
  access_attempts {
    uuid attempt_id PK
  }
  access_admissions {
    uuid ticket_id PK
  }
  identity_limits {
    text bucket PK
  }
  aforo_schema_migrations {
    text version PK
  }
```

Vínculos de aplicación sin FK: catálogo y sector de inventario comparten IDs, pago referencia reserva, pago y outbox comparten ID, boleto usa orden del pago y evento/sector, Access usa ID de boleto, Wallet usa comprador. Los compradores históricos de sesión académica pueden carecer de fila en Identity. No añadir FKs masivamente hasta conciliar esas poblaciones y decidir las fronteras entre módulos.

## Inicialización y concurrencia

- [Exportador DEMO](../../backend/scripts/export-demo.ts) deriva el catálogo de Web. El despliegue con seed habilitado inserta eventos, sectores e inventario bajo bloqueo asesor de seed, conserva filas existentes y solicita invalidación tras el COMMIT. La lectura pública excluye IDs de carga con prefijo load-. No se exportaron datos de una instancia.
- El migrador serializa con bloqueo asesor y SHA-256 por versión. La adopción de un esquema preexistente sin historial exige comparar sus definiciones antes de registrar la base. CREATE IF NOT EXISTS no comprueba equivalencia.
- [Reservas](../../backend/src/modules/reservations/application/facade.ts) usa READ COMMITTED y transacciones, bloqueos asesores por comprador/clave y comprador/evento, bloqueo de fila de inventario y reloj PostgreSQL. Cuota de cuatro por **evento**, sumando confirmadas y pendientes vigentes, incluso entre sectores. Expira a 600 s, recupera cupo al operar y por mantenimiento. Precio queda congelado en unit_cents. La lectura de precio sucede antes de la transacción de hold.
- [Pagos](../../backend/src/modules/payments/application/facade.ts) confirma bajo bloqueo de inventario y graba pago/outbox en la misma transacción. Importe a partir del precio congelado. [Composición](../../backend/src/core.ts) despacha en otra transacción y reintenta pendientes. El bloqueo de fila del outbox y el único orden/ordinal sostienen la repetición. Un pago puede haber confirmado si falla su despacho y el cliente debe recuperar con idempotencia.
- [Access](../../backend/src/modules/access/infrastructure/postgres.ts) serializa por attempt_id, conserva respuesta del mismo intento y usa unicidad por ticket para impedir dos admisiones en línea. El intento guarda resultado, sin marca temporal, dispositivo, puerta u operador. El tiempo queda únicamente en la admisión ganadora.
- [Identity](../../backend/src/modules/identity/infrastructure/postgres.ts) usa bloqueo de cuenta para cambios sensibles y límites persistidos. [Tickets](../../backend/src/modules/tickets/infrastructure/postgres.ts) guarda claves Ed25519 por evento y concentra emisión y lectura de Wallet.

## Redis

[Adaptador](../../backend/src/modules/catalog/infrastructure/redis.ts) y [Cache-Aside](../../backend/src/modules/catalog/application/cache-aside.ts). Redis 7.4 opcional, clave aforo:catalog:v1:{namespace}:events, TTL predeterminado 30 s y rango 1–300. Usa lectura de PostgreSQL ante fallo, invalidación por marca y escritura condicional mediante Lua. Métricas en proceso. Ni expiración efectiva de reservas ni idempotencia ni admisión dependen de Redis. No hubo conexión local a 6379/56379 en este corte.

## Riesgos para integrar

| Riesgo | Condición de aceptación futura |
|---|---|
| Borradores se publicarían en el listado actual si se insertan directamente en catalog_events | Estado de publicación explícito, proyección pública y filtro uniforme para detalle/lista/reserva |
| Precio consultado antes de bloquear la reserva, aceptable en catálogo fijo | Definir versión/oferta y punto de vigencia al habilitar edición, preservar importe de holds activos |
| Capacidad editable frente a reservas y pagos concurrentes | Usar la fachada Reservations y el mismo bloqueo, impedir bajar de vendidos + retenidos válidos |
| Duplicados y huérfanos entre requerimientos nuevos y datos históricos | Reconciliación por IDs, diferencias y recuentos, FKs donde sean coherentes, restricciones nuevas validadas antes del corte |
| PEM privado en PostgreSQL, token firmado y datos de sesión sensibles | Control de acceso y respaldos, política de rotación y revocación de clave y conservación del historial |
| Outbox pendiente sin índice parcial y sondeo por réplica | Evaluar backlog e índice por evidencia antes de aumentar carga. Registrar lag y tasa de errores |
| Sin organizaciones, puertas, asignaciones ni protección relacional por organización | Propiedad verificable, claves únicas y consultas con ámbito, pruebas de integridad y aislamiento |

Para cerrar la inspección física, usar una conexión autorizada de solo lectura y consultar en una transacción READ ONLY: current_database y versión, information_schema.columns, pg_constraint con pg_get_constraintdef, pg_indexes y versiones del ledger. Comparar con DDL y tomar solo recuentos agregados de tablas operativas. Sin copiar filas de usuarios, QR ni material criptográfico.
