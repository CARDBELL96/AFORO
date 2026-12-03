# Arquitectura objetivo · Evolución del C2 y C3 de AFORO

El [informe de integración 009/010](../../specs/009-studio-integration/report.md) documenta el corte conectado implementado y el alcance pendiente. Este documento conserva la propuesta arquitectónica de la auditoría.

Esta propuesta desarrolla el [C2 existente](../04-modelo-c4/Nivel2-DiagramadeContenedores.md), la [matriz frontend–módulo de C3](../04-modelo-c4/Nivel3-Diagrama-de-Componentes.md), la [Constitución 1.0.0](../../.specify/memory/constitution.md) y [ADR-001 a ADR-006](../complementos/adrs/). El estilo, los límites y los adaptadores aprobados siguen siendo la base. Los contratos nuevos se especificarán mediante SDD.

```mermaid
flowchart LR
  W["Web · compradores"] --> API
  S["Studio · organizadores · RC1 por incorporar"] --> API
  A["Access · operador · PWA pendiente"] --> API
  subgraph Core["API Core · un proceso Node/TypeScript"]
    API["HTTP REST y OpenAPI"]
    I["Identity · sesión y ámbito"]
    C["Catalog · eventos y recintos"]
    R["Reservations · inventario y holds"]
    P["Payments · confirmación y outbox"]
    T["Tickets · firma y pases"]
    X["Access · admisión y conciliación"]
    API --> I & C & R & P & T & X
    R --> C
    P --> R
    P -->|"Outbox"| T
    X --> T
  end
  Core --> PG[("PostgreSQL · autoridad")]
  C --> Redis[("Redis · proyección pública")]
  I --> Mail["Resend · Identity"]
  C -.-> Media["Objetos multimedia · propuesta"]
  C -.-> AI["Gemini · adaptador propuesto"]
  S -.-> Geo["Maps/Places · opcional"]
  A -.-> IDB[("IndexedDB en dispositivo · ADR-006")]
```

## Límites y responsabilidades

- **Identity** conserva cuenta/UUID y sesión de 008. Añadir organización, membresía y roles contextuales, con autorización denegada por defecto. Resolver membresía desde sesión, verificar ámbito de recurso y acción, y aplicar segregación de permisos entre administración, edición, consulta y operación de puerta. El seleccionador de organización del cliente solo expresa intención. El servidor comprueba el vínculo en cada operación. Pedir revalidación según política de revocación.
- **Catalog** conserva IDs de eventos/sectores. Añadir propietario, borradores, publicación, recinto, geometría versionada, snapshot geográfico y metadatos de medios. Aplicar validación de dominio a los valores aceptados de IA. Distribuir solamente la proyección pública publicada. Separar lectura editorial y disponibilidad informativa. Definir con SDD compatibilidad de slug y el tratamiento de eventos DEMO.
- **Reservations** mantiene autoridad de cupo y precio fijado en hold. Studio solicita cambios por fachada. Revalidar versión de oferta y aforo en la transacción, en orden estable de bloqueos por sector. Conservación de compromisos y precios de reservas activas. El caso de publicación coordina Catalog y Reservations dentro del monolito, con una unidad de trabajo donde sea necesaria.
- **Payments y Tickets** conservan pago simulado, outbox, firma y consulta de Wallet. Cada módulo aporta agregados con ámbito a Studio mediante contratos de lectura. No trasladar ventas calculadas del laboratorio. Mantener claves de boletos y pases históricos. Cualquier pasarela real requiere su alcance propio de ADR-004.
- **Access** es titular de asignaciones operativas y bitácora de admisión. Verificar identidad, asignación vigente, turno, puerta, evento/sector y estado del boleto. Validar firma y existencia mediante Tickets y aplicar unicidad central. Auditar intentos con actor, recurso, puerta, fecha y resultado. Coordinar estados del ticket con el [ADR-005](../complementos/adrs/ADR-005-criptografia-entradas-qr.md) y RN-07. Conservar reintentos del mismo intento sin generar otra admisión.

Aplicar controles de propiedad y relaciones por organización en el modelo y los casos de uso. Asegurar predicados de ámbito en adaptadores, índices compuestos y validación de enlaces de recursos. Evaluar RLS como defensa adicional solo tras probar su compatibilidad con pooling y transacciones. Reservas y pagos consultan recursos publicables y usan identidad de comprador, mientras cada reporte de Studio aplica alcance organizativo. Mantener PostgreSQL y Redis privados en el esquema de 007.

## Operación desconectada

Implementar por etapas según [ADR-006](../complementos/adrs/ADR-006-persistencia-operacion-offline-access.md). El primer corte conectado muestra fallo de conectividad y mantiene el identificador de un reintento ambiguo. El posterior modo offline usa padrón versionado/restringido por la asignación, claves públicas Ed25519, caducidad y bitácora en IndexedDB. Prevención de repetición local, reconciliación idempotente y registro de discrepancias entre terminales. La unicidad global inmediata solo puede garantizarse cuando las terminales consultan la autoridad compartida. Aplicar zonificación y política operativa de decisiones provisionales definida en ADR-006.

## Integraciones complementarias

- **Gemini**. Conservar los esquemas y la revisión humana del laboratorio. Incorporar el adaptador saliente al proceso de Core bajo casos de uso autorizados. Las sugerencias editoriales/recinto se asocian a Catalog y ventas a una composición de lecturas de los módulos propietarios. No mantener transacciones abiertas durante llamadas externas. Controlar contexto, cuotas por organización, tiempos, cancelación y datos agregados. Configuración y secretos en servidor.
- **Multimedia**. Interfaz de objetos desde Catalog y metadatos de propiedad/estado en PostgreSQL. Almacén de objetos opcional por configuración, con cargas autorizadas, verificación de tipo, dimensiones, tamaño, integridad y derechos. Publicar solo derivados aprobados. Limpieza de objetos sin referencia mediante tarea repetible y política de retención. Proveedor pendiente.
- **Geografía**. Mantener entrada manual y snapshot confirmado del evento. Adaptador Maps/Places opcional, datos de origen propio separados de referencias de proveedor. Validar antes del despliegue sus derechos, atribución, almacenamiento y cuota. La clave de navegador es restringible y separada del secreto Gemini.
- **Identidad visual**. Tres aplicaciones especializadas con marca editorial y tokens compatibles, cada una con su propio flujo. Mantener Web y su modo DEMO. Evaluar los recursos de RC1 y conservar sus composiciones al cambiar las fuentes de datos. PWA de Access orientada a legibilidad, accesibilidad y respuesta visible en puerta.
