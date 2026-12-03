# AFORO · Auditoría del sistema

Corte del 1 de diciembre de 2026. Auditoría del árbol local principal y del laboratorio en solo lectura. Repositorio principal CARDBELL96/AFORO, dev en 3dd37f7, coincide con la referencia local origin/dev. La referencia remota no se actualizó. Había cambios y archivos no rastreados antes del informe, incluidos Identity 008, migración, Docker y auditoría OpenAPI. El directorio Studio inspeccionado no tiene metadatos Git detectables. Se usaron fuentes, configuraciones y evidencias archivadas. No se reejecutaron pruebas, compilaciones ni servicios.

## Resumen ejecutivo

| Componente | Estado observado | Impedimento principal |
|---|---|---|
| Web comprador | SPA de catálogo, selección y compra. Catálogo editorial local, checkout y cuenta/Wallet opcionalmente conectados a Core | Los eventos Studio jamás aparecen por el catálogo actual de Web. Debe incorporarse una proyección publicada sin retirar el DEMO |
| Studio organizador | RC1 ampliado como laboratorio local. Editor, identidad comercial, recintos, analítica y Gemini | Sin cuenta operativa de organizador, aislamiento ni datos comerciales provenientes de Core |
| Access personal | Existe caso de uso y HTTP de admisión en línea. El frontend operativo está pendiente | Identidad individual, asignaciones, UI de cámara y gestión de conectividad |
| Core | Monolito de seis módulos y comercio académico sobre PostgreSQL | Sin gestión de organizaciones/recintos/publicación. Rol de operador global. Pago simulado |
| Infraestructura | Docker, CI y plan Railway. PostgreSQL/Redis declarados | Sin conexión a servicios locales en el corte ni evidencia nueva de estado remoto |

El principal riesgo es convertir el catálogo editable del laboratorio en una segunda autoridad sobre precio, capacidad, ventas y asistencia. El orden recomendado es identidad organizativa, catálogo y publicación, inventario bajo los bloqueos existentes, lectura de ventas y Access online. IA, geografía externa y operación offline tienen dependencias y criterios propios. El primer corte requiere decidir la propiedad de eventos y recintos heredados, versión de oferta y origen web de la sesión. [Plan](STUDIO-INTEGRATION-PLAN.md).

## Inventario tecnológico

| Ubicación | Contenido |
|---|---|
| frontend/ | React 19, Vite 6, TypeScript, CSS, qrcode-generator y pruebas Node/tsx, jsQR en desarrollo. src alberga páginas, componentes, navegación, catálogo y checkout. public contiene imágenes y recursos. |
| backend/ | Node 22 en contenedor, HTTP nativo, TypeScript, pg 8, Redis 5 cliente, Argon2id y Swagger UI, Jest. src contiene composición, módulos, transporte y arranque. schema.sql, migrations, scripts, tests y compose.yaml concentran DDL y laboratorio. |
| docs/ | Análisis, arquitectura, diseño, C4, ADR, diagramas exportados, imágenes y guías tecnológicas. |
| specs/ | Spec Kit 001–005 Web, 006 Sprint 2/API REST, 007 cloud, 008 Identity. |
| .specify/, .agents/, .github/, scripts/ | Constitución, flujos y skills, CI de Sprint 2 y scripts de soporte. |
| raíz | README, AGENTS, manifiesto npm, Dockerfile multi-stage y exclusiones Git/Docker. dist y node_modules locales son resultados/dependencias. |
| laboratorio Studio | src/pages, modelos/servicios locales, server con middleware IA, pruebas, capturas históricas y recursos. React 19/TS estricto/Vite 6, Lucide y Fontsource. dist presente. |

Fuentes: [Web](../../frontend/package.json), [Core](../../backend/package.json), [Dockerfile](../../Dockerfile), [Compose](../../backend/compose.yaml), [CI](../../.github/workflows/sprint2.yml). Solo Web y Core tienen manifiestos de aplicación rastreados además del orquestador raíz. No se hallaron proyectos Studio o Access en principal. Las tres aplicaciones deben tratarse como clientes independientes de Core. La existencia de tres clientes no demuestra composición de microfrontends en una sola interfaz.

## Frontends y servicios

