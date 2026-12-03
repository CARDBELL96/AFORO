# Plan técnico

1. Inventariar recursos y confirmar la suscripción, permisos, ramas y dominios. Calcular costo antes de crear recursos.
2. Inspeccionar Neon con lectura de esquema y ensayar migraciones en una instancia aislada. Utilizar conexión directa con TLS para el cambio aprobado. Confirmar Upstash mediante Redis TCP/TLS y validar el adaptador desde Core.
3. Construir, ejecutar migraciones y comprobar health, Swagger y caché en una red Docker aislada. Publicar solo el artefacto aprobado.
4. Desplegar Core por digest, configurar secretos en Azure y usar CORS con dominios de los tres clientes. Configurar alertas y una réplica.
5. Preparar artefactos estáticos de los tres clientes con proxy del mismo origen, probar y publicar previa autorización. Ejecutar el recorrido conectado.

## Constitución

El backend conserva monolito modular y puertos existentes. Persistencia y reglas transaccionales conservan su autoridad. Se mantienen la simulación de cobro, la bitácora histórica y los ADR. El informe separa validación local, publicación y evidencia cloud.

## Ajuste de capacidad y costo

Iniciar con 0,5 vCPU y 1 GiB, una réplica como máximo y mínimo cero en operación ordinaria. Usar la opción de evaluación para mantener una réplica activa. El plan escalado a cero puede arrancar en frío y pausa la tarea de mantenimiento hasta que vuelve a atender solicitudes. PostgreSQL conserva la autoridad de vigencia de las reservas y los eventos de outbox pendientes quedan persistidos. Mantener un límite de alertas de 35 USD por mes sin añadir servicios de pago. Ver [ADR-007](../../docs/complementos/adrs/ADR-007-despliegue-academico-consumption.md).

## Autorización de West US

La alternativa original eastus2 fue denegada por la política de regiones de Azure for Students. Dirección autorizó elegir una región permitida. Se seleccionó West US y se fija una réplica durante la evaluación para evitar arranques en frío. El presupuesto de 35 USD sigue activo. Los 0,5 vCPU y 1 GiB son el punto de partida y se revisarán con evidencia. Se mantiene el proxy del mismo origen y Railway como contingencia.

## Recuperación editorial

Contrastar títulos, categorías, recintos y disponibilidad con el catálogo publicado. Preservar el aprovisionamiento y los activos existentes. Validar la proyección y recompilar exclusivamente Web ante diferencias en producción. Ejecutar una compra simulada sobre un evento existente con credenciales protegidas.
