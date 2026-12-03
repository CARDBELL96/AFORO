# Contingencia de exposición sin alojamiento

## Preparación

Preinstala Node 22, dependencias desde lockfiles y las imágenes PostgreSQL 16 y Redis 7.4. El [Compose de 007](../../backend/compose.yaml) crea datos locales persistentes. Si Docker no está disponible, usa binarios locales de esos mayores en loopback con un clúster separado. Verifica que los puertos 4311, 5173, 5175 y 5176 están libres antes del arranque.

Crea backend/.env.local a partir del [ejemplo](../../backend/.env.example). Agrega AFORO_DB_PASSWORD para Compose, una DATABASE_URL sobre 127.0.0.1:55432/aforo_demo con la misma contraseña, REDIS_URL=redis://127.0.0.1:56379 y dos secretos de servidor distintos de al menos 32 bytes. AFORO_MAIL_OUTBOX debe ser una ruta absoluta temporal con acceso restringido. Usa datos ficticios.

```powershell
docker compose --env-file backend/.env.local -f backend/compose.yaml up -d
npm ci --prefix backend
npm ci --prefix frontend
npm ci --prefix studio
npm --prefix backend run build:deploy
node --env-file=backend/.env.local backend/dist/db/deploy.js migrate
node --env-file=backend/.env.local backend/scripts/schema-status.cjs
node --env-file=backend/.env.local scripts/run-local.mjs
```

El lanzador local exige bases de loopback y corta sus procesos al cerrar. Activa Web conectado, Studio y Access. Mantiene Gemini, Maps y Resend desactivados y la autenticación usa el buzón local. Abrir /health en 4311 y las tres páginas con 127.0.0.1. La conexión Redis local es auxiliar. El ensayo utiliza publicación real de un evento ficticio en Studio; el catálogo conectado no requiere sembrar publicaciones previas. Para modo comprador histórico, AFORO_SEED_DEMO=1 permite conciliar el catálogo histórico en la base de ensayo y Web puede iniciar con su catálago DEMO según la guía 007.

Registra tres cuentas ficticias en Web y lee sus códigos en el buzón. Asigna puertas desde Studio. Usa tres perfiles de navegador. El mismo host comparte cookies entre puertos y las sesiones de perfiles separados evitan intercambiar accidentalmente los roles.

## Copia y restauración

Con Compose, genera pg_dump en un archivo dentro del contenedor, transfiere con docker compose cp y guarda cifrado. Alternativamente, usa pg_dump -Fc con PGHOST, PGPORT, PGDATABASE, PGUSER y pgpass con permisos restringidos. Omite contraseñas de argumentos y salidas. Restaura con pg_restore --exit-on-error --no-owner en una base nueva, nunca sobre la base operativa. Comprueba huellas 001–003, relaciones, conteos y firma QR antes de usar la copia. El [ensayo 011](evidence/restore.json) recuperó 25 tablas y validó una entrada restaurada.

## Guion de cinco minutos

- 0:00–0:50 · Abrir Studio como organizador. Mostrar recinto manual y evento ficticio. Publicar con sector y precio.
- 0:50–1:45 · Abrir Web como comprador. Buscar el evento publicado, elegir sector y reservar.
- 1:45–2:30 · Confirmar pago simulado. Abrir Wallet y mostrar QR de ensayo.
- 2:30–3:30 · En Access elegir la puerta asignada y leer QR o pegar el código. Mostrar admisión confirmada y segundo escaneo rechazado.
- 3:30–4:30 · Regresar a Studio y actualizar ventas, aforo y asistencia. Explicar que Core mantiene unicidad e inventario en PostgreSQL.
- 4:30–5:00 · Mostrar /health y explicar el respaldo local. Con la instalación previamente preparada, el circuito principal no llama a Gemini, Maps, Resend ni servicios de alojamiento.

Si falla la red de la exposición, usa los tres perfiles en el mismo equipo y entrada manual. Si se necesita celular, sigue la [guía HTTPS](ACCESS-HTTPS.md).