- **Web**. Home, cartelera/explorar, detalle, mapa, taquilla, carrito, checkout, confirmación, cuenta y Wallet. El explorador usa fetchEvents de datos locales, también cuando se habilita Core. Carrito y favoritos locales. Sin Core, las transacciones/entradas son simulación de navegador. Con Core, cliente REST enlaza checkout y cuenta real de laboratorio, aunque el pago sigue simulado. Wallet de cuenta lista pases emitidos al comprador. [Repositorio local](../../frontend/src/data/repository.ts), [App](../../frontend/src/App.tsx), [Cliente](../../frontend/src/lib/commerce/core-client.ts).
- **Studio**. Dashboard, biblioteca de eventos, asistente, edición, identidad, recursos, constructor/ biblioteca de recintos, reportes y exportación. La interfaz de equipos, ventas, audiencia y accesos usa simulación/libro local. Gemini es la integración externa implementada mediante middleware de Vite cuando está configurado. El release reporta una llamada exitosa histórica, y VENUE-GEOGRAPHY.md eleva la cifra histórica a 29 pruebas, TypeScript estricto y build. La comprobación interactiva de RC1 y el Maps autorizado quedaron pendientes según sus documentos. Evidencia local Studio: RELEASE-1.0-RC1.md, VENUE-GEOGRAPHY.md, INTEGRATION-READINESS.md, src/App.tsx y src/ledger.ts.
- **Access**. El rol GATE_OPERATOR existe en el JWT académico y en el esquema de cuentas. El alta pública crea FAN. No hay administración de operadores, asignaciones a eventos/puertas, escáner de cámara ni pantalla de operación en principal. El endpoint verifica QR firmado vía Tickets y registra respuesta y admisión ganadora en PostgreSQL. El acceso por rol global no verifica alcance de evento/puerta ni guarda el actor. Studio muestra indicadores DEMO, sin ser un escáner. [Adaptador Access](../../backend/src/modules/access/infrastructure/postgres.ts), [ADR offline](../complementos/adrs/ADR-006-persistencia-operacion-offline-access.md). No hay padrón, revocaciones sincronizadas, cola de dispositivo ni reconciliación implementada. Ante fallo de conectividad se pierde la capacidad de obtener decisión autoritativa.

## Infraestructura y configuración

| Ámbito | Variables y dependencias |
|---|---|
| Core mínimo | DATABASE_URL y AFORO_JWT_SECRET. PORT, AFORO_HOST, NODE_ENV. Railway puede aportar RAILWAY_PUBLIC_DOMAIN; AFORO_PUBLIC_ORIGIN también configura exposición. AFORO_CORS_ORIGINS obligatorio para producción. |
| Cache y seed | REDIS_URL opcional, REDIS_CATALOG_NAMESPACE y REDIS_CATALOG_TTL_SECONDS. AFORO_SEED_DEMO controla la carga. Compose requiere AFORO_DB_PASSWORD. |
| Identidad | AFORO_IDENTITY_ENABLED valida presencia de configuración. AFORO_IDENTITY_SECRET y AFORO_WEB_ORIGIN habilitan cuentas con RESEND_API_KEY más AFORO_MAIL_FROM, o AFORO_MAIL_OUTBOX exclusivo local. AFORO_DEMO_AUTH y AFORO_OPERATOR_KEY habilitan el circuito académico de roles. |
| Web | VITE_AFORO_CORE, VITE_AFORO_IDENTITY, VITE_AFORO_API_ORIGIN. AFORO_DEV_API_TARGET configura el proxy local. |
| Studio | GEMINI_API_KEY de servidor, AI_PROVIDER, AI_MODEL, AI_PORT, AI_TIMEOUT_MS, AI_REQUESTS_PER_MINUTE, AI_CONCURRENT, AI_MAX_BODY_BYTES. VITE_GOOGLE_MAPS_KEY y VITE_GOOGLE_MAPS_MAP_ID opcionales. |
| Servicios | PostgreSQL 16 con volumen y Redis 7.4 volátil en Compose. Railway se documenta con red privada y health check. Resend es adaptador opcional según entorno. Gemini y Google Maps/Places están en el laboratorio. Sin SDK operativo de pasarela real, object storage o despliegue Studio/Access en Core. |

[Configuración Core](../../backend/src/config.ts), [Guía Railway](../../specs/007-railway-cloud/railway.md), [Identity 008](../../specs/008-identity-authentication/refinement/report.md). Los puertos 4182, 4310 y 4311 no aceptaron conexión. El HTTP del checkout, la versión desplegada y el esquema vivo no se validaron con esta auditoría. La meta histórica p95 de 250 ms queda pendiente en la evidencia de 006. [Rendimiento](../../specs/006-api-core-sprint2/closure/performance.md).
