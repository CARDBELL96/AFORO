# AFORO — Guía Universal de Instrucciones para Agentes de Desarrollo

Este documento establece las reglas operativas, arquitectónicas y de gobernanza obligatorias para cualquier agente de inteligencia artificial (Antigravity, Claude Code, GitHub Copilot, ChatGPT u otros) que opere en el repositorio **AFORO**.

---

## 1. Identidad y Alcance del Proyecto

- **Sistema**: AFORO — Plataforma integral de descubrimiento, compra, emisión y validación de entradas para eventos y conciertos en vivo en el Perú.
- **Contexto**: Proyecto del curso de Arquitectura de Software (Universidad Nacional de San Cristóbal de Huamanga).
- **Estado Actual (actualizado en Fase 040, conservando trazabilidad desde Sprint 01)**:
  - **Tres aplicaciones cliente independientes en `apps/`**:
    - **AFORO Web** ([`apps/web/`](apps/web/), originalmente `frontend/` en Sprint 01): portal público con catálogo, Escena Local, Discover flotante, compra DEMO y Wallet digital (`https://aforo.tech`).
    - **AFORO Studio** ([`apps/studio/`](apps/studio/), originalmente `studio/`): consola de organizadores, AFORO Intelligence y rol integrado Administrador Plus (`https://studio.aforo.tech`).
    - **AFORO Access** ([`apps/access/`](apps/access/), originalmente `access/`): escáner QR Ed25519 con soporte online y offline (`https://access.aforo.tech`).
  - **API Core Backend** ([`backend/`](backend/)): monolito modular con arquitectura hexagonal implementado, verificado con pruebas de integración contra PostgreSQL 16 y Redis 7, y desplegado en Azure Container Apps (pagos y pasarelas operan en modo `[DEMO / SIMULADO]` sin cargos reales).
  - **Base de Datos y Servicios Externos**: PostgreSQL 16 (Neon) y Redis 7 (Upstash) conectados para entorno académico; los flujos comerciales de cobro mantienen modo DEMO explícito.

---

## 2. Política de Idioma (Innegociable)

### Preferencia visual del usuario (2026-11-06)

Para ilustraciones académicas de arquitectura, usar como referencia el estilo de la imagen AFORO compartida por el usuario: fondo claro, paneles delimitados, colores suaves por módulo, iconos y títulos legibles. Mantener la precisión del monolito modular y la arquitectura hexagonal; la preferencia visual no implica aprobar todas las relaciones de la imagen.

### Contexto académico y referencias docentes (registrado el 2026-11-06)

