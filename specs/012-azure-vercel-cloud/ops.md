# Despliegue cloud de AFORO

Fase 012 · 2 de diciembre de 2026 · Rama `dev`.

## Evidencia local y remota

| Verificación | Resultado |
| --- | --- |
| Neon | Proyecto `hidden-sea-54510961`, `aforo-production`, en AWS Ohio. Rama `production`, base `neondb`, PostgreSQL 18.7. Conexión directa TLS 1.3 con certificado validado. El esquema público tenía cero tablas antes de migrar. El registro confirmó 001-sprint2-baseline, 002-identity y 003-ecosystem. Catálogo con cero eventos y sin carga DEMO. |
| Upstash | La primera entrada correspondía al API REST de Upstash. La comprobación TLS requiere la URL Redis nativa de `aforo-redis`, Ohio. |
| Imagen local | `linux/amd64`. Docker verificó arranque, health, contrato OpenAPI, idempotencia de migraciones y aciertos Redis. Se probó con PostgreSQL 18 y Redis 7.4. Último ID local probado `sha256:44596a61ee3ecb43542575f6ab986de9e4c190777842d36363ac41a48ff3427e`. |
| GHCR | La etiqueta no existía al inicio. Después de la autorización se publicó v1.0.0 y se verificó el manifiesto autenticado con digest `sha256:44596a61ee3ecb43542575f6ab986de9e4c190777842d36363ac41a48ff3427e`. La configuración de Azure usa el digest y un acceso de lectura cuando el paquete es privado. |
| Azure | Azure CLI 2.94.0 y extensión `containerapp` verificadas. El inicio interactivo en navegador permitió autenticar Azure for Students. El inventario confirmó la suscripción habilitada y `rg-aforo` existente sin recursos. |
| Vercel | CLI autenticada, ámbito `cardbell` en Hobby. El inventario mostró `trabajo-final`, ajeno a los tres proyectos AFORO. Se construyeron y se verificaron los tres paquetes prebuilt contra un origen de ensayo. Se crearon los proyectos Hobby aforo-web, aforo-studio y aforo-access. No tenían despliegue de producción al inventariar. |
| Jest local | 25/25 en 7 suites con PostgreSQL 18 y Redis 7.4. Cobertura de líneas 83,94 %. |
| Chrome local | Registro y continuidad, publicación de Studio, compra simulada, Wallet, admisión y rechazo del segundo ingreso. Véase [local-browser.json](local-browser.json). |
| Aplicación | `npm run check` pasó. El código conserva los pagos simulados, el puerto 4310, seis módulos y el adaptador multimedia sobre PostgreSQL. |

## Reproducción por etapas

Usar PowerShell 7 desde la raíz. El script de entrada oculta protege los secretos con el usuario de Windows y los guarda fuera de Git. Los tres clientes emplean `/api/v1` mediante un proxy del mismo origen. Los entregables estáticos contienen configuración pública, sin credenciales de infraestructura.

1. Autenticar Azure CLI y Vercel CLI. Ejecutar `scripts/cloud/Invoke-AforoAzure.ps1 -Action Inventory` y `scripts/cloud/Publish-AforoVercel.ps1 -StagedRoot . -Scope cardbell`. Confirmar identidad, región, proveedores y permisos.
2. Ejecutar `scripts/cloud/Invoke-AforoNeon.ps1` en modo de inspección y `scripts/cloud/Test-AforoUpstash.ps1`. Después de la autorización, ejecutar las migraciones con `-Apply`. La conexión directa usa `sslmode=verify-full`. La migración existente bloquea concurrentemente y valida checksums. El script deshabilita la carga DEMO.
3. Construir y probar `scripts/cloud/Test-AforoImage.ps1 -PostgresImage postgres:18-alpine -RedisImage redis:7.4-alpine`. Con aprobación específica, usar `scripts/cloud/Publish-AforoImage.ps1 -TestedImageId <id-local> -Publish`. El script comprueba la ausencia previa de la etiqueta, sube y devuelve el digest.
4. En Azure, ejecutar `Invoke-AforoAzure.ps1 -Action Budget` y `-Action Environment -EnvironmentName <nombre-verificado>`. Reutilizar primero el entorno compatible. Configurar `DATABASE_URL` en memoria con la conexión Neon, registrar el resultado del digest y verificar los orígenes definitivos de los clientes. Ejecutar `-Action Deploy` para una aplicación nueva. Si existe una aplicación, conservar secretos y configuración y revisar la revisión antes de actualizarla.
5. Construir los paquetes con `Stage-AforoVercel.ps1 -ApiOrigin <url-api> -OutputRoot <ruta-nueva>`. Confirmar los proyectos `aforo-web`, `aforo-studio` y `aforo-access`. Dada la autorización, publicar con `Publish-AforoVercel.ps1 -Scope cardbell -StagedRoot <ruta> -Publish`. Actualizar CORS a los dominios exactos que devuelva Vercel.
6. Ejecutar `Test-AforoCloud.ps1` para health, OpenAPI, caché, CORS y proxies. El recorrido de servicios `verify-ecosystem.cjs` toma `AFORO_SMOKE_WEB_ORIGIN`, `AFORO_SMOKE_STUDIO_ORIGIN` y `AFORO_SMOKE_ACCESS_ORIGIN`. Cada rol recibe sus variables `AFORO_SMOKE_<ROL>_EMAIL` y `AFORO_SMOKE_<ROL>_PASSWORD` de cuentas académicas. Con `AFORO_SMOKE_ALLOW_WRITES=1` crea un evento de ensayo, realiza compra simulada, consulta Wallet y comprueba el segundo QR rechazado. `AFORO_SMOKE_REGISTER=1` prueba emisión y verificación de correo mediante Resend. El recorrido visual en los tres clientes complementa esta prueba de servicios.

## Presupuesto

