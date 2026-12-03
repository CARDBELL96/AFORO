# ADR-007 · Despliegue académico temporal en Consumption

**Fecha**: 2026-12-02  
**Estado**: Aceptado para el despliegue académico. La verificación por servicio se registra en la fase 012.

## Contexto

AFORO necesita disponibilidad web durante un mes y mantener separada la contingencia Railway. El grupo rg-aforo de la suscripción Azure for Students permite contener el consumo de infraestructura de este ensayo.

## Decisión

Alojar el mismo API Core en Azure Container Apps Consumption, westus, con 0,5 vCPU, 1 GiB y una réplica como máximo. Configurar cero réplicas mínimas fuera de la evaluación y una en la evaluación. Reutilizar Neon, Upstash, GHCR y Vercel Hobby. PostgreSQL conserva multimedia y autoridad transaccional. Los frontends mantienen el proxy del mismo origen y Core conserva su política de orígenes y sesiones.

Establecer alertas sobre 35 USD mensuales y revisar al fin del mes. Detener la aplicación conserva la configuración y las bases externas. Las alertas por sí solas no detienen el gasto.

## Justificación y consecuencias

Consumption factura por uso y carece de un proceso permanente al escalar a cero. El arranque en frío y la pausa del trabajo de fondo se aceptan fuera de la evaluación. PostgreSQL verifica el vencimiento de las reservas y conserva los eventos de integración para su recuperación. El perfil Dedicated y un nuevo registro o almacén añaden costo y operación sin ser necesarios para este ensayo. Los ADR 001–006 siguen vigentes.

[Contenido operativo de la fase 012](../../../specs/012-azure-vercel-cloud/ops.md).

## Revisión autorizada de región y prioridad operativa

Azure for Students bloqueó eastus2 mediante Allowed resource deployment regions. West US fue seleccionado entre las regiones permitidas porque comparte la menor estimación de precio con Brazil South y conserva las conexiones en EE. UU. con Neon y Upstash en Ohio. La decisión inicial de eastus2 se conserva como antecedente en la fase 012.

La evaluación mantiene una réplica activa de 0,5 vCPU y 1 GiB como punto de partida. Se ajustan los recursos ante evidencia de saturación o reinicios. El presupuesto mensual de 35 USD sigue activo. El escalado a cero corresponde a la operación fuera de la evaluación. El entorno se aprovisiona en West US y el estado efectivo se consigna en el informe operativo.

## Estado de la ejecución (2 de diciembre de 2026)

API Core opera públicamente en Azure Container Apps (West US, Consumption, 0,5 vCPU, 1 GiB, una réplica, digest sha256:44596a61…3e) y los tres clientes en Vercel con proxy del mismo origen. Redis (Upstash) y Resend verificados. Se confirma esta decisión sin cambios de arquitectura. Limitación vigente: el remitente esend.dev solo entrega al titular de la cuenta Resend, y Neon y Upstash se mantienen en Ohio. Evidencia en [ops.md](../../../specs/012-azure-vercel-cloud/ops.md).

## Evidencia pública del catálogo y las cuentas

El despliegue conserva el monolito en West US. Al 2 de diciembre de 2026, Core publicó 20 eventos académicos. Se verificaron el acceso de compradores, organizadores y operadores y el recorrido de admisión con rechazo de duplicados. Véase [fase 012](../../../specs/012-azure-vercel-cloud/ops.md).
