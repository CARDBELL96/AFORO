# Sprint 3 · Estabilización y preparación del despliegue

Rama dev · 2 de diciembre de 2026. Complementa las fases [007](../007-railway-cloud/spec.md) y [011](spec.md). AFORO Core conserva el monolito modular, los puertos hexagonales y PostgreSQL como autoridad de inventario. La operación académica sigue con pago simulado y rastreo cerrado.

## Rendimiento

Línea base de [Lighthouse móvil 13.6.0](evidence/lighthouse.json): Inicio **69 / 5,30 s LCP**, ficha The 1975 **52 / 5,96 s LCP**. La traza local identificó:

| Evidencia de la línea base | Inicio | Ficha DEMO |
|---|---|---|
| Elemento LCP | img del Hero, WebP vertical | img principal de ficha, WebP horizontal |
| Descubrimiento | Tras ejecutar la SPA, a pesar de fetchpriority=high | Visible en HTML inicial y prioridad alta. Sin lazy loading |
| Desglose de traza sin ajuste simulado | respuesta 51 ms, espera 422 ms, descarga 28 ms, pintado 206 ms | respuesta 68 ms, espera 126 ms, descarga 118 ms, pintado 839 ms |
| Render local | ~1,08 s en estilos y layout | ~1,75 s en estilos y layout, ~1,27 s en evaluación JS |
| CSS y JS | CSS bloqueante ~310 ms de ahorro estimado, 46 KiB JS inicialmente sin uso | CSS ~300 ms de ahorro estimado, 46 KiB JS inicialmente sin uso |

El documento inicial respondió en ~50 ms según la auditoría de respuesta. El JS de entrada transfería ~116 kB, el CSS ~24 kB. El WebP horizontal 1280 de la ficha transfería ~288 kB. La traza encontraba varias fuentes WOFF por encima de 44 kB en la ruta inicial. Las fases de traza y la puntuación simulada son mediciones distintas.

Correcciones: Inicio DEMO comienza con el catálogo local, salvo el escenario explícito de fallo. El build precarga la variante responsive del Hero elegido por la regla F1 con la misma fecha de referencia. La ficha mantiene preload y prioridad. Se retiró el preload incondicional de Lora. El SVG y el módulo del plano se montan al acercarse o mediante el botón accesible. La selección, el zoom, el saldo y la compra siguen disponibles. Las fotos, tamaños originales y créditos se conservaron.

| Ruta | Rendimiento antes → después | LCP antes → después | CLS después | Accesibilidad después |
|---|---:|---:|---:|---:|
| Inicio | 69 → 84 | 5,30 → 2,68 s | 0,0268 | 97 |
| Ficha DEMO | 52 → 83 | 5,96 → 4,41 s | 0,0008 | 100 |

La nueva traza confirma el descubrimiento de ambas fotos desde el HTML y mantiene su prioridad alta. Inicio redujo 2,62 s de LCP. La ficha bajó de ~1,75 a ~0,98 s en estilos/layout y de ~1,27 a ~0,34 s en evaluación JS en la traza local. Su TBT simulada bajó de 1.455 a 163 ms. El JS inicial de Web bajó de 115,92 a 112,98 kB gzip y el mapa y la ficha rápida tienen chunks propios. Se difiere jsQR en Access, con entrada inicial de 3,97 kB gzip y decodificador de 47,46 kB gzip bajo demanda. El CSS sigue bloqueante y Lighthouse estima ~47–48 KiB de JS sin uso inicial. Ambas rutas siguen por debajo de la meta 90 y por encima de 2,5 s de LCP. La ficha es la prioridad de optimización pendiente. Son datos de laboratorio, sin medición de INP de campo.

[Comparación y diagnóstico posterior](evidence/stabilization/lighthouse.json). Reproduce con `npm --prefix frontend run build` y el [script Lighthouse móvil](measure-stabilization.ps1), con Chrome y Lighthouse 13.6.0.

## Seguridad y privacidad