Tarifa minorista de Azure en eastus2 consultada el 2 de diciembre de 2026 mediante su API de precios. Para 30 días continuos, 0,5 vCPU, 1 GiB y una réplica, estimación de cómputo entre **10,04 USD** si califica todo el tiempo para tarifa idle y **33,48 USD** a tarifa activa continua. El cálculo descuenta franquicias mensuales de 180 000 vCPU-s y 360 000 GiB-s suponiendo que otros recursos de la suscripción no las consumen. Solicitudes, transferencia de datos, impuestos y servicios externos se calculan aparte. Para mantener el costo mínimo durante el mes, F07 establece cero réplicas mínimas en operación normal y máximo una. Con 0,5 vCPU y 1 GiB, aproximadamente 100 horas de actividad por mes caben en las dos franquicias si están disponibles. El presupuesto mensual de 35 USD contempla alertas al 50 %, 80 % y 100 %. No es un tope de facturación. El comando `Invoke-AforoAzure.ps1 -Action Stop` corresponde al cierre del periodo y conserva la configuración y datos externos. No se ha programado una detención automática.

[Precios de Container Apps](https://azure.microsoft.com/en-us/pricing/details/container-apps/) · [Azure for Students y presupuestos](https://learn.microsoft.com/en-us/azure/education-hub/navigate-costs).

## Evidencia operativa del 2 de diciembre de 2026

- Neon production recibió las migraciones 001–003 después de confirmar TLS y esquema público vacío. Después de migrar se verificó el ledger y cero eventos. No se cargó la semilla.
- El paquete privado en GHCR respondió HTTP 200 con el PAT de solo lectura y devolvió el mismo digest que la prueba Docker.
- Azure confirmó un presupuesto mensual de 35 USD en rg-aforo con alertas sobre gasto real al 50 %, 80 % y 100 %. Se usó Azure CLI para la sesión ARM y curl de Windows para transportar las solicitudes tras cortes de red.
- Azure denegó el entorno de eastus2 con `RequestDisallowedByAzure`. La asignación Allowed resource deployment regions permite canadacentral, westus, brazilsouth, chilecentral y westus2. Dirección autorizó elegir otra región y se seleccionó West US. El script conserva la opción de región y usa westus como valor actual.
- Los tres proyectos de Vercel Hobby se crearon. La publicación queda pendiente de un Core sano y de verificar los dominios.
- El endpoint REST recibido de Upstash carece de las credenciales del protocolo Redis TCP. Sigue pendiente la URL nativa rediss y su prueba PING.

### Comparación regional disponible

Azure publica tarifas de Consumption para las cinco regiones permitidas. Cálculo de referencia de 30 días con recursos de 0,5 vCPU y 1 GiB y franquicias mensuales disponibles.

| Región | Réplica en reposo todo el periodo | Réplica activa todo el periodo |
| --- | ---: | ---: |
| westus | 10,04 USD | 33,48 USD |
| brazilsouth | 10,04 USD | 33,48 USD |
| canadacentral | 13,39 USD | 46,87 USD |
| chilecentral | 13,39 USD | 46,87 USD |
| westus2 | 13,39 USD | 46,87 USD |

West US es la alternativa recomendada por precio y ubicación en EE. UU. respecto de Neon y Upstash en Ohio. La selección de West US ya se autorizó. El presupuesto aforo-mes-usd35 quedó confirmado como Monthly por lectura posterior.

[API oficial de precios de Azure](https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices) · [Facturación de Container Apps](https://learn.microsoft.com/en-us/azure/container-apps/billing).

- Resend devolvió HTTP 400 validation_error. La entrada no correspondía al formato nativo de una clave API. Se solicitó su corrección mediante el terminal protegido. No se envió correo.
- npm run check pasó en dev con 71/71 pruebas de Web, compilación y controles de metadatos. La admisión QR completa sigue respaldada por evidencia local y queda pendiente su verificación contra los servicios cloud.

### West US y validación privada

- El entorno aforo-consumption quedó en estado Succeeded en West US, con perfil Consumption y sin destino de logs persistentes. La extensión de Azure CLI representa ese ajuste mediante un valor nulo. El valor literal none fue rechazado por ARM y se corrigió.
- Azure aceptó crear aforo-api-core en rg-aforo con la imagen de GHCR por digest, Neon con verificación TLS, ingreso interno, puerto 4310, sonda HTTP /health y una réplica configurada de 0,5 vCPU y 1 GiB. La respuesta inicial registró InProgress. La consulta posterior a Azure ARM devolvió la revisión activa como Healthy, Running y Provisioned, con una réplica. Véase [evidencia privada](private-azure.json). La fase de validación privada omite temporalmente Redis e Identity, y su alcance es comprobar infraestructura y base de datos.
- Vercel confirma los dominios asignados aforo-web-coral.vercel.app, aforo-studio.vercel.app y aforo-access.vercel.app. Los tres artefactos prebuilt se compilaron contra el origen de West US y se vincularon localmente con sus proyectos. Los tres dominios exactos se usarán al habilitar CORS de producción.
- El cómputo de Azure conserva la estimación de 10,04 a 33,48 USD por 30 días de réplica continua sujeta a franquicias y actividad. En Neon se observó capacidad entre 0,25 y 2 CU. Si el proyecto usa Free, sus 100 CU-h mensuales equivalen a unas 400 horas al mínimo antes de considerar otras cargas. Las sondas y el mantenimiento pueden mantener activa la base. Mantener AFORO caliente durante evaluación y revisar su consumo antes de extender la ventana.
- Al habilitar producción, repetir el despliegue sin -Bootstrap y con -Evaluation. Solo la revisión etiquetada private-validation, privada y con el digest probado puede promoverse desde el script. La validación pública de CORS, correo, Upstash y los tres proxies precede al recorrido integral.

### Incidente y resolución del almacén protegido de credenciales

- **Incidente**: `scripts/cloud/Set-AforoCloudSecret.ps1` fallaba al invocar `ConvertTo-SecureString ... -AsPlainText -Force` porque la sesión de PowerShell no podía autocargar el módulo `Microsoft.PowerShell.Security` (conflicto de `PSModulePath` / restricción de carga de módulos). Adicionalmente, varios scripts de `scripts/cloud/` empleaban parámetros exclusivos de PowerShell 7 (`-SkipHttpErrorCheck`, `-Encoding utf8NoBOM`, `[Convert]::ToHexString`).
- **Solución**: Se incorporó el módulo auxiliar compartido `scripts/cloud/AforoSecretStore.ps1` y se actualizaron `Set-AforoCloudSecret.ps1`, `Test-AforoUpstash.ps1`, `Test-AforoResend.ps1`, `Invoke-AforoAzure.ps1`, `Stage-AforoVercel.ps1`, `Publish-AforoImage.ps1` y `Test-AforoCloud.ps1` para construir `[System.Security.SecureString]` directamente en memoria .NET y serializar/deserializar con `[System.Management.Automation.PSSerializer]` (formato Clixml DPAPI por usuario de Windows idéntico y retrocompatible con los `.xml` existentes, sin depender de `Microsoft.PowerShell.Security` ni de `Export-Clixml`/`Import-Clixml`), además de compatibilidad dual PowerShell 5.1 y PowerShell 7 y timeouts explícitos de red ($\le 30\text{ s}$).
- **Verificación con valores ficticios**: Ejecución no interactiva de `.\scripts\cloud\Set-AforoCloudSecret.ps1 -SelfTest` con `$env:PSModulePath = ''` verificada satisfactoriamente (`selfTest: PASSED`, `securityModuleRequired: false`, validación de `REDIS_URL`, `RESEND_API_KEY` y `AFORO_MAIL_FROM`, y rechazo de formatos inválidos).
- **Endurecimiento adicional del capturador protegido**: La inspección de metadatos de `%LOCALAPPDATA%\AFORO\cloud-secrets` (sin exponer valores) mostró que `AFORO_MAIL_FROM.xml` (`11:46:33`) y `GHCR_READ_TOKEN.xml` (`11:00:11`) eran válidos, pero `REDIS_URL.xml` (`10:55:50`, esquema `https`) y `RESEND_API_KEY.xml` (`10:56:01`, sin prefijo `re_`) conservaron sus archivos originales cuando se pulsó Enter tras una advertencia de formato (ej. al pegar fragmentos `REDIS_URL=...`, `redis-cli --tls -u ...` o URL REST). Se actualizó `Set-AforoCloudSecret.ps1` para extraer automáticamente `rediss://...` y `re_...` de fragmentos `.env`/CLI e impedir omitir con Enter claves cuyo archivo previo sea inválido.

### Publicación en producción de los tres frontends en Vercel y estado verificado de infraestructura

- **Neon (`production`)**: `Invoke-AforoNeon.ps1` verificó TLS autorizado contra `neondb` (`PostgreSQL 18.7 (3190d2f)`, `25` tablas en `public`, `catalogEvents: 0`, sin semilla DEMO).
- **Azure Container Apps (`westus`)**: `Invoke-AforoAzure.ps1 -Action Status` confirmó `aforo-api-core` en estado `Succeeded` / `Running`, etapa `private-validation`, `0.5 vCPU`, `1Gi`, `minReplicas: 1`, `maxReplicas: 1` y FQDN asignado `aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io` (listo para promoción externa `external: true` en cuanto pasen `Test-AforoUpstash.ps1` y `Test-AforoResend.ps1`).
- **Vercel (`cardbell`, plan Hobby)**: Se ejecutó `Publish-AforoVercel.ps1 -Publish` sobre los paquetes prebuilt enlazados a `https://aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io`. Los tres proyectos quedaron publicados en producción (`READY`) y verificados con `HTTP 200` público sin bloqueo de autenticación en sus dominios principales:
  - **AFORO Web**: `https://aforo-web-coral.vercel.app` (`dpl_EWHDtR1zMZQTKwy5orZXHSgsGCYb`)
  - **AFORO Studio**: `https://aforo-studio.vercel.app` (`dpl_J3d8Ayc46VCEZitWe5E9rMXAsPKF`)
  - **AFORO Access**: `https://aforo-access.vercel.app` (`dpl_2ovRa6CkZ3fj8iuDy6CFT14eM867`)

### Promoción pública de API Core y pruebas de producción (2 de diciembre de 2026, 13:5x)

- **Incidente (credenciales)**: Los archivos `REDIS_URL.xml` y `RESEND_API_KEY.xml` conservaron valores inválidos (URL REST de Upstash y clave sin prefijo `re_`) hasta las 13:52:38. La ventana `-Gui` lanzada desde la sesión del agente venció por timeout sin interacción visible. La solución fue que el responsable ejecutara `Set-AforoCloudSecret.ps1` en su propia sesión. Se verificó el cambio solo por marca de tiempo, sin leer valores.
- **Upstash**: `Test-AforoUpstash.ps1` → TLS, `PING=PONG`, `SET` con TTL y `EVAL` verificados.
- **Resend**: `Test-AforoResend.ps1` → HTTP 200, el simulador `delivered@resend.dev` aceptó el mensaje. `productionSender=false`: el remitente es de `resend.dev`, por lo que Resend solo entrega al correo titular de la cuenta. El registro público de terceros no es verificable hasta usar un dominio verificado.
- **Incidente (Azure)**: `az resource list` devolvía vacío en `rg-aforo` y el script no encontraba el entorno. `Invoke-AforoAzure.ps1` ahora lista recursos por ARM y normaliza la región. Se subieron los reintentos de transporte a 6 por los reinicios de conexión de curl (`Connection was reset`).
- **Promoción**: `Invoke-AforoAzure.ps1 -Action Deploy -EnvironmentName aforo-consumption -Evaluation` sobre la revisión `private-validation` con el digest `sha256:44596a61…3e` → `stage=production`, `external=true`, `state=Succeeded`, `minReplicas=1`, `maxReplicas=1`, con Redis, Identity y Resend activos y `AFORO_CORS_ORIGINS` con los tres dominios Vercel.
- **Pruebas (resultados reales)**:
  - `Test-AforoCloud.ps1`: `health=aforo-api-core`, `openapi=3.0.3`, caché Redis activa con `cacheHitsDelta=1`, 3/3 proxies Vercel con catálogo 200 y CORS 204 autorizado.
  - Comprobaciones sin escritura: `/health` 200, `/docs` 200, home 200 en Web/Studio/Access, `/api/v1/catalog/published` 200 en los tres proxies, `/identity/profile` sin sesión 401 en los tres, HSTS presente y un origen no autorizado no recibe `Access-Control-Allow-Origin`.
  - `/identity/login` con credenciales inexistentes devuelve 400 (no 401) en los tres clientes. Se atribuye a la validación de entrada, sin diagnosticar más a fondo. Queda pendiente confirmarlo.
  - Catálogo publicado: `[]` (cero eventos, sin carga DEMO).
- **Pendiente**: el recorrido completo con escritura (`verify-ecosystem.cjs`: registro, verificación por correo Resend, evento de ensayo, compra simulada, Wallet, admisión y segundo QR rechazado) no se ha ejecutado. Requiere cuentas académicas y el código de correo. Los datos de `readyRevision` aparecían `null` justo tras la promoción, aunque `/health` respondía 200.

## Recuperación y validación pública · 2026-12-02

- El trabajo de Antigravity quedó preservado. El aprovisionamiento existente vive en backend/scripts/provision-academic.ts y scripts/cloud/Initialize-AforoAcademic.ps1. El mecanismo protegido de consulta para el titular es scripts/cloud/Show-AforoAcademicCredentials.ps1 -Reveal en un terminal local. No se regeneraron las contraseñas.
- Las cuatro URLs devolvieron HTTP 200. Core publicó 20 fichas originales y todas tenían referencias multimedia. Studio devolvió 20 eventos de AFORO Demo Académico y Access devolvió 55 asignaciones. Las tres cuentas existentes iniciaron sesión por sus proxies y el perfil confirmó la verificación.
- La reproducción sobre el evento The 1975 confirmó cotización, idempotencia de reserva, pago simulado, boleto en Wallet, primera admisión y rechazo del QR repetido. El sector General DEMO pasó de 100 a 99. No se cambió ninguna fecha para esta prueba.
- Se detectó que Web desplegado usaba la proyección genérica y mostraba la cartelera bajo Festivales. La corrección local llama al mapeador editorial con un solo argumento, de modo que el índice de Array.map no reemplaza el arreglo de originales. Conserva el identificador activo de Core para las operaciones comerciales.
- Evidencias de API en [catalog-live.json](catalog-live.json). Las capturas de Chrome se guardan por separado de las pruebas de servicios.

- Vercel confirmó la publicación de la corrección exclusivamente en Web, despliegue dpl_86hQZzn4uwnSornMwW4ptJNoDday. npm run check terminó con código 0. Chrome confirmó los 20 eventos y su clasificación editorial tras la publicación. Capturas [escritorio](catalog-restored-desktop.png) y [móvil](catalog-restored-mobile.png).
- Comparación automática de títulos con el catálogo del repositorio e historial de eventos y fotografía. Coincidieron 20 de 20. Se verificó además la publicación idempotente en Studio sin alterar el identificador ni el total.
- Test-AforoCloud confirmó /health, OpenAPI 3.0.3, CORS y tres proxies públicos, con un acierto adicional de caché. Las cuentas académicas estaban verificadas antes de la prueba. No se comprobó entrega nueva por Resend ni se ejecutaron pagos Culqi.

## Preparación de Payments Sandbox (2026-12-02)

Mercado Pago Checkout Pro vía Orders se prepara en la [fase 006](../006-api-core-sprint2/spec.md). API Core conserva el flujo simulado vigente. La integración carece aún de activación en entornos desplegados. La validación externa requerirá una aplicación y vendedor de prueba, el token de acceso y la firma secreta del webhook en el gestor de secretos de API Core.

## Preparación de la próxima revisión de Studio

La revisión incorpora los contratos de operaciones y configuración. La cadena local llega a 008, además de 004 a 007. La publicación de esta revisión permanece pendiente.

1. Registrar el digest de la revisión activa de API Core y los identificadores de los despliegues actuales de Studio y Access.
2. Generar un respaldo lógico de Neon fuera del repositorio. Registrar el checksum y verificar la restauración en una base aislada antes de ejecutar migraciones en production.
3. Comprobar el historial de migraciones, aplicar únicamente las pendientes y publicar una imagen con etiqueta nueva. Promover por digest y validar los contratos antes de publicar los clientes.
4. Si falla la promoción, conservar los datos y revertir el tráfico de Azure a la revisión conocida. Restaurar los alias de Studio y Access a los despliegues registrados. La restauración de datos, si hiciera falta, se ensaya en aislamiento antes de cualquier cambio de producción.

## Publicación de mejoras acumuladas de dev

Se autorizó publicar los artefactos de API Core, Studio y Access. Conservar los alias actuales y la revisión activa hasta que el respaldo de Neon se restaure en aislamiento. Registrar aquí los avances confirmados para poder reanudar el despliegue. Web permanece en su publicación vigente.

- Preparación local completada. Imagen linux/amd64 etiquetada ghcr.io/cardbell96/aforo-api-core:v1.0.1, manifiesto de construcción sha256:8cad9301cb95f9f0c976d276642c1828635d80708cdb1f0f0e8471c655fd04e5. Artefacto Studio index-BsHdNdcy.js y Access index-09NznIYN.js compilados y preparados fuera del repositorio. La sesión CLI de Vercel devolvió cardbell96.
- Respaldo Neon completado y restaurado en PostgreSQL 18 sin red. Archivo privado %LOCALAPPDATA%/AforoBackups/neon-production-20261202-171700/production.dump, 5 526 943 bytes, SHA-256 F9F08A0E85E6D491289EB0F15E771DF51CFC5A86455862D573941D73619215B8. Restauración con pg_restore sin errores. Recuentos restaurados: 20 eventos, 3 usuarios, 3 organizaciones y 1 boleto.
- **Migraciones en Neon (`production`)**: `Invoke-AforoNeon.ps1 -Apply` verificó TLS (`neondb`, PostgreSQL `18.7 (3190d2f)`, `25` tablas, `20` eventos) y registró las migraciones pendientes `004-identity-profile` a `008-organization-contact` (`Migraciones registradas.`).
- **Publicación GHCR (`v1.0.1`)**: Se actualizó `Publish-AforoImage.ps1` para admitir `-Tag` (por defecto `v1.0.0`) y consulta de manifiesto con `curl.exe` compatible con PowerShell 5.1/7. Se publicó `ghcr.io/cardbell96/aforo-api-core:v1.0.1` con digest verificado `sha256:8cad9301cb95f9f0c976d276642c1828635d80708cdb1f0f0e8471c655fd04e5`.
- **Actualización de Azure Container Apps (`westus`)**: Se añadió `-AllowProductionUpdate` y autodetección de `az.cmd` en `%LOCALAPPDATA%\AforoCloudTools` y `neonctl.cmd` en `npm-cache\_npx` a `Invoke-AforoAzure.ps1`. Se promovió `aforo-api-core` al digest `v1.0.1` (`stage=production`, `external=true`, `state=Succeeded`, `running=Running`, `minReplicas=1`, `maxReplicas=1`, `0.5 vCPU`, `1Gi`).
- **Publicación en Vercel (`cardbell`)**: Se añadió `-Clients` a `Publish-AforoVercel.ps1` y se publicaron desde `%LOCALAPPDATA%\AforoRelease-1.0.1-5f39508fc149491d993c9e217579b536` únicamente **Studio** y **Access** (conservando **Web** en su despliegue vigente `dpl_86hQZzn4uwnSornMwW4ptJNoDday`):
  - **AFORO Studio**: `https://aforo-studio.vercel.app` (`dpl_4P4GPDzmaJpQugYpF5Cm7g73Q4Dz`, bundle `index-BsHdNdcy.js`, `READY`).
  - **AFORO Access**: `https://aforo-access.vercel.app` (`dpl_WJwbxdWH7b8CG8nuDhYaRDCMdEuZ`, bundle `index-09NznIYN.js`, `READY`).
- **Pruebas de humo sobre las cuatro URLs públicas**:
  - `Test-AforoCloud.ps1`: `health=aforo-api-core`, `openapi=3.0.3`, `cacheEnabled=true`, `cacheHitsDelta=1`, `frontendProxies=3` (proxies y CORS 204 verificados).
  - Prueba funcional sin escritura sobre proxies: `/health` 200, `/docs` 200, homes 200 en Web/Studio/Access (confirmando `index-BsHdNdcy.js` en Studio e `index-09NznIYN.js` en Access), `20` eventos en `/api/v1/catalog/published`, inicio de sesión y lectura de Wallet (`1` boleto), Studio (`3` organizaciones, `20` eventos) y Access (`55` asignaciones) con las cuentas académicas existentes.

## Publicación de rediseño UX de AFORO Studio · fase 013 (2026-12-02)

- **Alcance**: Publicación exclusiva de **AFORO Studio** en Vercel (`cardbell/aforo-studio`) con las mejoras de [013-studio-ux-redesign](../013-studio-ux-redesign/spec.md). Sin cambios en API Core, Neon, Upstash, Resend, AFORO Web, AFORO Access ni Railway.
- **Pruebas previas al despliegue**: `npm --prefix studio run test` (`33/33` pasando, incluyendo `studio/tests/studio-ux.test.mjs`), `npm --prefix studio run build` (`index-CfBU0xNe.js`, `index-Dq-PJ-Q8.css`, código 0) y `npm run check` (`75/75` pasando, código 0).
- **Despliegue en Vercel**: `Stage-AforoVercel.ps1` + `Publish-AforoVercel.ps1 -Clients @('studio') -Publish` → `https://aforo-studio.vercel.app` (`dpl_GxucfuddUVRAiog4BegfS4nkgFkN`, estado `READY`).
- **Verificación en producción**:
  - `Test-AforoCloud.ps1`: `health=aforo-api-core`, `openapi=3.0.3`, `cacheEnabled=true`, `cacheHitsDelta=1`, `frontendProxies=3`.
  - Navegador autenticado (Playwright, cuenta organizador sobre `AFORO Demo Académico`): capturas comparativas guardadas en `specs/013-studio-ux-redesign/evidencias/antes/` y `specs/013-studio-ux-redesign/evidencias/despues/` cubriendo escritorio (1440×900), tablet (834×1112) y móvil (390×844).

- La solicitud posterior incorporó cambios adicionales de Equipo y condicionó la publicación a su validación. El respaldo anterior está verificado; al reanudar, actualizarlo antes de aplicar la nueva cadena de migraciones. No se han aplicado migraciones ni publicado revisiones en esta ejecución.

- Azure CLI 2.94.0 recuperada. La sesión confirmó Azure for Students habilitada. La promoción y las migraciones remotas permanecen pendientes.

### Promoción de administración global

- Respaldo privado actualizado en %LOCALAPPDATA%/AforoBackups/neon-production-20261202-210734/production.dump. SHA-256 1E4ADB5C00EB3B1A2402FE3C55546929E190281B8C9FE951B9ECD4927820EAA3, 5 531 617 bytes. Restaurado en PostgreSQL 18 sin red. Recuentos: 20 eventos, 3 usuarios, 3 organizaciones y 1 boleto.
- Revisión previa de Azure registrada: aforo-api-core--latest, digest sha256:8cad9301cb95f9f0c976d276642c1828635d80708cdb1f0f0e8471c655fd04e5. Reservada para reversión. Imagen local v1.0.2: sha256:3bd1645f036deea19331b1e30ce85d4481c3447fe5afe700949e66d86c8f60de.
- Validación local antes de promoción: 37 pruebas de API Core, 33 Studio, 4 Access y 75 Web aprobadas. Chrome autenticado verificó operación administrativa, invitación, asignación e ingreso con rechazo del duplicado.
- GHCR publicó y verificó v1.0.2 con digest sha256:3bd1645f036deea19331b1e30ce85d4481c3447fe5afe700949e66d86c8f60de. El contenedor ejecutó la migración de ensayo sobre la copia restaurada y conservó los 20 conciertos.
- Neon production confirmó versiones 001 a 012 después de migrate sin seed, con 20 eventos. Despliegues de Vercel anteriores para reversión: Studio dpl_GxucfuddUVRAiog4BegfS4nkgFkN y Access dpl_WJwbxdWH7b8CG8nuDhYaRDCMdEuZ.
- Azure Express confirmó aforo-api-core--latest con digest sha256:3bd1645f036deea19331b1e30ce85d4481c3447fe5afe700949e66d86c8f60de. ARM requirió omitir el sufijo personalizado. La URL devuelve el nuevo contrato de administración.
- Vercel Studio dpl_6u7SSw9bk7jvs4Ghox8X3Bni8one y Access dpl_6rDqSnSykkNvS7LvyhAQpjahMVEt quedaron READY en sus alias previos. Web conservó su despliegue.
- Se registró la cuenta designada para la inicialización global con contraseña aleatoria cifrada en el almacén protegido. Login HTTP 200. La cuenta debe verificar su correo antes de conceder el permiso global.
- Humo público confirmado: health 200, OpenAPI 3.0.3 y rutas de administración nuevas, acierto adicional de Redis, CORS 204 y tres proxys operativos. Los tres alias entregaron los 20 eventos. Studio sirvió index-DDz0GPe1.js y Access index-09NznIYN.js. Con las tres cuentas académicas se verificaron autenticación, acceso al recurso permitido, rechazo de administración global y revocación de sesión. No se añadieron eventos de prueba a producción.
- Resend respondió HTTP 200 a la consulta de dominios. Tiene cero dominios verificados, usa remitente de prueba y no registra un envío reciente al destinatario de la cuenta inicial. No se omitió la verificación de correo ni se concedieron permisos globales a una cuenta no verificada.
- Reversión específica para Azure Express: la aplicación activa usa la revisión aforo-api-core--latest. Para volver al binario previo, actualizar la misma aplicación con el digest sha256:8cad9301cb95f9f0c976d276642c1828635d80708cdb1f0f0e8471c655fd04e5 y verificar health, CORS y el catálogo. Si se revierten los clientes, promover los identificadores Vercel anteriores registrados arriba. Mantener las migraciones aditivas y los datos nuevos.

- Resend con resend.dev entregó el código al propietario institucional del proveedor. El destinatario personal fue retirado preservando su registro. La activación global depende de confirmar el código permitido por Identity.

- Activación global completada con el correo institucional verificado. Humo de Studio en producción: login 200, Administrador Plus 200, 20 eventos publicados, logout 200 y rechazo 401 con la sesión revocada. Cuenta personal retirada: login 401. No se cambió la clave Resend.

### Verificación externa de Checkout Pro Sandbox

El 2026-12-02 se verificaron las credenciales DPAPI y se acreditó una orden de prueba de 50 PEN mediante el checkout oficial. La consulta a Orders confirmó acreditación. Se repitieron la suite de API Core con PostgreSQL y Redis locales (38/38) y `npm run check` de Web (75/75). El POST de prueba a la ruta pública del webhook devuelve HTTP 404 en la revisión existente. Queda pendiente entregar una notificación externa firmada a una instancia de validación con la integración habilitada. No se modificó producción.

Imagen candidata local `ghcr.io/cardbell96/aforo-api-core:v1.0.3`, plataforma `linux/amd64`, ID local `sha256:1737c96b23e2afde08d5b25bf1637b7253030052d59c1368f08fd8d239ed652c`. En un entorno Docker aislado se verificaron dos ejecuciones de las migraciones, `/health`, OpenAPI y aciertos de Redis. No se publicó en GHCR ni se aplicó la migración a Neon.


### Promoción 014: Modo académico temporal para compradores sin verificación de correo (2026-12-02)

- **Alcance**: Configuración temporal opt-in (`AFORO_ALLOW_UNVERIFIED_BUYERS=1` en API Core y `VITE_AFORO_UNVERIFIED_BUYER_MODE=1` en AFORO Web; ambos deshabilitados por defecto con `0`), aplicable exclusivamente al rol comprador (`FAN`). No modifica `identity_users.verified_at` ni marca correos como verificados. Conserva íntegramente Resend, rate limiting, contraseñas mínimas de 12 caracteres (Argon2id), sesiones `HttpOnly` con CSRF/Origin, bloqueo de recuperación (`forgot-password`) para correos no verificados y exigencia obligatoria de correo verificado en Studio, Access y Administrador Plus.
- **Validación local previa**: `npm run check` aprobó 77/77 pruebas unitarias, `tsc --noEmit`, `vite build` y `check:metadata`. `npm --prefix backend run test` aprobó 8/8 suites ejecutadas (23 pruebas pasando, 16 omitidas de integración PG local, 0 fallidas), incluyendo casos específicos de `AFORO_ALLOW_UNVERIFIED_BUYERS` en `backend/tests/identity.test.cjs`.
- **Migración Neon**: `Invoke-AforoNeon.ps1 -Apply` registró `013-mercado-pago-test` en Neon `production` (`neondb`, PostgreSQL 18.7) preservando 30 tablas y los 20 eventos de catálogo.
- **Imagen API Core**: `ghcr.io/cardbell96/aforo-api-core:v1.0.4` (`linux/amd64`), digest verificado `sha256:ade7f1d2d0723cfc417f80ce3b719ce0b676f7fe12a05d935125b50db1f2fbf2`.
- **Despliegue Azure Container Apps**: `aforo-api-core` (`westus`, revisión `aforo-api-core--latest`, `Succeeded` / `Running`) actualizado con `AFORO_ALLOW_UNVERIFIED_BUYERS=1` y `AFORO_STUDIO_ORIGIN=https://aforo-studio.vercel.app`.
- **Despliegue Vercel**: Únicamente `aforo-web` redeployado (`dpl_Ea9ofk32mMEz6HnHE6M3bMUSBKqA`, `READY`, alias `https://aforo-web-coral.vercel.app`) con `VITE_AFORO_UNVERIFIED_BUYER_MODE=1`. Studio y Access no fueron redesplegados.
- **Validación en producción**:
  - `Test-AforoCloud.ps1`: `health: aforo-api-core`, `openapi: 3.0.3`, `cacheEnabled: true`, `cacheHitsDelta: 1`, `frontendProxies: 3`.
  - Flujo E2E comprador no verificado: `POST /api/v1/identity/register` -> `202 {"accepted":true}`; `POST /api/v1/identity/login` y `GET /api/v1/identity/profile` -> `200` con `role: "FAN"`, `verified: false`; aislamiento verificado con `403 EMAIL_NOT_VERIFIED` en `/api/v1/studio/organizations`, `/api/v1/gate/assignments` y `/api/v1/studio/admin/overview`; `POST /api/v1/identity/forgot-password` -> `202` sin filtrar ni habilitar reseteo; catálogo (20 eventos), `/reservations/quote` (`200`), `/reservations/hold` (`200`), `/payments/mercado-pago` (`enabled: false` en Azure), `/payments/demo` (`200`, boleto emitido `d0464e6f-7f84-4c11-8a1b-d4cb03fe1742`), Wallet `/tickets/mine` (`200`, boleto presente).
  - Validación en Access (`https://aforo-access.vercel.app/api/v1/gate/scan`) con operador académico verificado (`assignmentId: c095bd3e-5562-4fb2-9b83-fb53a7e69074`, sector `panoramica`): primer escaneo `200 { admitted: true }`, segundo escaneo `200 { admitted: false }`.
  - Verificación visual en navegador sobre `https://aforo-web-coral.vercel.app/cuenta/registro`: carga HTTP 200 sin errores de consola; muestra el aviso de modo académico temporal sin exigir código de verificación de 6 dígitos y mantiene explícito que el correo permanece sin verificar.
- **Reversión**: Para desactivar esta excepción temporal en cuanto se verifique un dominio en Resend, redesplegar Azure sin `-AllowUnverifiedBuyers` (`AFORO_ALLOW_UNVERIFIED_BUYERS=0`) y redesplegar AFORO Web con `Stage-AforoVercel.ps1` sin `-AllowUnverifiedBuyers` (`VITE_AFORO_UNVERIFIED_BUYER_MODE=0`). Las cuentas creadas durante el modo académico conservarán `verified_at = NULL` y deberán verificar su correo al revertir.


### Promoción 015: Estabilización final — Administrador Plus, validación integral QR y Mercado Pago Sandbox (2026-12-02)

- **Respaldo previo a migración 014**: `%LOCALAPPDATA%\AforoBackups\neon-production-014-final\production.dump`, `5 552 678 bytes`, SHA-256 `F691AB81BCD16072FFEFEF2ED8AE6B0353896355C1AE87866720452620422713`.
- **Migración Neon**: `014-admin-accounts-and-password-rotation` aplicada en `neondb` (`PostgreSQL 18.7`, 31 tablas, 20 eventos preservados).
- **Imagen API Core**: `ghcr.io/cardbell96/aforo-api-core:v1.0.5` (`linux/amd64`), digest `sha256:9b3af77ce9779890ef80a1e0f76f023bf1f4774e6d5ccfd77836164d35fef153`.
- **Azure Container Apps**: `aforo-api-core--latest` (`Succeeded` / `Running`) con `AFORO_ALLOW_UNVERIFIED_BUYERS=1` y `AFORO_MERCADO_PAGO_TEST=1` (secretos protegidos DPAPI).
- **Vercel (3 clientes actualizados)**:
  - AFORO Web: `dpl_FkruZszfXTNxZ8CfNoSLspZaSvFU` → `https://aforo-web-coral.vercel.app`
  - AFORO Studio: `dpl_82i9dx8nqJQaiHZzkFfUV5Nez29a` → `https://aforo-studio.vercel.app`
  - AFORO Access: `dpl_FX58o5o7mLTeMCLtNs6SBe916Hv5` → `https://aforo-access.vercel.app`
- **Validación en producción**:
  - `Test-AforoCloud.ps1`: `health: aforo-api-core`, `openapi: 3.0.3`, `cacheEnabled: true`, `cacheHitsDelta: 1`, `frontendProxies: 3`.
  - Comprador académico: registro `202`, login `200` (`verified: false`), aislamiento `403` en Studio/Access/Admin Plus.
  - Administrador Plus (`frank.cardenas.27@unsch.edu.pe` intacto): login `200`, overview `200`, creación directa de organizador (`201`) y operador (`201`) con `verified: false` y `mustChangePassword: true`; bloqueo `403 PASSWORD_CHANGE_REQUIRED` antes de cambiar contraseña; cambio obligatorio (`200`) y operación habilitada (`200`); cuentas temporales suspendidas al finalizar.
  - Mercado Pago Sandbox: `/api/v1/payments/mercado-pago` → `enabled: true`; `/api/v1/payments/mercado-pago/start` → `200` con redirección oficial Sandbox (`https://www.mercadopago.com.pe/checkout/v1/redirect`).
  - Validación QR en Access: rechazo de Yape (`422 INVALID_TICKET`), URL (`422 INVALID_TICKET`), texto arbitrario (`422 INVALID_TICKET`), firma falsificada (`400 INVALID_TICKET`), otro evento (`409 OTHER_EVENT`), otro sector (`403 SECTOR_FORBIDDEN`); escaneo concurrente de 2 operadores sobre la misma entrada → exactamente 1 admitido y 1 denegado; segundo escaneo desde otra sesión → `admitted: false` con `firstAdmittedAt` y `firstGate: "Puerta Principal"`; Wallet sincronizado (`admittedAt` presente) e historial Access actualizado (`admitted: 1`).

- **Actualización de cierre (checkout simulado + fechas ≥ 15 dic 2026)**:
  - Respaldo Neon previo: `5 556 345 bytes`, SHA-256 `BF296F45E3D944D1348418225428DEDE5247BB6B147212A07412248428823864`.
  - Fechas en Neon actualizadas mediante `scripts/cloud/Update-AforoEventDates.ps1 -Apply`: `20/20` eventos entre `2026-12-18` y `2027-03-12`, preservando 20 eventos, 7 boletos y 3 admisiones.
  - AFORO Web redesplegado en Vercel: `dpl_3oMfznmdmr4Y7Z9t7Cuc8nDD1CMi` → `https://aforo-web-coral.vercel.app` (`npm run check`: 81/81 pruebas aprobadas).


### Promoción 016: Rediseño profesional de Administrador Plus en AFORO Studio (2026-12-03)

- **Alcance**: Cambios exclusivamente visuales y de experiencia de usuario en AFORO Studio sobre la rama `dev` (sin modificar `main`, API Core, Web, Access, PostgreSQL ni Mercado Pago).
- **Pruebas locales**: `npm --prefix studio run test` aprobó **38/38** pruebas (incluidas 5 nuevas en `studio/tests/admin-plus.test.mjs`); `tsc -b && vite build` limpio.
- **Despliegue Vercel (solo AFORO Studio)**: `dpl_7qf1RXcehEFCg2hbQuGrXR315eSH` (`READY`, alias `https://aforo-studio.vercel.app`).
- **Validación en producción**: `studioHtml: 200`, login organizador `200`, `/api/v1/studio/organizations`: `200`, bloqueo `/api/v1/studio/admin/overview` para organizador: `403`.
- **Evidencias visuales**: `specs/016-admin-plus-redesign/evidencias/antes/` (5 resoluciones) y `specs/016-admin-plus-redesign/evidencias/despues/` (5 resoluciones + vistas Organizaciones, Cuentas Studio, Cuentas Access y Auditoría).

### Promoción 017: Gestión administrativa completa y rediseño operativo de AFORO Access (2026-12-03)

- **Rama**: `dev` (sin modificar `main` `34f5e83` ni realizar commits/pushes automáticos).
- **Respaldo Neon previo**: `C:\Users\ACER\AppData\Local\AforoBackups\neon-production-015\production.dump` (`5 558 705 bytes`, SHA-256 `F0916FEF841EB761C96A50A98243496DEA67AF918762E17642451964CA6601B0`).
- **Migración Neon**: `015-lifecycle-and-admin-management.sql` aplicada en `neondb` (`PostgreSQL 18.7`, TLS activo, 31 tablas, 20 eventos preservados).
- **Imagen API Core**: `ghcr.io/cardbell96/aforo-api-core:v1.0.6` (`linux/amd64`), digest `sha256:c75a413864cc8ef7f0f78052069c25f1da38f39ca025331b1962c405ac1ea847`.
- **Azure Container Apps**: `aforo-api-core--latest` (`Succeeded` / `Running`) con `AFORO_ALLOW_UNVERIFIED_BUYERS=1` y `AFORO_MERCADO_PAGO_TEST=1`.
- **Vercel (solo componentes afectados)**:
  - AFORO Studio: `dpl_5yQPprPJgEqUZpumxV96S2K5RNv9` (`READY`, alias `https://aforo-studio.vercel.app`)
  - AFORO Access: `dpl_vVozogYDWXSdkgkZHzw3HtyZ5Pgo` (`READY`, alias `https://aforo-access.vercel.app`)
  - AFORO Web: sin cambios en este bloque (conserva `dpl_3oMfznmdmr4Y7Z9t7Cuc8nDD1CMi`).
- **Pruebas automatizadas (100 % ejecutadas sin omisiones)**:
  - API Core (con PostgreSQL 16 + Redis 7.4 locales efímeros): **9/9 suites, 39/39 pruebas aprobadas, 0 omitidas, 0 fallidas** (`76.51 %` cobertura de sentencias).
  - AFORO Web (`npm run check`): **81/81 pruebas aprobadas** + `tsc --noEmit` + Vite + `check:metadata`.
  - AFORO Studio: **38/38 pruebas aprobadas** + `tsc -b` + Vite.
  - AFORO Access: **5/5 pruebas aprobadas** + Vite.
- **Validación en producción**:
  - `Test-AforoCloud.ps1`: `health: aforo-api-core`, `openapi: 3.0.3`, `cacheEnabled: true`, `cacheHitsDelta: 1`, `frontendProxies: 3`.
  - Catálogo público vía Web proxy: `20` eventos publicados activos (`lifecycle_status = 'active'`).
  - Organizador vía Studio proxy: login `200`, `1` organización, `20` eventos con `lifecycleStatus: active`, bloqueo `/api/v1/studio/admin/overview` → `403`.
  - Operador Access vía Access proxy: login `200`, `/api/v1/gate/assignments` → `55` asignaciones activas.
- **Evidencias visuales**: `specs/017-admin-management-and-access-redesign/evidencias/` (8 capturas en 1440×900, 834×1112 y 390×844 de Administrador Plus — Cuentas Access con menú contextual y AFORO Access en estado vacío y activo).