- AFORO es un proyecto de la asignatura **IS-488 Arquitectura de Software**. Las revisiones deben priorizar la comprensión, justificación y trazabilidad de la arquitectura y del diseño para su exposición académica.
- La **GUIA 04: Análisis, Arquitectura y diseño de software. Documentación C4 en un sistema Marketplace**, de la docente Ing. Lizbeth Jaico Quispe (2026-II), establece como entregable del primer sprint la documentación completa del proyecto propio, versionada en el repositorio, y una exposición de 12 minutos por equipo. Cualquier integrante debe poder explicar de qué requisito procede cualquier componente del diagrama.
- Referencias proporcionadas por la docente: [diseño interno del Marketplace](https://github.com/devlizbethjaico/Marketplace-arquitSoft-02/tree/main/docs/03-dise%C3%B1o-de-software/dise%C3%B1o-interno) y [modelo C4 del Marketplace](https://github.com/devlizbethjaico/Marketplace-arquitSoft-02/tree/main/docs/04-modelo-c4). Son modelos metodológicos para adaptar a AFORO; no sustituyen sus requisitos ni sus ADR aprobados.
- Mantener una progresión comprensible: C1 (personas y sistemas), C2 (aplicaciones y almacenes), C3 (responsabilidades y relaciones de módulos dentro del backend) y C4 (clases, interfaces y colaboración de componentes seleccionados). El detalle interno complementario debe identificarse sin saturar la vista principal.
- El ejemplo docente utiliza Clean Architecture. AFORO conserva su enfoque hexagonal aprobado: explicar sus puertos, adaptadores, núcleo de dominio y dirección de dependencias, justificando las diferencias de organización sin copiar el dominio del Marketplace.
- Distinguir metas de calidad propuestas de resultados medidos, y diseño propuesto de implementación real. La documentación de arquitectura constituye un entregable académico aunque el backend siga pendiente de implementación.

1. **Español (Obligatorio)**:
   - Toda la documentación académica y técnica ([`docs/`](docs/)).
   - Especificaciones funcionales y requisitos ([`specs/`](specs/)).
   - Constitución del proyecto ([`.specify/memory/constitution.md`](.specify/memory/constitution.md)).
   - Reglas, instrucciones, explicaciones y respuestas al usuario en chats y PRs.
   - Contenido de las skills personalizadas en [`.agents/skills/`](.agents/skills/).
2. **Inglés (Técnico)**:
   - Código fuente, nombres de clases, interfaces, tipos, variables, tablas de base de datos y métodos (`HoldTicketsUseCase`, `IReservationRepository`, `reservations`, etc.).
   - Prefijos semánticos de Git (`feat:`, `fix:`, `docs:`, `chore:`).
3. **Preservación de Formatos**:
   - Conservar nombres obligatorios de archivos técnicos (`SKILL.md`, `AGENTS.md`, `CLAUDE.md`, `package.json`, `tsconfig.json`).
   - No traducir ni eliminar archivos de metadatos ni scripts generados por herramientas de soporte.

---

## 3. Arquitectura y Decisiones Aprobadas

Cualquier propuesta o implementación debe adherirse estrictamente a las decisiones arquitectónicas ya ratificadas:

1. **Estilo Arquitectónico**: **Monolito Modular** ([ADR-001](docs/complementos/adrs/ADR-001-seleccion-estilo-monolito-modular.md), [`docs/02-arquitectura-software/estilo-arquitectonico.md`](docs/02-arquitectura-software/estilo-arquitectonico.md)). Queda terminantemente prohibido proponer o introducir microservicios.
2. **Enfoque Interno**: **Arquitectura Hexagonal (Puertos y Adaptadores)** ([ADR-002](docs/complementos/adrs/ADR-002-adopcion-arquitectura-hexagonal.md), [`docs/02-arquitectura-software/enfoque-aquitectonico.md`](docs/02-arquitectura-software/enfoque-aquitectonico.md)).
   - Capa de Dominio: Entidades puras y objetos de valor independientes de frameworks, ORMs o librerías externas.
   - Capa de Aplicación: Casos de uso y puertos (`in` para fachadas, `out` para repositorios/adaptadores).
   - Capa de Infraestructura: Adaptadores primarios (controladores REST) y secundarios (PostgreSQL, Redis, Pasarelas).
3. **Módulos del Sistema (6 delimitados)**:
   - `Catalog`: Eventos, recintos, sectores, fechas y aforos.
   - `Reservations`: Bloqueo temporal (*Hold*) con TTL de 600 segundos, invariante de aforo y cuota máxima de 4 entradas.
   - `Payments`: Procesamiento idempotente de transacciones con pasarelas (Culqi/Niubiz) y recepción de webhooks.
   - `Tickets`: Emisión de pases y firma criptográfica asimétrica Ed25519 para códigos QR.
   - `Access`: Validación atómica en molinete de entrada (online con PostgreSQL y offline con IndexedDB).
   - `Identity`: Autenticación, JWT y control de acceso basado en roles (RBAC).
4. **Fronteras y Comunicación Inter-Modular**:
   - Prohibido acoplamiento directo entre bases de datos o adaptadores secundarios de módulos distintos.
   - Toda interacción entre módulos se realiza en memoria mediante contratos públicos explícitos (`I<Module>Facade`).
5. **Persistencia e Infraestructura**:
   - **PostgreSQL 16**: Única fuente de verdad transaccional autoritativa ([ADR-003](docs/complementos/adrs/ADR-003-concurrencia-integridad-inventario.md)).
   - **Redis 7**: Componente auxiliar exclusivamente para temporizadores de reserva (TTL) e invalidación de caché.
   - **Transactional Outbox**: Despacho garantizado *at-least-once* para eventos de integración ([`docs/02-arquitectura-software/componentes-arquitectonicos.md`](docs/02-arquitectura-software/componentes-arquitectonicos.md)).

---

## 4. Honestidad Técnica y Simulación (Innegociable)

1. **Principio de Transparencia**: Principio IV de la [Constitución](.specify/memory/constitution.md). Queda prohibido inventar código implementado, simular integraciones de pasarelas o afirmar que existen endpoints operativos cuando no lo están.
2. **Modo DEMO**: Mientras el backend no esté conectado al frontend, la interfaz debe explicitar que opera con datos de demostración (`DEMO`).
3. **Prohibición de Datos Falsos**: No generar métricas de rendimiento, latencias ni resultados de pruebas que no hayan sido efectivamente medidos mediante herramientas automatizadas.

---

## 5. Metodología: Spec-Driven Development (SDD) con Spec Kit

El repositorio utiliza **GitHub Spec Kit** como metodología oficial de desarrollo:

- Flujo obligatorio: `Constitution ➔ /speckit-specify ➔ /speckit-plan ➔ /speckit-tasks ➔ /speckit-implement ➔ /speckit-converge`.
- Las carpetas [`.specify/`](.specify/) y [`.agents/skills/`](.agents/skills/) son parte integral del repositorio versionado y deben conservarse intactas.
- Las skills personalizadas de AFORO (`aforo-*`) complementan y enriquecen a GitHub Spec Kit; no reemplazan sus comandos oficiales.

---

## 6. Seguridad de Git y Gobernanza del Código

1. **Ramas**: Por instrucción explícita del usuario del 2026-11-06, trabajar y subir cambios únicamente en la rama existente `dev`. No crear ramas adicionales ni trabajar directamente sobre `main`, salvo nueva instrucción explícita del usuario. Esta regla sustituye la convención anterior de ramas semánticas por tarea.
2. **No Destructividad**: Prohibido el uso de `git reset --hard`, `git clean -fd` o cualquier comando que elimine trabajo sin confirmación explícita del usuario.
3. **Commits y Pushes**: No realizar commits ni pushes remotos sin la debida revisión y autorización del usuario.
4. **Protección de la Documentación**: La estructura de carpetas de [`docs/`](docs/) es oficial e inmutable. No renombrar carpetas ni alterar la jerarquía de los 4 niveles C4 ni de los documentos académicos.

---

## 7. Verificación de Calidad y Pruebas

Antes de dar por concluida cualquier tarea técnica de código:
1. Ejecutar la suite de comprobación oficial del proyecto:
   ```bash
   npm run check
   ```
   (Incluye chequeo estático con `tsc --noEmit`, pruebas unitarias con `node --test` y compilación de producción con Vite).
2. Reportar con precisión: número de pruebas ejecutadas, pruebas pasando y pruebas fallidas. Nunca declarar una tarea como completada si `npm run check` arroja errores.

---

## 8. Política de Preservación Histórica y Trazabilidad (Innegociable)

AFORO es un proyecto académico cuya evolución debe ser verificable. Los documentos, especificaciones, decisiones arquitectónicas, skills e instrucciones de agentes forman parte de la evidencia del proceso de desarrollo. **No se permite eliminar, sobrescribir sin trazabilidad ni reescribir silenciosamente versiones históricas.**

### Reglas Obligatorias de Trazabilidad:
1. **Historial de Git Sagrado**: Preservar el historial de Git de todos los documentos, especificaciones, skills, ADR y configuraciones.
2. **Inspección Previa de Cambios**: Antes de modificar un archivo existente, comprobar su estado en Git y distinguir los cambios ya registrados de los cambios locales pendientes.
3. **Respeto a Modificaciones Locales**: Nunca descartar modificaciones locales de otra persona o agente.
4. **Modificaciones Incrementales**: Realizar cambios incrementales y justificados. No sustituir documentos completos cuando una edición localizada sea suficiente.
5. **Preservación de Nombres y Rutas**: Mantener los nombres y rutas requeridos por GitHub Spec Kit y los agentes, evitando crear copias que puedan confundirse con la versión activa.
6. **Supersesión de Decisiones Arquitectónicas**: Cuando una decisión arquitectónica cambie sustancialmente, conservar la decisión anterior y documentar su sustitución mediante un nuevo ADR o un mecanismo explícito de supersesión (`SUPERSEDED BY ADR-XXX`).
7. **Control de Versiones y Fechas**: En documentos académicos importantes, registrar versión, fecha y resumen de cambios cuando corresponda, sin alterar retrospectivamente fechas históricas.
8. **Prohibición de Alteración Retrospectiva**: No modificar fechas de creación, aprobación o ratificación anteriores para aparentar continuidad.
9. **Ciclo de Vida de Versiones y Skills**: No borrar versiones antiguas, especificaciones o skills sin autorización explícita. Si una versión queda obsoleta, marcarla como reemplazada y enlazar su sucesora.
10. **Análisis de Impacto en Enlaces**: Antes de eliminar o renombrar archivos, analizar exhaustivamente referencias entrantes y efectos sobre herramientas y documentación.
11. **Prohibición de Carpetas Ad-hoc**: No crear carpetas `backup`, `old` o `v2` indiscriminadamente. Confiar en el historial de Git para versionado y utilizar archivos históricos explícitos únicamente cuando exista una justificación académica o técnica.
12. **Gobernanza de Commits**: Registrar los cambios con commits descriptivos una vez autorizados por el usuario. No hacer commits, pushes ni merges automáticamente.
13. **Informe de Balance en Cierre de Tareas**: En el informe final de cada tarea, especificar obligatoriamente los archivos creados, modificados, conservados y, si aplica, propuestos para sustitución.

---

## 9. Modelo Permanente de Trabajo Multiagente (Codex + Antigravity)

El repositorio opera bajo un modelo permanente de separación de responsabilidades formalizado en [`.agents/MULTIAGENT_MODEL.md`](.agents/MULTIAGENT_MODEL.md) e integrado directamente con GitHub Spec Kit (`specs/<NNN-feature>/`) como única fuente central de trazabilidad:

- **Product Owner**: Visión, prioridades, aprobación funcional y autorización expresa de commits, push, merge, despliegues y pruebas sensibles.
- **Dirección Técnica (ChatGPT)**: Estrategia, arquitectura, planificación, dirección artística, coordinación y revisión conceptual.
- **Codex (Ingeniería y Desarrollo)** — Perfil en [`.agents/skills/aforo-codex-engineering/SKILL.md`](.agents/skills/aforo-codex-engineering/SKILL.md): UI/UX, frontend, backend, animaciones, prototipos, integraciones, pruebas, corrección de defectos/vulnerabilidades y registro técnico mínimo en Spec Kit.
- **Antigravity — Perfil Neon (Investigación y Aseguramiento Documental)** — Perfil en [`.agents/skills/aforo-antigravity-neon/SKILL.md`](.agents/skills/aforo-antigravity-neon/SKILL.md): Investigación tecnológica, requisitos, benchmarks, documentación técnica/académica, diagramas arquitectónicos y consolidación de Spec Kit. No modifica código funcional por defecto.
- **Antigravity — Perfil Carbon (Ciberseguridad y Auditoría Independiente)** — Perfil en [`.agents/skills/aforo-antigravity-carbon/SKILL.md`](.agents/skills/aforo-antigravity-carbon/SKILL.md): Modelado de amenazas, auditoría independiente, SAST/DAST en entornos controlados, seguridad de API/Auth/infraestructura, reportes de vulnerabilidades y verificación independiente de cierre. No modifica código funcional.

> [!NOTE]
> La división **Neon / Carbon** es una asignación organizativa de roles dentro de Antigravity, no una afirmación comparativa sobre capacidades de modelos. Toda colaboración fuera de especialidad es excepcional, requiere justificación y debe registrarse en `specs/<NNN-feature>/tasks.md`.




## Gobernanza de ingeniería y checkpoints

Aplicar el ciclo SPECIFY → PLAN → IMPLEMENT → TEST → EVALUATE → DIAGNOSE → FIX → RETEST → VERIFY → DOCUMENT. Usar el [protocolo 020](specs/020-engineering-governance/protocol.md) para definir criterios, clasificar G01–G10, guardar evidencia y verificar el cierre. Un fallo obligatorio, una evidencia ausente o una aprobación pendiente impiden DONE.

Cargar manualmente la skill correspondiente si el cliente no la ofrece en su catálogo. Capacidades disponibles en `.agents/skills/`:

- `aforo-iterative-execution` y `aforo-quality-gates` para estado persistente y verificación.
- `aforo-testing-engineering` y `aforo-performance-engineering` para pruebas y mediciones.
- `aforo-architecture-guardian` y `aforo-spec-traceability` para arquitectura y evidencias.
- `aforo-visual-validation` para navegador y revisión artística.
