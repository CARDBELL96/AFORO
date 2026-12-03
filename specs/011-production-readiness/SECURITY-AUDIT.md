# Auditoría de seguridad

Referencia [OWASP Top 10 2025](https://owasp.org/projects/top-ten). Evidencia local y revisión defensiva del código.

| Riesgo | Control comprobado o implementado | Riesgo pendiente |
|---|---|---|
| Acceso roto | Cookie, identidad, roles y alcance 008–010. Prueba con dos organizaciones, puerta asignada y boleto de uso único. | Administración de bajas, anulación y revocación operativa. |
| Configuración | CORS por origen exacto, origen obligatorio para POST con cookie en producción, no-store, CSP, antiembebido, nosniff y HSTS condicional. Swagger usa nonce. | Validar HTTPS y cabeceras detrás de un proxy confiable. Completar CSP de Studio según sus integraciones. |
| Dependencias | npm Audit detectó Vite moderada en Web y cross-spawn crítica en Core. Las correcciones compatibles eliminaron ambas. Quedan 18 hallazgos moderados vinculados al árbol de pruebas Jest en el análisis completo de Core. | Probar una actualización compatible de Jest y automatizar revisión continua. |
| Identidad y secretos | Argon2id, huellas HMAC, cookie HttpOnly/Secure, QR Ed25519, OTP y límites persistentes. Ejemplos de entorno sin secretos. | Rotación de claves, abuso distribuido y política de IP detrás del proxy. |
| Inyección y multimedia | SQL parametrizado, texto escapado, JPG/PNG/WebP, 2 MiB por archivo y hasta 256 imágenes o 128 MiB por organización, bajo un bloqueo transaccional. | Decodificación/normalización en servidor, cuota global, retención y análisis de contenidos. |
| Integridad | Concurrencia, idempotencia, TTL, compra académica, emisión y registro atómico se validan con Jest. Precio e inventario los decide Core. | Restauración de respaldo y operación offline fuera del corte. |
| Registros y excepciones | ID de solicitud y JSON de estado/duración. Error interno genérico y sin cuerpo de solicitud, QR, cookies ni parámetros en este registro. | Alertas, retención y ensayo de respuesta a incidentes. |

[Prueba de transporte](../../backend/tests/readiness.test.cjs) · [Prueba del ecosistema](../../backend/tests/ecosystem.test.cjs). Las reglas de _headers se deben aplicar en el proveedor elegido. robots.txt controla rastreo y los permisos de aplicación controlan el acceso.

npm Audit con dependencias de producción reportó cero en Web y Core tras la actualización. El análisis completo de Studio reportó cero. El análisis completo de Core conserva los 18 avisos moderados indicados. Access usa el paquete jsQR incluido en la auditoría completa de Web.
