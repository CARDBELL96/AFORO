# Cobertura automatizada de AFORO

Fecha de verificación: 2026-12-03. Rama: dev. Todas las operaciones de base de datos se ejecutaron en PostgreSQL local con una base exclusiva de pruebas y Redis local.

## Línea base y resultado

| Medición API Core | Aprobadas | Fallidas | Omitidas | Sentencias | Ramas | Funciones | Líneas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Medición histórica informada | — | — | — | 29,73 % | 18,72 % | 18,34 % | 30,05 % |
| Diagnóstico sin variables, en sandbox de ejecución | 19 | 4 | 16 | 25,12 % | 13,57 % | 15,59 % | 25,39 % |
| Línea base integrada, instrumentación JavaScript previa | 39 | 0 | 0 | 76,51 % | 65,65 % | 84,40 % | 76,18 % |
| Suite ampliada, mapeada a TypeScript | 55 | 0 | 0 | 80,13 % | 71,68 % | 86,12 % | 85,16 % |

Jest condicionaba 16 casos de integración a `DATABASE_URL`, `REDIS_URL` o ambas. La ejecución diagnóstica sin servicios también mostró errores de acceso a servidores HTTP loopback dentro del sandbox de ejecución. La ejecución con servicios y acceso local confirmó 39 casos antes de editar la suite. La comparación de porcentajes también refleja el cambio de instrumentación y la inclusión de `server.ts`. No se atribuye el incremento completo a los nuevos tests.

## API Core por módulo

| Módulo | Líneas antes (JS) | Sentencias después | Ramas después | Funciones después | Líneas después (TS) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Access | 90,12 % | 93,42 % | 75,93 % | 100,00 % | 98,46 % |
| Catalog | 61,27 % | 66,94 % | 59,36 % | 69,16 % | 73,77 % |
| Identity | 70,68 % | 82,40 % | 75,59 % | 91,72 % | 87,25 % |
| Payments | 89,08 % | 90,80 % | 84,55 % | 95,45 % | 94,44 % |
| Reservations | 94,35 % | 94,26 % | 88,00 % | 100,00 % | 99,03 % |
| Tickets | 93,94 % | 95,52 % | 88,24 % | 100,00 % | 98,18 % |
| Core, HTTP, arranque, configuración y base de datos | 87,15 % | 81,95 % | 78,48 % | 81,25 % | 85,56 % |
| Aplicación y dominio de los módulos | — | 86,40 % | 73,15 % | 90,98 % | 90,58 % |

Los porcentajes agregan líneas, funciones y ramas cubiertas sobre las instrumentadas, evitando promediar porcentajes de archivos. Para la meta del 90 % se eligió medir líneas de los archivos de aplicación y dominio. Esta medida no representa el porcentaje de reglas funcionales agotadas ni el de ramas críticas.

## Evidencia por flujo

| Área | Evidencia |
| --- | --- |
| Identity | 70,68 % | Registro, verificación, login, modo académico FAN, caducidad y rotación de clave provisional, cambio obligatorio, revocación de sesión, suspensión y borrado lógico. Se bloquean la administración sin privilegios, la pérdida del último administrador o propietario y el acceso cruzado entre organizaciones. |
| Studio y Catalog | Creación y edición de borrador, publicación, retiro de cartelera por archivo o cancelación, restauración, borrado sin dependencias y rechazo con historial. Invitaciones, membresías y asignación y revocación de puertas verificadas por HTTP. |
| Reservations y Payments | Competencia por cupos, límite por comprador, expiración, pago simulado, Sandbox controlado, validación de firma, rechazo de vendedor ajeno, importe insuficiente, idempotencia y cero entradas antes de acreditar. |
| Tickets y Access | Firma QR, token malformado o alterado, primer canje, rechazo del duplicado concurrente, intento reutilizado para otro boleto, evento o sector incompatible, operador suspendido, asignación revocada y boleto revocado. El rechazo persiste con una nueva instancia y conexión al mismo PostgreSQL. |
| Infraestructura | Migraciones reales, Redis con TTL e invalidación, lectura vía PostgreSQL ante fallo de Redis, configuración cloud y local, OpenAPI, permisos HTTP y respuestas ante fallos del proveedor controlado. |

