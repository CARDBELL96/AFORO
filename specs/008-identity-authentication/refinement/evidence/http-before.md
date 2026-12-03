# Diagnóstico del registro antes de la corrección

26 de noviembre de 2026 · Loopback · Cuenta sin datos enviados.

| Destino | Solicitud | Resultado observado |
|---|---|---|
| API 4310, PID 8880 | `GET /health` | 200, `aforo-api-core`. |
| API 4310, PID 8880 | `GET /openapi.json` | 200, JSON, sin `POST /api/v1/identity/register`. |
| API 4310, PID 8880 | `POST /api/v1/identity/register` con `{}` | 404 `NOT_FOUND`, «Recurso no encontrado». |
| Vite 4182, PID 12000 | Misma solicitud POST y mismo cuerpo | 404 `NOT_FOUND`. |
| Vite 4182 | `GET /openapi.json` | 200 HTML del fallback SPA. El OpenAPI se consulta en la API. |

El proceso 8880 arrancó el 25 de noviembre a las 16:56. En la misma inspección, el archivo compilado del workspace del 26 de noviembre ya contenía el contrato de registro. El proxy original enviaba `/api/v1` a 4310.

Al arrancar la API nueva, una nueva conexión PostgreSQL de lectura falló. El log de PostgreSQL registraba la ausencia de los archivos de programa `share/timezone` y `share/timezonesets`. Se repusieron los directorios de programa faltantes desde el mismo paquete portátil local y se verificó `SELECT 1`, preservando el directorio de datos. La migración aditiva pudo aplicarse después.
