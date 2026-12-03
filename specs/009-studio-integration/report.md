# AFORO · Informe de integración conectada

Rama dev. La implementación amplía el monolito modular y las capacidades verificadas de 006–008. Conserva las decisiones de [arquitectura](../../docs/02-arquitectura-software/ARCHITECTURE-TARGET.md), el sitio Web y la copia original del laboratorio.

## Estado por fase

| Fase | Resultado |
|---|---|
| Spec Kit | 009 para Studio y 010 para Access. Aclaraciones y análisis de dependencias en sus planes. Prerrequisitos de ambos directorios comprobados en modo sin persistencia. |
| Infraestructura | PostgreSQL portátil y Redis en loopback, pruebas con bases nuevas. Docker no estuvo disponible en PATH. Se aplicaron 001, 002 y 003 mediante el migrador en laboratorio aislado. Se comprobaron 25 tablas en un esquema nuevo, compuestas por las 17 de base más ocho de la extensión. Las instancias existentes no se inspeccionaron con credenciales de producción. |
| Identidad | Cuenta y cookie de 008. Alta de organización, membresía titular y asignación de operadores previamente verificados. Las lecturas y escrituras de Studio exigen rol y organización. |
| Studio | RC1 incorporado como cliente. Modo conectado para recintos, borradores, diseño, imágenes, oferta, asignación de puerta y analítica de compras simuladas. Borradores recuperables por organización en navegador. Los fixtures permanecen en su modo local y no se importaron. |
| Web | Modo de catálogo publicado seleccionable. Precio y disponibilidad del servidor, portada y banner publicados. Se conserva la página de detalle, Hero, reserva, checkout simulado y Wallet. |
| Access | Cliente mobile-first, cámara nativa o jsQR, entrada manual y asignaciones, historial y contadores. El mismo caso de uso central consulta Tickets y registra una sola admisión. El modo offline sigue como fase posterior según ADR-006. |
| Proveedores | Puertos de Gemini y medios integrados. Almacenamiento inicial de imágenes en PostgreSQL, sin proveedor nuevo ni facturación. Geografía manual y enlaces disponibles. No se verificaron credenciales reales de Gemini, Maps, Resend ni despliegue. |

## Trazabilidad y decisiones

- [Spec 009](spec.md), [plan](plan.md), [tareas](tasks.md) y [contratos](contracts.md). [Spec 010](../010-access-frontend/spec.md), [plan](../010-access-frontend/plan.md) y [tareas](../010-access-frontend/tasks.md).
- ST-01 y AC-01 corresponden a Organizations y asignaciones previstas por Identity/Access. ST-02/03 a StudioCatalog y la inicialización de inventario. ST-04 a lecturas por módulo. ST-05 a medios y Gemini. AC-02/03/04 a la fachada Access, persistencia y cliente en access/src/main.ts.
- [Migración 003](../../backend/migrations/003-ecosystem.sql) preserva el DDL anterior y admite solo transición aditiva. La publicación congela el recinto y los sectores. Reducir capacidad o editar una oferta publicada exige un caso de uso posterior que recalcule condiciones bajo bloqueo.
- **RN-04 sigue pendiente de confirmar.** Se mantiene la conducta de cuatro entradas acumuladas por comprador y evento. Todo cobro sigue siendo simulado y no se introdujeron asientos numerados.

## Archivos y verificación

- Creados: studio con las fuentes, medios, pruebas y documentación de RC1, más adaptadores de sesión y Core. access con entrada, configuración Vite, manifiesto y controlador de UI. Migración 003 y adaptadores en backend, escenario Jest y artefactos de 009/010.
- Actualizados: composición, HTTP, OpenAPI, registro de migraciones y adaptadores de los módulos existentes. La UI Web añade un adaptador de catálogo e imagen de referencia; root package.json añade arranque y verificación. RC1 mantiene sus 29 casos de prueba. Los archivos anteriores de Spec Kit y las evidencias previas se conservaron.

| Comando | Resultado medido |
|---|---|
| npm --prefix backend run check | 6 suites, 23/23 pruebas con PostgreSQL y Redis aislados. 83,38 % de líneas y 68,44 % de ramas. Incluye 003, aislamiento, publicación y multimedia, dos reservas simultáneas por el último cupo, compra/Wallet, dos intentos simultáneos de admisión, anulación y métricas. |
| npm run check con catálogo conectado configurado | 71/71 pruebas Web, TypeScript y build Vite. |
| npm --prefix studio test y npm --prefix studio run build | 29/29 pruebas RC1, TypeScript estricto y build conectado. |
| npm run check:access | TypeScript estricto y build Vite. El test de Core cubre autorización, idempotencia y concurrencia; el ensayo Chrome usa código manual. |

Una ejecución posterior del escenario Jest de ecosistema pasó con dos organizaciones independientes. Verificó que la segunda no pudiera usar un recinto ni leer una imagen de la primera, incluso al operar desde su propio espacio autorizado.

Chrome confirmó la ficha publicada en Web y Studio a 1440 px. A 390 px abrió la puerta con la cuenta del operador y verificó la admisión por entrada manual, su confirmación visible y el rechazo de un segundo uso. El escenario prepara cuentas, boleto y compra por HTTP con el buzón de pruebas. No reproduce el recorrido de checkout por clics ni prueba una cámara física. [Resultado](evidence/browser.json) · [Web](evidence/web-evento-publicado.png) · [Studio](evidence/studio-evento-publicado.png) · [Admisión](evidence/access-ingreso-confirmado.png) · [Entrada usada](evidence/access-entrada-usada.png).

