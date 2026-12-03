# AFORO Intelligence — Arquitectura

## Componentes

```mermaid
flowchart LR
  UI["Builder / Recinto / Ventas"] --> Hook["Cliente HTTP y cancelación"]
  Hook --> HTTP["Middleware Node de Vite"]
  HTTP --> Service["Servicio + contratos"]
  Service --> Adapter["AIProvider"]
  Adapter --> Gemini["Gemini REST"]
  Service --> Validator["Validación estricta"]
  UI --> Draft["Revisión humana → borrador local"]
  Draft --> Domain["Reglas del recinto y guardado de evento"]
```

```mermaid
sequenceDiagram
  actor O as Organizadora
  participant UI as Studio
  participant API as Controlador local
  participant G as Gemini
  O->>UI: Solicita generación
  UI->>API: POST con versión 1 y datos
  API->>API: Valida origen, tamaño, límites y esquema
  API->>G: Prompt y esquema JSON
  G-->>API: Propuesta estructurada
  API->>API: Valida tipo, campos y reglas semánticas
  API-->>UI: Resultado con modo y versión
  O->>UI: Selecciona y aplica cambios
  UI->>UI: Actualiza borrador con reglas del dominio
```

## Organización y contratos

- server/config.ts selecciona adaptador y límites. vite.config.ts hospeda el controlador en desarrollo y vista previa con Node y TypeScript en loopback.
- server/aiController.ts controla solicitudes, origen, límites, cancelación y registros. server/aiService.ts construye el prompt, aplica timeout, valida la respuesta y adapta Gemini a AIProvider. El proveedor determinista se inyecta exclusivamente en pruebas.
- src/aiContracts.ts define los esquemas y la validación compartida. src/eventProposal.ts aplica únicamente campos editoriales aprobados. Los cambios visuales son opcionales y los eventos anteriores cargan con los predeterminados.
- src/intelligence.tsx maneja estado de disponibilidad, generación, cancelación y errores. Los paneles viven en el asistente, el editor SVG y Ventas.

| Endpoint | Entrada v1 | Resultado v1 |
|---|---|---|
| GET /api/ai/status | Sin cuerpo | mode: generative, test o not_configured |
| POST /api/ai/events/proposal | Brief de concepto y preferencias | Campos editoriales e identidad |
| POST /api/ai/events/refine | Brief, campo permitido y texto actual | Únicamente el campo solicitado |
| POST /api/ai/venues/suggest | Plantilla, aforo, dimensiones, categoría, sectores y preferencias | Plantilla, distribución conceptual y sectores con capacidad entera, precio y color |
| POST /api/ai/sales/insights | Métricas y series DEMO, sectores numerados y métodos agregados | Resumen, observaciones, rendimiento, recomendaciones, alertas y limitaciones |

POST recibe { version: 1, data }. Éxito devuelve { version: 1, mode, data }. Error usa { version: 1, error } y estado HTTP. Los contratos delimitan claves, tipos, enumeraciones, tamaños y texto plano. El recinto verifica suma y nombres de sectores. La aplicación utiliza geometrías SVG preexistentes, valida superposiciones y bloquea reemplazos cuando el plano tiene compromisos. El análisis de ventas utiliza céntimos y cálculos de la app. El contexto limita la serie a 36 puntos y el desglose a 24 sectores, mantiene los totales y usa números en lugar de etiquetas introducidas por usuarios.

## Seguridad y operación

La clave vive en variables privadas del backend y se envía mediante cabecera al endpoint fijo de Gemini por HTTPS. Las peticiones de usuario se tratan como datos. El adaptador no habilita herramientas. Los resultados solo se muestran como texto y valores de un conjunto acotado. La API solo atiende desde loopback con validación de host y origen. Rechaza cuerpos grandes y limita frecuencia y concurrencia en memoria. La cancelación del cliente y el timeout se propagan al fetch. Los registros contienen ruta conocida, estado y tiempo. El reintento es explícito y conserva el borrador. Estos controles corresponden a un entorno local, sin autenticación multiusuario.

## Alcance y evolución

Sin dependencias nuevas. Node aporta fetch y cancelación, y Vite evita dos procesos y CORS. Gemini puede rechazar un esquema o modelo por disponibilidad, credencial o cuota. El estado de configuración no constituye una prueba de generación. Las propuestas de recinto son conceptuales y la identidad comercial se previsualiza en Studio. El modelo no genera imágenes ni altera transacciones. Las respuestas completas se quedan en memoria y se persisten únicamente los cambios aplicados mediante el borrador o guardado existente.

Una integración futura con AFORO Core puede montar el mismo contrato y adaptador en una API autenticada, asociar solicitudes a organización, verificar permisos y presupuesto por cuenta, aplicar observabilidad y auditar únicamente los cambios aprobados. Core debe ser autoridad de inventario, reservas y pagos. El protocolo de propuestas conserva la revisión humana y valida cambios contra el estado vigente antes del guardado.

## Evolución en Beta 3.1

Se mantiene la versión 1 de los contratos. La creación asistida prioriza la descripción libre y presenta los demás campos bajo un control de expansión. La vista previa aplica campos válidos a una copia del evento. El borrador solo se actualiza cuando se aplica una selección explícita. Una regeneración retira la selección anterior de ese campo. La identidad se refleja también en tarjetas y en las imágenes de portada y banner. Los tratamientos emplean filtros CSS sobre imágenes disponibles.

La materialización de propuestas de recinto ajusta el tamaño de las figuras en conflicto y valida el resultado en cada intento. Mantiene plantilla, ventas, reservas, precios y capacidades bajo las reglas existentes. Si persiste un conflicto geométrico, la propuesta queda para consulta. El controlador acepta el tipo JSON con parámetros como charset y conserva las restricciones de host y origen. El GET de estado funciona sin Origin en loopback y sigue rechazando orígenes ajenos.

## RC1

La confirmación aplica los campos válidos seleccionados y conserva el respaldo de los colores aceptados. El dominio del evento almacena esa paleta y los detalles de planificación de forma opcional. El estudio visual usa SVG determinista para eventos nuevos sin imágenes. La futura extracción de Vite y los requisitos de autenticación, autorización y persistencia se detallan en [INTEGRATION-READINESS.md](INTEGRATION-READINESS.md).