La auditoría de Core confirmó cero entradas en producción y 18 moderadas en el árbol de desarrollo. Los avisos se concentran en Jest, glob y minimatch y sus dependientes. El Dockerfile instala con --omit=dev. Los runners deben probar únicamente el repositorio de confianza y no recibir secretos de producción. npm propone Jest 30.4.2 fuera del rango actual ^30.5.2. Evaluar esa resolución o una versión compatible con dependencias corregidas en un ensayo aislado, incluyendo cobertura y CI. No forzar overrides de mayores en glob/minimatch. [Avisos de glob](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) y [segundo aviso](https://github.com/advisories/GHSA-qxr8-q827-836c) · [Avisos de minimatch](https://github.com/advisories/GHSA-g3hv-75wg-m249) y [segundo aviso](https://github.com/advisories/GHSA-c859-jr93-m5j4).

Mantener la exclusión de indexación vigente. El titular debe aprobar aviso legal, términos, política de datos y cookies/almacenamiento, compra, cancelación y soporte. Faltan identificación verificable, contacto, alcance de tratamiento, retención, destinatarios/transferencias, canal ARCO y validación de las obligaciones de atención comercial. El perfil de exposición no efectúa cobros. [Auditoría de seguridad](SECURITY-AUDIT.md) · [Revisión legal](PRODUCTION-READINESS.md).

## Infraestructura y alternativas

El propietario informó que honest-mercy/production tiene Postgres y Redis en línea y con volúmenes. Versión efectiva, saldo, estado del servicio API, contenido, versión de migraciones y backups remotos no se comprobaron. La opción de menor cambio para la exposición es **A reutilizando ambos servicios**, condicionada a saldo suficiente, copia verificada y ensayo. Mantener el respaldo local listo para un cambio inmediato.

| Opción | Costos y límites publicados | Suspensión, persistencia y disponibilidad | Complejidad |
|---|---|---|---|
| A · Railway Core + Postgres + Redis existentes | Trial USD 5 por 30 días. Free ofrece USD 1 mensual tras la prueba y publica límite de un volumen por proyecto en su comparativa. Hobby tiene mínimo USD 5 con USD 5 de uso incluidos. Revisar elegibilidad y límites efectivos de honest-mercy. | Puede suspenderse por crédito/límite; no confíes en el arranque en frío para exponer. Dos volúmenes existentes requieren verificar el plan antes de bajar de nivel. Mantener backups y rutas privadas. | Menor. Un entorno, una red y servicios instalados. |
| B · Railway Core + Neon + Upstash | Railway sigue cobrando por Core. Neon Free anuncia 1 GB y 100 CU-h/mes por proyecto, ventana de recuperación 6 h. Upstash Free publica 250 MB, 10 GB y 500 000 comandos al mes. | Más cuotas, posibles arranques fríos y dependencias públicas TLS. El Sondeo Core puede impedir descanso efectivo de Postgres. Redis es reemplazable como caché; Neon requiere exportación/restauración controlada para preservar claves QR, medios y datos. | Alta para esta exposición. No migrar por falta de créditos sin ensayo y aprobación. |
| C · VM única con Compose, o ejecución local como respaldo | Azure for Students anuncia USD 100 durante 12 meses para elegibles. VM/discos/IP dependen de región y SKU. Una instalación local con dependencias preparadas consume recursos del equipo y evita créditos de alojamiento. | Azure deshabilita la suscripción al agotar crédito. Operación y backups recaen en el propietario. Local no depende de proveedor ni de SLA. | Alta como servidor público. Baja como respaldo local ya probado. |

Fuentes consultadas el 2 de diciembre de 2026. [Railway planes](https://docs.railway.com/pricing/plans) · [Free y suspensión](https://docs.railway.com/pricing/free-plan) · [Cost control](https://docs.railway.com/pricing/cost-control) · [Neon, actualización Free](https://neon.com/blog/neon-free-plan-1-gb-per-project) · [Upstash Redis](https://upstash.com/pricing/redis) · [Azure for Students](https://azure.microsoft.com/en-us/pricing/offers/ms-azr-0170p/).

Ejemplo presupuestal, no medición del proyecto. Con medias de 0,6 GB RAM total, 0,05 vCPU y 1 GB de volumen facturable durante un mes, uso estimado USD 7,15 antes de egress e impuestos. Tarifas oficiales USD 10/GB-mes RAM, USD 20/vCPU-mes, USD 0,15/GB-mes volumen y USD 0,05/GB egress. Confrontar la estimación con medias reales durante un ensayo autorizado. Antes de exponer, revisar saldo y límites, precalentar manualmente los servicios y probar el respaldo; habilitar avisos de consumo según presupuesto. El hard limit puede detener el servicio. [Facturación](https://docs.railway.com/pricing/understanding-your-bill).

### Compatibilidad y límites

- **PostgreSQL:** perfil validado 16, SQL 001→002→003. Usar el proveedor/versión existentes hasta inventariar y ensayar. Para Neon usar TLS con verificación, conexión directa para predeploy y evaluación separada de pooler. Respaldar edades de migración, medios en bytea y claves Ed25519. 
- **Redis:** el adaptador usa TCP Redis con AUTH cuando corresponde, GET, SET EX y EVAL con una sola clave. Upstash documenta protocolo TCP y comandos Lua, distintos de sus credenciales REST. Usar endpoint nativo con rediss y cadena de confianza. Preferir una región cercana; contrastar CAS, expiración, autenticación y tiempo real de ida y vuelta en instancia autorizada. El presupuesto de 125 ms del adaptador puede hacer degradar una red externa. Redis nunca decide aforo, cobro ni admisión. [Compatibilidad TCP](https://upstash.com/docs/redis/overall/compatibility) · [Semántica de EVAL](https://upstash.com/blog/redis-key-based-locking).
- **Vercel:** Web, Studio y Access son tres proyectos estáticos separados, sin trasladar Core a funciones. Hobby USD 0 para uso personal/no comercial sujeto a condiciones; Pro anunciado USD 20/mes. El [generador](../../scripts/vercel-config.mjs) produce configuración de raíz por aplicación con rewrite /api/v1 hacia Core, rutas específicas, headers y salida dist. Elegir un proyecto y guardar su JSON en la copia de despliegue autorizada. Para el modo integrado igual origen dejar VITE_AFORO_API_ORIGIN vacío. Los orígenes Vercel tienen cada uno su cookie de sesión; iniciar sesión por cliente. Confirmar propagación de Origin y Set-Cookie, cámara y 404 real antes de anunciar. El proxy de rutas de aplicación debe ajustarse a las condiciones del plan elegido. [Precios Vercel](https://vercel.com/pricing) · [Hobby y fair use](https://vercel.com/docs/limits/fair-use-guidelines) · [Configuración](https://vercel.com/docs/project-configuration/vercel-json).
- **Nombre de dominio:** el dominio asignado por proveedor basta. El Student Developer Pack muestra una oferta .tech de un año, sujeta a elegibilidad y renovación. Usar DNS y HTTPS para cada host solamente si conviene. [GitHub Education](https://education.github.com/pack).

## Despliegue autorizado y controles de propietario

1. Confirma saldo, fechas, cuotas y permiso sobre honest-mercy. Verifica que Postgres y Redis estén en el mismo entorno y sus volúmenes montados, sin proxy TCP público innecesario. Obtén versión y ledger desde lectura autorizada antes de migrar. El diagnóstico usa transacción READ ONLY y no imprime URLs. Desde la raíz, con DATABASE_URL inyectada y solo tras autorización, ejecuta `node backend/scripts/schema-status.cjs`. Fuera de loopback exige AFORO_ALLOW_REMOTE_READ=1. Detenerse si hay huellas distintas, versiones no reconocidas o un esquema con tablas pero sin ledger.
2. Prepara backup cifrado previo y restauración en otra base autorizada. Conserva identidad, inventario, medios y firma QR. El ensayo 011 restauró 25 tablas y verificó el boleto. Usa herramientas pg_dump/pg_restore compatibles con el mayor del servidor. [Evidencia](evidence/restore.json).
3. En el Core autorizado, raíz del repo/Dockerfile con PORT de Railway y 0.0.0.0. Define nodos privados exactos de DATABASE_URL y REDIS_URL por referencias del entorno. Verifica TLS donde aplique sin deshabilitar verificación de certificados. Configura AFORO_JWT_SECRET, AFORO_IDENTITY_SECRET, AFORO_IDENTITY_ENABLED=1, AFORO_WEB_ORIGIN, AFORO_CORS_ORIGINS con los tres orígenes, y Resend autorizado para alta real. Deja AFORO_DEMO_AUTH=0, AFORO_SEED_DEMO=0 si la base no es de ensayo. Si faltan identidad/correo, usa el respaldo local para la demo.
4. Autoriza por separado predeploy `node dist/db/deploy.js migrate`. El healthcheck /health exige esquema integrado y PostgreSQL accesible. Redis tiene degradación y evidencia en /metrics/cache. Garantiza volume persistente de PostgreSQL; alojar medios ahí conserva sus referencias. Usa una réplica inicial para consumo predecible.
5. Configura los frontends y flags en fase de construcción. Web conectado: VITE_AFORO_CORE=1, VITE_AFORO_PUBLISHED_CATALOG=1, VITE_AFORO_INDEXABLE=0. Studio: VITE_AFORO_STUDIO_CORE=1. Access: mismo origen /api/v1. Ejecuta `node scripts/vercel-config.mjs web https://api.example.test` o cambia web por studio/access para revisar la plantilla. No incluir secretos en el JSON.
6. Ensaya alta de cuentas, CORS, HTTPS, recompensas de caché y rechazo de duplicado con datos de prueba. Solo publicar después de autorizar el commit y los costos. CI ahora verifica los tres clientes y Core; requiere un flujo remoto autorizado para CD.

[Railway 007 y configuración histórica](../007-railway-cloud/railway.md) · [Contingencia local](LOCAL-CONTINGENCY.md) · [Cámara desde celular](ACCESS-HTTPS.md). No se realizaron despliegues, migraciones remotas ni modificaciones de servicios externos.

## Validación final

| Comprobación | Resultado observado |
|---|---|
| Web | 71 de 71, TypeScript, compilación y metadatos. |
| Studio | 29 de 29, compilación conectada. |
| Core | 24 de 24 en siete suites con PostgreSQL y Redis aislados. 83,76 % de cobertura de líneas. |
| Access | Cuatro pruebas de sesión de intento, respuesta, selección de cámara y decodificación QR, más tipado y compilación. |
| Chrome conectado | Publicación, compra simulada preparada por API, Wallet, primer ingreso por cámara virtual, segundo intento manual rechazado y una admisión en Studio. Cinco resoluciones por cliente sin desbordamiento horizontal. |
| Infraestructura local | PostgreSQL 16.15, 25 tablas, versiones 001–003 y huellas reconocidas. Lanzador local con respuesta HTTP 200 en Core y los tres clientes, con Redis omitido deliberadamente para probar tolerancia. |
| Configuración Vercel | Los tres JSON generados se validaron localmente como estructura. El servicio, proxy y dominios requieren ensayo autorizado. |

[Chrome y cámara virtual](evidence/stabilization/browser.json) · [Esquema](evidence/stabilization/schema-status.json) · [Arranque local](evidence/stabilization/local-launcher.json). No se verificó cámara física, HTTPS público ni contenido remoto. La restauración previa se mantiene como evidencia local.

## Demostración de cinco minutos

0:00 Studio y publicación. 0:50 Web, sector y reserva. 1:45 pago simulado y Wallet. 2:30 Access, primera admisión y rechazo de duplicado. 3:30 volver a Studio y verificar asistencia. 4:30 mostrar health y el respaldo local. Prepara tres perfiles y cuentas ficticias antes de iniciar. [Guion detallado](LOCAL-CONTINGENCY.md#guion-de-cinco-minutos).