El ciclo de vida verifica cancelación de evento y revocación explícita de una entrada como operaciones separadas. Las pruebas no verifican la entrega externa de notificaciones de Mercado Pago o Resend. Catalog requiere más casos de edición, errores y operaciones administrativas pese a alcanzar las metas globales.

## Clientes

| Aplicación | Aprobadas | Fallidas | Omitidas | Ramas | Funciones | Líneas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Web | 81 | 0 | 0 | 86,25 % | 81,64 % | 94,37 % |
| Studio | 38 | 0 | 0 | 64,52 % | 90,00 % | 91,33 % |
| Access | 90,12 % | 5 | 0 | 0 | 84,09 % | 100,00 % | 98,73 % |

Node reporta únicamente código de `src` cargado durante las pruebas. Estas cifras no miden la superficie completa de componentes y pantallas. Incluyen pruebas de contrato con archivos de interfaz y no representan cobertura de navegación. No hay una línea base histórica comparable para los clientes.

## Reproducción

Desde la raíz del repositorio y con Node.js 22, Docker y las dependencias de los tres proyectos instaladas:

```powershell
$env:AFORO_DB_PASSWORD = 'aforo_local_test'
docker compose -f backend/compose.yaml up -d --wait
docker compose -f backend/compose.yaml exec -T postgres createdb -U aforo aforo_test
$env:DATABASE_URL = 'postgresql://aforo:aforo_local_test@127.0.0.1:55432/aforo_test'
$env:REDIS_URL = 'redis://127.0.0.1:56379'
$env:AFORO_REQUIRE_INTEGRATION = '1'
npm --prefix backend run build
Push-Location backend
npm run db:migrate
Pop-Location
npm --prefix backend run check
npm run check
npm --prefix studio run build
npm run check:access
node scripts/coverage-clients.cjs
```

Crear la base solo en la primera ejecución. Si los puertos están ocupados, usar un override de Compose con puertos loopback libres y ajustar las variables. La medición se hizo en 55532 y 56479 mediante un proyecto Compose separado. La contraseña en el ejemplo corresponde únicamente a un laboratorio local descartable.

API Core genera `backend/coverage/index.html`, `coverage-summary.json`, `coverage-final.json` y `lcov.info`. Los reportes TAP y LCOV de los clientes quedan en `backend/coverage/clients/`. El workflow existente guarda esos archivos en el artefacto `aforo-coverage`. El cambio de workflow se verificó localmente, sin ejecución remota.

Para la prueba autenticada en Chrome, mantener las variables locales anteriores y ejecutar:

```powershell
$env:AFORO_BROWSER_EVIDENCE = Join-Path $env:TEMP 'aforo-coverage-browser'
$env:AFORO_ADMIN_E2E = '1'
$env:AFORO_BROWSER_FAKE_QR = '1'
node specs/009-studio-integration/browser-smoke.cjs
```

El ensayo arranca sus propios servidores y usa una cámara virtual. Cada ejecución utiliza usuarios y entradas creados en un esquema de pruebas. El directorio de capturas se mantiene fuera del repositorio y de los artefactos de CI.

Resultado de Chrome: catálogo y Studio autenticados, lector con cámara virtual, un ingreso confirmado, segundo ingreso rechazado al reenviar manualmente, perfil persistido y sesión revocada tras cerrar sesión. Las primeras ejecuciones esperaban textos de admisión obsoletos. Se actualizaron las aserciones para comprobar los mensajes que Access muestra ahora. Queda fuera de esta evidencia el ensayo con cámara física.
