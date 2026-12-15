# Reverificación de promoción · SEC-028-01 a SEC-028-04

La auditoría independiente de 030 consigna los cuatro hallazgos como «cerrados en código». La auditoría de 028 conserva el dictamen de bloqueo. Solicitar a Carbon un dictamen de promoción que vincule los cuatro criterios de 028 con la revisión candidata y deje constancia de su decisión.

| Hallazgo | Evidencia que debe atestiguar Carbon |
| --- | --- |
| SEC-028-01 | Prueba de invalidación conjunta de `:events` y `:published` desde el CLI y las réplicas. |
| SEC-028-02 | Rechazo de TTL fuera de 1 a 60 segundos y de entradas no enteras. |
| SEC-028-03 | Resultado A/B gzip existente y medición de JavaScript inicial que incluye entradas de precarga. |
| SEC-028-04 | Pruebas de listas de ETag, HTTP 304, exposición CORS y límites de texto. |

La suite local de API Core obtuvo 66 de 66 con PostgreSQL y Redis. El [resultado de 028](results.md) conserva las mediciones previas. Esta nota prepara la revisión independiente. P2 queda fuera del alcance.
