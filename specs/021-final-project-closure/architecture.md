# Arquitectura implementada · corte de cierre

## C1 · Contexto

```mermaid
flowchart LR
  C[Comprador] --> A[AFORO]
  O[Organizador] --> A
  G[Operador de puerta] --> A
  P[Administrador Plus] --> A
  A --> M[Mercado Pago Sandbox]
  A --> E[Resend]
  A --> I[Gemini opcional]
```

Los proveedores son fronteras de integración. La presencia del código de un adaptador no certifica que la credencial del proveedor esté habilitada.

## C2 · Contenedores y despliegue

```mermaid
flowchart LR
  W[Web · Vercel] -->|HTTPS y REST| B[API Core · Azure Container Apps]
  S[Studio · Vercel] -->|HTTPS y REST| B
  G[Access · Vercel] -->|HTTPS y REST| B
  B -->|Transacciones| P[(PostgreSQL · Neon)]
  B -. Cache aside .-> R[(Redis · Upstash)]
  B -->|Solo servidor si se configura| I[Gemini]
  B -->|Flujo de prueba| M[Mercado Pago Sandbox]
  B -->|Correo de identidad| Em[Resend]
```

La configuración cloud se distingue del estado observado en [evidencia Azure](evidence/azure.json). El entorno local de 019 replica el mismo monolito y observa failover separado. La API contiene persistencia multimedia PostgreSQL para Studio; no se representa Blob Storage como implementado.

## C3 · Componentes y consumidores

```mermaid
flowchart TB
  Web[Web] --> Catalog
  Web --> Reservations
  Web --> Payments
  Web --> Tickets
  Web --> Identity
  Studio[Studio] --> Catalog
  Studio --> Identity
  Studio --> Access
  App[Access App] --> Access
  App --> Identity
  subgraph Core[API Core · monolito modular]
    Catalog
    Reservations
    Payments
    Tickets
    Access
    Identity
    Reservations -->|Consulta oferta| Catalog
    Payments -->|Confirma reserva| Reservations
    Payments -->|Outbox y emisión| Tickets
    Access -->|Verifica firma y entrada| Tickets
    Catalog -->|Puerto AIProvider| Gemini[Adaptador Gemini]
  end
```

Los clientes llaman a adaptadores HTTP, no directamente a las clases. Studio obtiene proyecciones de ventas, reservas y admisiones a través de operaciones compuestas por API Core. Access consulta su asignación y opera con autorización de Identity. La tarea periódica de API Core procesa expiración y outbox; no es un séptimo módulo ni un despliegue separado. Consultar [composición](../../backend/src/core.ts), [servidor](../../backend/src/server.ts) y [OpenAPI](../../backend/src/openapi.ts).

## C4 · Reserva en el código

```mermaid
flowchart LR
  Http[httpServer] --> R[Reservations]
  R --> Port[ReservationPort]
  Pg[PgReservations] -. implementa .-> Port
  Pg --> P[(PostgreSQL)]
  R --> D[Reglas de dominio de aforo y cantidad]
```

Las clases y puertos se verifican en [fachada](../../backend/src/modules/reservations/application/facade.ts) y [adaptador PostgreSQL](../../backend/src/modules/reservations/infrastructure/postgres.ts).

## Modelo persistente

```mermaid
erDiagram
  catalog_events ||--o{ catalog_sectors : FK
  sector_inventory ||--o{ reservations : "FK compuesta"
  reservations ||..o| payments : "id lógico único"
  payments ||..o{ tickets : "orden y ordinal únicos"
  payments ||..o| outbox_events : "id de orden compartido"
  tickets ||..o| access_admissions : "ticket_id PK"
  tickets ||..o{ access_attempts : "ticket_id lógico"
  identity_organizations ||--o{ identity_memberships : FK
  identity_users ||--o{ identity_memberships : FK
  identity_organizations ||--o{ catalog_venues : FK
```

Las líneas continuas marcadas FK representan restricciones físicas; las punteadas describen correlación de aplicación y unicidad, no una FK del esquema base. Las reglas se verifican en [DDL base](../../backend/schema.sql) y [migraciones](../../backend/migrations).

## Secuencia comercial

```mermaid
sequenceDiagram
  participant W as Web
  participant R as Reservations
  participant P as PostgreSQL
  participant Pay as Payments
  participant T as Tickets
  participant A as Access
  W->>R: Reserva con clave de idempotencia
  R->>P: Bloqueo de inventario y retención con TTL
  W->>Pay: Pago simulado
  Pay->>P: Confirmar reserva, pago y outbox
  Pay->>T: Procesar orden y emitir una vez por ordinal
  T-->>W: Entrada firmada en Wallet
  A->>P: Canje atómico del ticket
  A->>P: Segundo intento con el mismo ticket
  P-->>A: Ya admitido
```

El modelo registra la simulación académica. Las llamadas al proveedor Sandbox usan la confirmación acreditada antes de emitir. PostgreSQL conserva la autoridad sobre el inventario, pagos confirmados y canjes.

## Dominio y subdominios

Con un dominio autorizado, asignar el nombre principal a Web y preparar subdominios para Studio, Access y API. Registrar en los proveedores los nombres aprobados y tomar de Vercel y Azure los registros DNS exactos que indiquen sus paneles. Tras validar propiedad y certificados administrados, mantener los aliases previos durante el corte, actualizar el origen de API consumido por los clientes y registrar las cuatro comprobaciones HTTPS y la lista CORS efectiva. El procedimiento conserva los nombres públicos actuales como ruta de rollback. El detalle operativo está en [fase 012](../012-azure-vercel-cloud/ops.md).

La consulta Azure observó modo Single con una réplica mínima y una máxima, puerto interno 4310, 0,5 vCPU y 1 GiB. Azure devolvió la revisión más reciente pero un valor nulo para la revisión lista. La respuesta HTTP 200 acredita alcance público en el momento de la sonda. Antes de evaluar escalar, medir conexiones efectivas por réplica y reservar margen para migraciones y operación sobre el límite de Neon. Comprobar readiness, reinicio gradual y distribución de tráfico antes de recomendar dos réplicas activas. Mantener PostgreSQL como fuente de verdad durante el cambio.