## Alcance y pendientes

- La membresía inicial permite titular y operador. Una interfaz completa de administración de miembros, revocación de asignaciones y roles adicionales de RF-STU-01 queda pendiente. La validación conectada detecta entradas anuladas en el registro de Tickets. Falta el caso de uso administrativo de anulación.
- El historial de puerta registra decisiones atómicas sobre boletos reconocidos y reintentos de entradas usadas. Las denegaciones de alcance, firma o anulación se reflejan en pantalla, sin persistir en esa bitácora.
- La analítica tiene un límite de 1.000 pagos y 1.000 reservas activas por ficha para el listado. Recaudación y asistencia agregadas se calculan en el servidor. Quedan pendientes paginación, fase de venta, liquidación y edición transaccional posterior a publicación.
- El esquema de imágenes usa PostgreSQL con límite de 2 MiB por archivo. Antes de un despliegue público quedan por definir cuotas de almacenamiento, retención y una política para recursos sin referencia. Los recursos del laboratorio requieren evaluación de procedencia antes de una publicación externa.
- El flujo conectado no depende de proveedores externos para edición manual. La comprobación de cámara física, Maps y Gemini queda ligada a dispositivos o credenciales autorizados. No se desplegó ni se realizaron commits, merges o pushes.

[Guía local](quickstart.md).

## Evidencia incremental del 2026-12-02

- Studio incorpora registro, verificación y solicitud de restablecimiento a través de Identity. El enlace de actualización de contraseña sigue en AFORO Web. La evidencia previa de Resend documenta remitente de prueba y entrega limitada al titular. Falta verificar envío de correo a terceros con un remitente de dominio verificado.
- Equipo y permisos permite asignar puestos a operadores con correo verificado en un evento publicado de la organización. Listado, invitaciones, suspensión, supervisores, roles adicionales, auditoría administrativa y administración general quedan pendientes.
- Access incorpora selección de evento y puerta/sector, escaneo y entrada manual, historial del puesto, perfil y señalización de red; solo API Core confirma el ingreso.
- Verificación local: Studio 29 y Access 4 pruebas aprobadas, ambos compilados. Web aprobó 75 pruebas y npm run check. API Core aprobó 20 y omitió 15, con 2 pruebas unitarias adicionales de autorización ejecutadas por separado. Falta validar el recorrido con PostgreSQL y las cuentas académicas. Sin despliegue.
- Capturas locales de inicio de sesión en escritorio y móvil en evidence/ de las fases 009 y 010.

### Avance del cierre funcional

Studio reemplazó la pantalla compartida con proyecciones de inventario y asistencia por evento, un acceso a la asignación de operadores y una vista de contexto de la organización. Access solicita la recuperación por Identity y usa el enlace de restablecimiento vigente. No se agregaron endpoints ni migraciones. Los nombres de organizaciones no son únicos según la migración 003. Aún falta determinar en producción el origen de los dos registros EPIS.

## Perfil persistente

El selector de organizaciones incorpora Mi perfil con nombre, teléfono y cambio de contraseña. El cambio revoca la sesión y devuelve al inicio de sesión.

## Validación local de perfiles y miembros

Se inició backend/compose.yaml con el proyecto aforo-local-proof y una sobreescritura temporal de puertos: PostgreSQL en 127.0.0.1:55434 y Redis en 127.0.0.1:56381. El puerto 55432 estaba ocupado. La base aforo_integration_test y los esquemas de ensayo se mantuvieron separados de los datos originales. La contraseña local se generó para el contenedor y no se registró en los documentos.

Ejecutar npm --prefix backend test con DATABASE_URL apuntando únicamente a aforo_integration_test y REDIS_URL al Redis local. Chrome usa el mismo DATABASE_URL y AFORO_BROWSER_START_PORT permite seleccionar puertos libres. Ejecutar el escenario de continuidad y el de cámara virtual por separado.

- Jest: 37 aprobadas, 0 omitidas. Migraciones 004, 005 y 006 verificadas en PostgreSQL local, incluidas la persistencia del perfil y la auditoría de suspensión/reactivación.
- Continuidad en Chrome: escritorio de 1440 px, tablet de 768 px y móvil de 390 px; verificación de registro, compra simulada, Wallet, persistencia del perfil y admisión duplicada.
- Las invitaciones, revocación definitiva, roles de supervisión, exportación y configuración operativa siguen pendientes.
- No se aplicaron migraciones en producción ni se desplegaron revisiones nuevas.

El nombre de organización no es único y la tabla original carece de fecha de creación. Estos hechos impiden atribuir el origen de dos registros EPIS por el nombre. No se consultó producción ni se alteraron las organizaciones.

### Evidencia local de módulos operativos

Jest aprobó 37 pruebas con PostgreSQL y Redis locales, sin omisiones. Studio aprobó 29, Access 4 y Web 75. Las compilaciones pasaron. Chrome autenticado capturó Entradas, Audiencia, Accesos, Equipo y Configuración a 1440, 768 y 390 px. Comprobó el CSV de la página de boletos, configuración guardada, asignación, escaneo mediante cámara virtual y rechazo de segundo ingreso. La evidencia está en evidence/studio-operations. El histórico de Accesos presenta los últimos 100 intentos registrados y la exportación de Entradas se limita a la página filtrada.

La revisión no se publicó. Quedan fuera de esta validación invitaciones, permisos ampliados, preferencias y seguridad de la organización, estado de integraciones y el respaldo/restauración de Neon.
