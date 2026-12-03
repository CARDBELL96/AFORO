# Primera publicación de AFORO · Railway

Para Sprint 3 usa el [runbook de estabilización](../011-production-readiness/SPRINT-3-READINESS.md). Reutiliza Postgres y Redis existentes de honest-mercy/production. Los pasos históricos de aprovisionamiento aplican a un entorno vacío.

La fase 007 prepara un despliegue académico de API Core. La compra sigue usando datos ficticios y pago simulado. Reúne primero acceso autorizado a Railway, un presupuesto autorizado, el origen del frontend y una revisión de los cambios de `dev`. Railway solo puede seleccionar código publicado en su origen Git. Este trabajo permanece en la copia local.

## 1. Preparar los tres servicios

1. En el proyecto y entorno autorizados, crea dos servicios de base con **Add → Database → PostgreSQL** y **Redis**. Ponles los nombres `Postgres` y `Redis` para usar directamente las referencias de abajo. Conserva el almacenamiento de PostgreSQL. Para reproducir el laboratorio, usa el mismo mayor validado, PostgreSQL 16 y Redis 7.4. Comprueba las versiones de las plantillas antes de desplegar. Si hay datos previos, conserva su versión, indaga compatibilidad y verifica la copia de seguridad antes de cualquier cambio de versión.
2. Deja ambos servicios solo en la red privada del mismo entorno. En **Settings → Networking** comprueba que no haya TCP Proxy público en ninguno. Luego añade un servicio vacío `aforo-api`. Configura el servicio antes de lanzar el despliegue.
3. En **Settings → Source** conecta `CARDBELL96/AFORO`, selecciona rama `dev` y mantén **Root Directory = /**. El Dockerfile está en la raíz y el build lee dos archivos del catálogo Web para generar el snapshot. Usa el Dockerfile detectado y deja vacío **Custom Build Command**. Arranque por CMD de la imagen o **Custom Start Command = node dist/server.js**.
4. En **Deploy** define **Pre-Deploy Command = node dist/db/deploy.js deploy**, **Healthcheck Path = /health**, tiempo de espera 120 s y una réplica para la primera demostración. El pre-deploy tiene acceso a la red privada y su error bloquea el lanzamiento. No pongas la migración en el comando de construcción.
5. Solo para `aforo-api`, en **Networking → Public Networking → Generate Domain** genera el dominio. Anota el origen HTTPS exacto. Railway entrega el certificado en el proxy público. La aplicación usa HTTP dentro del contenedor, escucha en `0.0.0.0` y añade HSTS al recibir el protocolo HTTPS indicado por el proxy. Abre siempre los enlaces HTTPS y verifica en el entorno autorizado el comportamiento del origen HTTP.
6. Aplica las variables y despliega el commit revisado de `dev`. Para elegir el momento de la demo, controla el autodeploy desde la configuración de la rama. Revisa primero la salida de pre-deploy, luego el arranque y la respuesta de health.

Fuentes para los controles del panel. [Repositorio y rama](https://docs.railway.com/deployments/github-autodeploys) · [Dockerfile](https://docs.railway.com/builds/dockerfiles) · [Pre-deploy](https://docs.railway.com/deployments/pre-deploy-command) · [Healthchecks](https://docs.railway.com/deployments/healthchecks) · [Dominios y HTTPS](https://docs.railway.com/networking/public-networking).

## 2. Variables de API Core

| Variable | Configuración |
|---|---|
| `DATABASE_URL` | Referencia privada `${{Postgres.DATABASE_URL}}`. Confirma que el host termina en `.railway.internal` y apunta al entorno correcto. pg usa las opciones de la URL. Si el despliegue exige TLS propio en la conexión a PostgreSQL, configura CA y verificación con el proveedor. Mantén habilitada la validación de certificados. |
| `REDIS_URL` | Referencia privada `${{Redis.REDIS_URL}}`. Se admite `redis:` y `rediss:`, según el servicio. PostgreSQL sigue disponible si Redis cae. |
| `AFORO_JWT_SECRET` | Secreto aleatorio de al menos 32 bytes, estable entre réplicas y despliegues. La rotación invalida JWT activos. |
| `AFORO_OPERATOR_KEY` | Otro secreto aleatorio de al menos 24 bytes. Solo se usa desde el puesto de demostración autorizado. |
| `AFORO_CORS_ORIGINS` | Lista de orígenes HTTPS exactos del sitio Web separados por comas. Incluye esquema y dominio, omite barra final y rutas. |
| `AFORO_PUBLIC_ORIGIN` | Opcional. Origen HTTPS exacto de la API si usas un dominio personalizado para Swagger. Si se omite, se incluye `https://` + `RAILWAY_PUBLIC_DOMAIN` cuando Railway lo proporciona. |
| `AFORO_SEED_DEMO` | `1` para inicializar un catálogo académico. `0` o ausente para solo migrar. El seed llena filas faltantes y no actualiza las existentes. Tras verificar las 20 propuestas, puedes retirar el indicador para despliegues siguientes. |
| `REDIS_CATALOG_NAMESPACE` | Opcional. Identificador único por entorno, especialmente si varios servicios comparten Redis. |
| `REDIS_CATALOG_TTL_SECONDS` | Opcional, 30 por defecto. Admite 1 a 300 s. |
| `PORT` | Railway lo inyecta. Usa el mismo puerto para el tráfico y health. El perfil local usa 4310 si no hay valor. |
| `NODE_ENV` y `AFORO_HOST` | La imagen define `NODE_ENV=production`. Deja que el host use `0.0.0.0` por defecto. El modo local sigue escuchando en loopback. |

Genera los secretos en un administrador de contraseñas o mediante `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` una vez por secreto. Guarda el valor directamente en Railway y en el almacén autorizado. Las **claves Ed25519 de boletos** siguen generándose por evento en Tickets y permanecen en PostgreSQL para conservar validez al reiniciar. El esquema actual guarda el PEM privado y requiere restricción de acceso y protección de los respaldos. Un KMS o cifrado de claves a nivel de aplicación queda pendiente para un entorno de venta real. CORS restringe el navegador y es independiente de los JWT y del rol operador.

[PostgreSQL](https://docs.railway.com/databases/postgresql) · [Redis](https://docs.railway.com/databases/redis) · [Red privada](https://docs.railway.com/networking/private-networking).

## 3. Frontend estático independiente

Conecta al proveedor web autorizado el mismo commit, con raíz `frontend`, comando `npm ci && npm run build` y publicación `dist`. Configura estas dos variables **de construcción**:

| Variable pública | Valor |
|---|---|
| `VITE_AFORO_CORE` | `1` |
| `VITE_AFORO_API_ORIGIN` | Origen HTTPS generado para la API. Ejemplo ilustrativo `https://api.example.test`. Sin barra final. |

Habilita fallback de navegación SPA a `/index.html` para solicitudes de páginas que no tengan un archivo estático. La salida incluye `_redirects` para proveedores que reconocen ese formato. En otros, configura la reescritura equivalente en el panel. Prueba abrir directamente `/eventos/the-1975-aforo-sessions` y recargar. Si cambia la URL de la API, reconstruye Web. El origen del hosting debe permanecer en la lista de CORS de la API.

## 4. Verificación remota, sin carga masiva

1. Verifica `/health`, `/openapi.json`, `/docs`, `/api/v1/catalog/events` y `/metrics/cache` en el origen HTTPS. Verifica health 200 con PostgreSQL accesible y el catálogo esperado.
2. Desde el frontend público elige un sector de The 1975, añade una entrada, inicia reserva, paga en modo simulado y abre Wallet. Revisa en el navegador que el preflight de reserva permite Authorization, Content-Type e Idempotency-Key.
3. En una terminal autorizada, establece `AFORO_API_ORIGIN` al origen HTTPS y `AFORO_OPERATOR_KEY` mediante el almacén de secretos. Ejecuta `node backend/scripts/smoke.cjs` una vez desde la raíz. Crea una reserva de dos unidades en el inventario DEMO, comprueba reintentos, emisión firmada y un segundo ingreso rechazado. El script solo imprime identificadores y resultados. Los boletos consumen aforo de esa base.
4. Consulta dos veces el catálogo y compara hits y lecturas de origen. Para invalidar desde una terminal con red privada y las mismas variables, ejecuta `npm --prefix backend run cache:invalidate` si está disponible el árbol de desarrollo. La alternativa reproducible en la primera publicación es ejecutar el comando de pre-deploy con seed habilitado, que invalida tras confirmar PostgreSQL. Verifica un miss seguido de hit. Para comprobar caída remota, usa solo un entorno aislado autorizado. El laboratorio local ya comprueba el fallback y el Sprint 2 conserva la prueba de caída y recuperación real.
5. Para revertir el código, usa un despliegue revisado anterior compatible con el esquema aditivo. Conserva los datos. La huella de migración registrada impide cambiar retroactivamente la versión 001. Las futuras migraciones se agregan como versiones posteriores.

## Respaldo para la exposición

Mantén abierto el [guion local del Sprint 2](../006-api-core-sprint2/quickstart.md). Con PostgreSQL local activo y las variables locales de ese guion, ejecuta `npm --prefix backend run setup`, `npm --prefix backend run build` y `npm --prefix backend start` en una terminal. En otra, usa `VITE_AFORO_CORE=1` y elimina `VITE_AFORO_API_ORIGIN` para volver al proxy Vite. Mantén `NODE_ENV` de producción fuera de esa sesión local. Para ensayar el perfil Railway sin contenedor, ejecuta `npm --prefix backend run build:deploy` y después `npm --prefix backend run db:deploy` con `AFORO_SEED_DEMO=1` en una base de prueba.
