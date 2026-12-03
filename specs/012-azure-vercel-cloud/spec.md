# Despliegue académico en Azure y Vercel

El despliegue reutiliza API Core, PostgreSQL como autoridad, Redis como caché auxiliar y los tres clientes existentes. Railway sigue como respaldo.

- F01. Inventariar primero los recursos de la suscripción Azure for Students, Neon y Vercel. Reutilizar los recursos compatibles.
- F02. Validar migraciones por versión y checksum contra Neon. Verificar TLS, disponibilidad y caché de Upstash por separado.
- F03. Compilar y probar el contenedor Linux x64. Publicar la etiqueta v1.0.0 previa autorización y desplegar por digest.
- F04. Azure westus, rg-aforo, aforo-api-core, perfil Consumption, 0,5 vCPU y 1 GiB. Puerto 4310, HTTPS, readiness HTTP y una réplica durante la evaluación.
- F05. Desplegar Web, Studio y Access en Vercel previa autorización, con proxy del mismo origen para las cookies existentes.
- F06. Verificar registro y flujo completo con datos académicos y conservar evidencia reproducible. Presupuesto de 100 USD y alertas. Mantener el adaptador multimedia PostgreSQL mientras Blob carezca de implementación y pruebas.

## Ahorro para el primer mes

- F07. Mantener un único entorno Consumption en westus. Configurar hasta una réplica y escalar a cero fuera de la evaluación. Activar una réplica mínima durante la evaluación. Evitar instancias dedicadas, registros persistentes de pago y un segundo registro de imágenes.
- F08. Estimar 30 días con las tarifas regionales verificadas. Configurar un presupuesto mensual de 35 USD con alertas. Al cierre del periodo, detener únicamente la aplicación si procede. Conservar los datos y los recursos de contingencia.

## Recuperación editorial y cuentas académicas

- F09. Conservar las 20 propuestas originales. La proyección Web mantiene las fichas y fotografías de F2 y usa el identificador, precio y aforo de Core para vender en modo simulado.
- F10. Reutilizar las tres cuentas académicas protegidas y comprobar perfil, gestión en Studio, asignaciones y validación en Access.
