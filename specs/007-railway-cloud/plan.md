# Plan de despliegue

Imagen Node 22 multietapa con el backend compilado, dependencias de ejecución y snapshot DEMO generado desde el catálogo. Railway ejecuta el migrador dentro de su red privada con el comando pre-deploy. Un volumen de PostgreSQL conserva datos y claves. Redis actúa como caché opcional para la salud. TLS público en el edge de Railway, CORS por origen exacto y frontend estático separado.

La capa de composición valida configuración. El adaptador HTTP controla disponibilidad y CORS. El migrador usa PostgreSQL para su registro de cambios. El cliente web solo recibe origen público e interruptor. Sin cambios a ADR, identidad del catálogo ni reglas de negocio. La infraestructura remota se configura únicamente tras autorización.
