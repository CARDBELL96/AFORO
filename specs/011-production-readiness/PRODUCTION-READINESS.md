# Preparación para producción

## Configuración y recuperación

1. Usa Node 22 y los lockfiles. Compila los tres clientes y Core. El [laboratorio 009](../009-studio-integration/quickstart.md) reproduce el entorno. Para Railway sigue [fase 007](../007-railway-cloud/railway.md).
2. Configura secretos en el servidor, orígenes exactos para CORS y HTTPS. PostgreSQL y Redis permanecen en red privada. Studio y Access requieren un proxy de mismo origen para /api/v1. Elige topología y prueba cookies antes de publicar. Restringe clave de Maps por sitio y API, y Gemini/Resend al servidor.
3. Aplica 001–003 en ensayo con el migrador y verifica /health y /metrics/cache. Comprueba la caída de Redis con PostgreSQL accesible. Replica _headers en el proveedor cuando no los lea directamente. Verifica CSP, HSTS y cámara con HTTPS real.
4. Define RPO/RTO y copias cifradas de PostgreSQL. La copia incluye blobs y material de firma Ed25519 que exige protección. El ensayo local con pg_dump/pg_restore recuperó 25 tablas, un evento, un boleto y una admisión. La firma del boleto se verificó sobre la copia. Queda pendiente repetir el simulacro con los controles y respaldos del proveedor. [Resultado](evidence/restore.json).
5. Configura monitoreo de /health, alertas por 5xx, disponibilidad y retención. Core atiende SIGTERM y SIGINT. Prueba quiescencia y cierre de conexiones en el proveedor final.

[Configuración Core](../../backend/.env.example) · [Web](../../frontend/.env.example) · [Studio](../../studio/.env.example).

## Condiciones pendientes

Confirmar titular, identificación, contacto, responsable del tratamiento, conservación, transferencias y canal para ejercer derechos ARCO. Validar aplicabilidad del Libro de Reclamaciones para una futura venta en línea. La edición académica conserva pagos simulados. Referencias oficiales [Ley 29733](https://www.gob.pe/institucion/congreso-de-la-republica/normas-legales/243470), [DS 016-2024-JUS](https://www.gob.pe/institucion/anpd/normas-legales/6554453-16-2024-jus), [Código del Consumidor](https://www.gob.pe/institucion/indecopi/normas-legales/1244218-29571/) y [Ley 32495](https://leyes.congreso.gob.pe/Documentos/2021_2026/ADLP/Texto_Consolidado/32495-TXM.pdf).

Faltan pruebas en el proveedor final, restauración, alertas externas, cámara física, datos de campo, credenciales de servicios habilitados y evaluación de licencias de medios para publicación. Las metas Lighthouse se evalúan en el [informe de calidad](QUALITY-AUDIT.md).
