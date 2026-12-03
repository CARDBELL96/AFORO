# Ejecutar AFORO en modo conectado

Node 22 y una base local aislada. Instala las dependencias en frontend, backend y studio con npm ci desde sus respectivos directorios. Access usa Vite, TypeScript y jsQR del frontend comprador. Usa [Compose](../../backend/compose.yaml) si Docker está disponible y una base creada para esta prueba. Si utilizas PostgreSQL portátil, arráncalo en loopback con un clúster separado. Proporciona DATABASE_URL mediante el entorno. REDIS_URL es opcional.

## API Core

Configura los valores de entorno en una terminal local. Conserva las credenciales fuera de Git.

| Variable | Perfil de ensayo |
|---|---|
| PORT | 4311, o un puerto libre |
| DATABASE_URL | Base aislada de PostgreSQL, con nombre terminado en _test para el script de navegador |
| REDIS_URL | Redis de la prueba, opcional |
| AFORO_JWT_SECRET y AFORO_IDENTITY_SECRET | Dos secretos distintos, de al menos 32 bytes |
| AFORO_IDENTITY_ENABLED | 1 |
| AFORO_WEB_ORIGIN | http://127.0.0.1:5173 |
| AFORO_CORS_ORIGINS | Orígenes exactos http://127.0.0.1:5173,http://127.0.0.1:5175,http://127.0.0.1:5176 |
| AFORO_MAIL_OUTBOX | Archivo temporal fuera del repositorio, para leer códigos y enlaces ficticios |
| AFORO_SEED_DEMO | 0 para empezar solo con publicaciones de Studio. 1 para cargar el catálogo académico histórico por separado |
| AI_MODEL y GEMINI_API_KEY | Opcionales. Solo Core recibe la credencial. El modo de edición manual sigue operativo |

```powershell
npm --prefix backend run build:deploy
npm --prefix backend run db:deploy
npm --prefix backend start
```

Comprueba /health y /docs en la API. El migrador verifica huellas de 001, 002 y 003. Las inserciones de prueba y migraciones automáticas de Jest están destinadas a bases aisladas. El buzón solo admite desarrollo local.

## Clientes

Usa una terminal por cliente. Define AFORO_DEV_API_TARGET como el origen HTTP local de Core en cada terminal.

- Web, 5173. Define VITE_AFORO_CORE=1 y VITE_AFORO_PUBLISHED_CATALOG=1. Ejecuta npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort. VITE_AFORO_IDENTITY queda activado por defecto. Si se omite el indicador de catálogo publicado se conserva el catálogo Web histórico.
- Studio, 5175. Define VITE_AFORO_STUDIO_CORE=1 y ejecuta npm run dev:studio. Sin el indicador se conserva el laboratorio local para comparar. Maps es opcional mediante VITE_GOOGLE_MAPS_KEY y VITE_GOOGLE_MAPS_MAP_ID con credencial autorizada y restringida. El modo manual no la requiere.
- Access, 5176. Ejecuta npm run dev:access. Usa 127.0.0.1 para la cámara en contexto seguro local. Puedes introducir el token manualmente si el dispositivo no concede permiso. El navegador comparte cookies entre puertos del mismo host. Usa perfiles separados para los tres actores si vas a operar en paralelo.

Registra y verifica cuentas ficticias en Web. En Studio entra con una cuenta verificada, crea organización, recinto y borrador con una fecha, asigna el recinto y revisa los sectores. Publica. Asigna por correo una cuenta ya verificada a evento, puerta y sector. Compra desde la ficha pública con la cuenta compradora. Abre Wallet y valida con el operador en Access. Otro intento sobre la misma entrada debe mostrar «Entrada previamente utilizada». Actualiza Studio para observar la venta y la admisión.

Para la prueba automatizada de navegador, compila Core y ejecuta node specs/009-studio-integration/browser-smoke.cjs desde la raíz con DATABASE_URL de loopback y base terminada en _test. Usa sus propios procesos, puertos Vite 15173/15175/15176, directorio temporal de Chrome y esquema aislado. El script deja capturas y un JSON en evidence. La variable AFORO_BROWSER_EXECUTABLE permite elegir la instalación de Chrome.
