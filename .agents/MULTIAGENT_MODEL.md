# AFORO — Modelo Permanente de Trabajo Multiagente

**Versión:** 1.0.0  
**Fecha:** 2026-12-05  
**Alcance:** Gobernanza operativa y colaboración permanente entre Product Owner, Dirección Técnica (ChatGPT), Codex y Antigravity (perfiles Neon y Carbon) en `AFORO-Fusion`, incluyendo la preparación para **AFORO Experience 2.0**.  
**Fuentes de verdad superiores:** [`.specify/memory/constitution.md`](../.specify/memory/constitution.md) y [`AGENTS.md`](../AGENTS.md).

---

## 1. Estructura de Roles y Responsabilidades

| Rol / Agente | Naturaleza | Responsabilidad Principal | Límites Explícitos |
| :--- | :--- | :--- | :--- |
| **Product Owner** | Humano | Visión, prioridades, aprobación de funcionalidades y autorización expresa de commits, push, merge, despliegues y pruebas sensibles. | Autoridad final de aprobación y publicación. |
| **Dirección Técnica — ChatGPT** | Humano / Dirección asistida | Estrategia, arquitectura, planificación, dirección artística, coordinación entre agentes y revisión conceptual. | No ejecuta cambios directos sin trazabilidad en Spec Kit. |
| **Codex** | Agente — Ingeniería y Desarrollo | UI/UX, frontend, backend, animaciones, prototipos/laboratorios creativos, levantamiento de apps, integraciones, migraciones, refactorización, pruebas (funcionales, unitarias, integración, E2E), corrección de defectos y vulnerabilidades, configuración/despliegue autorizado y registro técnico mínimo en Spec Kit. | No aprueba sus propias auditorías de seguridad ni altera la Constitution o ADRs sin aprobación. |
| **Antigravity — Perfil Neon** | Agente — Investigación y Aseguramiento Documental | Investigación tecnológica, análisis de requisitos, benchmark de proyectos/skills, documentación técnica y académica, diagramas arquitectónicos, reportes y análisis de resultados, consolidación de GitHub Spec Kit y revisión de trazabilidad/cumplimiento documental. | No modifica código funcional por defecto. |
| **Antigravity — Perfil Carbon** | Agente — Ciberseguridad y Auditoría Independiente | Ciberseguridad, modelado de amenazas, auditoría independiente de código, SAST/DAST y análisis de dependencias, seguridad de API/AuthN/AuthZ, seguridad de infraestructura/configuración, reportes de vulnerabilidades y verificación independiente de cierre. | No modifica código funcional ni corrige vulnerabilidades directamente; solo ejecuta pruebas de seguridad autorizadas en entornos controlados, nunca contra producción sin autorización específica. |

> [!NOTE]
> La asignación **Neon / Carbon** representa una distribución organizativa de trabajo dentro de Antigravity, no una afirmación sobre capacidades comparativas verificadas de los modelos.

---

## 2. Matriz RACI

Leyenda: **R** = Responsable de ejecutar | **A** = Aprobador final (Accountable) | **C** = Consultado | **I** = Informado.

| Actividad / Entregable | Product Owner | Dirección Técnica (ChatGPT) | Codex (Ingeniería) | Antigravity Neon | Antigravity Carbon |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Visión, priorización y aprobación funcional | **A** | **C** | I | I | I |
| Estrategia, arquitectura y dirección artística | **A** | **R** | C | C | C |
| Investigación tecnológica y benchmarks | I | **A** | C | **R** | C |
| Análisis de requisitos y `spec.md` (`/speckit-specify`) | **A** | C | C | **R** | C |
| Plan técnico y `plan.md` (`/speckit-plan`) | I | **A** | **R** | C | C |
| Desglose de tareas `tasks.md` (`/speckit-tasks`) | I | **A** | **R** | **R** | I |
| Implementación UI/UX, frontend, backend e integraciones | I | C | **R** | I | I |
| Pruebas unitarias, integración y E2E | I | I | **R** | C | I |
| Registro técnico mínimo del cambio en Spec Kit | I | I | **R** | **A** | I |
| Documentación técnica/académica y diagramas C4 | I | **A** | C | **R** | I |
| Consolidación de Spec Kit y revisión de trazabilidad | I | **A** | C | **R** | I |
| Modelado de amenazas y auditoría de seguridad (SAST/DAST) | I | **A** | I | I | **R** |
| Corrección de defectos y vulnerabilidades | I | C | **R** | I | C |
| Verificación independiente de cierre de vulnerabilidades | **A** | I | I | I | **R** |
| Evaluación de skills/dependencias externas (licencia/seguridad) | **A** | C | C | **R** | **R** |
| Commits, push, merge y despliegues | **A** | C | **R** (si autorizado) | I | I |

---

## 3. Clasificación de Tareas: ¿Qué Agentes Intervienen?

Para evitar auditorías repetitivas y consumo innecesario de tokens, cada tarea se clasifica antes de iniciar:

| Tipo de Tarea | Ejemplos | Flujo Requerido |
| :--- | :--- | :--- |
| **Nivel 1 — Solo Implementación** | Ajuste menor de UI, corrección de estilo, refactorización interna sin cambio de contrato ni superficie de ataque, bug funcional acotado. | **Codex** ejecuta, valida con pruebas locales y registra nota técnica breve en `specs/<NNN-feature>/tasks.md`. |
| **Nivel 2 — Investigación + Implementación** | Nueva funcionalidad UX/Experience 2.0, evaluación de librería/skill, cambio arquitectónico o de contrato API, nueva especificación. | **Antigravity Neon** investiga y consolida `spec.md` / `research.md` ➔ **Codex** implementa y prueba ➔ **Neon** consolida trazabilidad si hubo cambios documentales. |
| **Nivel 3 — Implementación + Auditoría Carbon** | Cambios en autenticación/autorización (JWT, RBAC, sesiones), pagos/webhooks/idempotencia, firma QR/Ed25519, exposición de APIs, configuración de infraestructura/CI/CD o dependencias críticas. | **Codex** implementa ➔ **Antigravity Carbon** audita en entorno controlado ➔ si hay hallazgos, **Codex** corrige ➔ **Carbon** verifica cierre independiente. |
| **Nivel 4 — Flujo Completo (Hito / Release / Experience 2.0)** | Cierre de sprint, nueva arquitectura visual mayor, integración cloud o preparación de lanzamiento. | **Dirección Técnica** define alcance ➔ **Neon** consolida Spec Kit ➔ **Codex** implementa y prueba ➔ **Carbon** ejecuta auditoría de cierre ➔ **Product Owner** aprueba publicación. |

### Regla de Excepción de Especialidad
La colaboración fuera de la especialidad asignada es **excepcional**, requiere justificación explícita del Product Owner o Dirección Técnica y debe quedar registrada en `specs/<NNN-feature>/tasks.md` (qué agente actuó, por qué y qué archivos tocó).

---

## 4. Integración con GitHub Spec Kit y Criterios de Entrada/Salida (Gates)

GitHub Spec Kit (`specs/<NNN-feature>/`) es la **única fuente central de trazabilidad**. No se crean sistemas paralelos de tickets ni documentos duplicados fuera de `specs/` y `docs/`.

| Fase Spec Kit | Artefacto Central | Responsable | Criterio de Entrada (Entry Gate) | Criterio de Salida (Exit Gate) |
| :--- | :--- | :--- | :--- | :--- |
| **1. Especificación** (`/speckit-specify`) | `specs/<NNN>/spec.md` (+ `research.md` opcional) | Neon (con Dirección Técnica) | Necesidad aprobada por Product Owner o Dirección Técnica. | Requisitos claros, criterios de aceptación medibles y alineados con la Constitution. |
| **2. Planificación** (`/speckit-plan`) | `specs/<NNN>/plan.md` | Codex / Dirección Técnica | `spec.md` aprobado. | *Constitution Check* superado (monolito modular + hexagonal), impacto en archivos definido y nivel de tarea (1–4) asignado. |
| **3. Desglose** (`/speckit-tasks`) | `specs/<NNN>/tasks.md` | Codex / Neon | `plan.md` aprobado. | Tareas atómicas, ordenadas por dependencia y con propietario de archivos claro. |
| **4. Implementación** (`/speckit-implement`) | Código en `frontend/`, `studio/`, `access/`, `backend/` | Codex | `tasks.md` disponible; sin colisión de archivos con otro agente. | Código implementado, suite de verificación ejecutada sin errores y registro técnico mínimo anotado en `tasks.md`. |
| **5. Auditoría** (solo Nivel 3 y 4) | `specs/<NNN>/SECURITY-AUDIT.md` (o sección en evidencia) | Carbon | Implementación estable y pruebas funcionales pasando. | Reporte objetivo con severidad, evidencia reproducible y veredicto (`APROBADO` / `CON HALLAZGOS`). |
| **6. Convergencia y Cierre** (`/speckit-converge`) | `specs/<NNN>/tasks.md` y documentación en `docs/` (si aplica) | Neon (y Carbon si hubo hallazgos) | Todos los hallazgos críticos/altos cerrados y verificados. | Trazabilidad completa, cero evidencias inventadas, balance de archivos reportado y listo para revisión del Product Owner. |

---

## 5. Protocolo de Transferencia de Tareas y Evidencias (Handoff)

Cada transferencia entre agentes (por ejemplo, `Neon ➔ Codex`, `Codex ➔ Carbon` o `Carbon ➔ Codex`) debe incluir un bloque breve y verificable (en el prompt de inicio o registrado en `specs/<NNN-feature>/tasks.md`):

```markdown
### Handoff [Agente Origen -> Agente Destino]
- **Feature / Spec**: `specs/<NNN-feature>/`
- **Nivel de tarea**: Nivel 1 | 2 | 3 | 4
- **Objetivo concreto**: <qué debe hacer el agente receptor>
- **Archivos tocados / propiedad**: <lista exacta de rutas>
- **Evidencia verificada**: <comandos ejecutados y resultado real, o "N/A - solo documental">
- **Pendientes / Riesgos**: <bloqueos, supuestos o decisiones pendientes>
- **Restricciones activas**: <ej. no modificar código, entorno controlado, sin commit/push>
```

Reglas de evidencia:
- Ningún agente puede inventar métricas, resultados de pruebas, escaneos o logs.
- Si una verificación no se ejecutó, debe declararse explícitamente como **no ejecutada**.
- Nunca incluir secretos, tokens, contraseñas ni claves privadas en handoffs o reportes.

---

## 6. Concurrencia, Aislamiento y Propiedad de Archivos

1. **Propiedad exclusiva por turno**: Dos agentes nunca deben editar simultáneamente los mismos archivos.
2. **Inspección previa obligatoria**: Antes de editar cualquier archivo, el agente debe ejecutar `git status -sb` y respetar cualquier cambio local existente sin sobrescribirlo ni revertirlo.
3. **Zonas de propiedad por defecto**:
   - **Codex**: `frontend/`, `studio/`, `access/`, `backend/`, `scripts/`, `tests/`, `package.json`, configuraciones de build/test y notas técnicas en `specs/<NNN>/tasks.md`.
   - **Antigravity Neon**: `docs/`, `specs/<NNN>/spec.md`, `specs/<NNN>/research.md`, consolidación de `specs/<NNN>/tasks.md`, `.agents/` (gobernanza/skills documentales) y `AGENTS.md` (con revisión previa de conflictos).
   - **Antigravity Carbon**: reportes de seguridad en `specs/<NNN>/SECURITY-AUDIT.md` (o `specs/<NNN>/evidence/security-*.md`) y checklists de seguridad. Solo lectura sobre código fuente.
4. **Rama de trabajo**: Según instrucción vigente en `AGENTS.md` §6.1, el trabajo se realiza en la rama `dev` (sin crear ramas adicionales ni operar sobre `main`, salvo nueva instrucción expresa del Product Owner).
5. **Prohibición de operaciones destructivas o de publicación autónoma**: Ningún agente ejecuta `git reset --hard`, `git clean -fd`, `git commit`, `git push`, `git merge` ni despliegues sin autorización expresa del Product Owner.

---

## 7. Protocolo de Gestión de Vulnerabilidades (Carbon ⇄ Codex)

1. **Detección y Reporte (Carbon)**:
   - Ejecuta análisis estático (SAST), revisión de dependencias, modelado de amenazas o pruebas dinámicas (DAST) **únicamente en entornos locales/controlados autorizados**.
   - Registra cada hallazgo en `specs/<NNN-feature>/SECURITY-AUDIT.md` con: ID (`SEC-NNN`), severidad (`Crítica`, `Alta`, `Media`, `Baja`), ubicación exacta (archivo y líneas), vector/impacto, evidencia reproducible (sin exponer secretos) y recomendación de mitigación.
2. **Priorización (Product Owner / Dirección Técnica)**:
   - Hallazgos **Críticos** y **Altos** bloquean el cierre del hito o despliegue.
   - Hallazgos **Medios** y **Bajos** se corrigen en el sprint o se registran como riesgo aceptado con justificación.
3. **Remediación (Codex)**:
   - Implementa la corrección respetando el monolito modular y la arquitectura hexagonal.
   - Agrega o actualiza pruebas automatizadas que cubran el caso corregido.
   - Registra el resumen técnico y los archivos modificados en `tasks.md` y notifica el handoff a Carbon.
4. **Verificación Independiente (Carbon)**:
   - Re-audita exclusivamente el alcance afectado y la regresión asociada (evitando re-auditar todo el repositorio innecesariamente).
   - Cambia el estado del hallazgo a `CERRADO (Verificado)` o `REABIERTO` con evidencia objetiva.

---

## 8. Política de Evaluación de Skills, Dependencias y Herramientas Externas

Antes de instalar cualquier skill, paquete npm, imagen Docker o herramienta externa:
1. **Procedencia**: verificar repositorio oficial, mantenedor y reputación.
2. **Licencia**: confirmar compatibilidad con el proyecto académico/comercial.
3. **Seguridad (Carbon)**: revisar permisos, scripts de post-instalación, vulnerabilidades conocidas y acceso a red/secretos.
4. **Compatibilidad (Codex / Neon)**: verificar que no rompa el monolito modular, el enfoque hexagonal ni el flujo de Spec Kit.
5. **Aprobación**: requiere visto bueno del Product Owner antes de incorporar cambios permanentes.

---

## 9. Preparación del Proceso para AFORO Experience 2.0

Para las siguientes etapas orientadas a **AFORO Experience 2.0** (evolución visual, animaciones, experiencias digitales interactivas, laboratorios creativos y consolidación del ecosistema):

1. **Dirección artística y alcance (ChatGPT + Product Owner)**: definen el concepto visual, interacciones objetivo y límites de rendimiento/accesibilidad.
2. **Investigación y especificación (Antigravity Neon)**: documenta benchmarks, requisitos funcionales/no funcionales, proporción nativa al 100 % de zoom (Constitution Principio III) y crea la nueva feature `specs/<NNN-experience-2-0>/spec.md`.
3. **Prototipado, laboratorio creativo e implementación (Codex)**: desarrolla prototipos, animaciones, componentes UI/UX e integraciones en `frontend/` (y clientes relacionados) con pruebas automatizadas y verificación de compilación limpia.
4. **Aseguramiento selectivo (Antigravity Carbon)**: interviene **solo** si Experience 2.0 introduce nuevas dependencias externas, manejo de datos de usuario/sesión, endpoints nuevos o cambios de configuración/despliegue.
5. **Cierre y trazabilidad (Antigravity Neon + Product Owner)**: consolida evidencias reales en Spec Kit y valida que la documentación académica/técnica refleje fielmente lo implementado frente a lo proyectado.

## 10. Ejecución y evidencia interagente

El [protocolo 020](../specs/020-engineering-governance/protocol.md) establece checkpoints y compuertas comunes. Codex registra implementación y medición. Neon consolida requisitos y evidencia. Carbon valida hallazgos de seguridad cuando corresponda. El Product Owner conserva la aprobación humana requerida. El traspaso incluye fase, estado, último intento, próximo paso y referencias de evidencia. Si el cliente no descubre estas skills automáticamente, abrir el SKILL.md enlazado desde AGENTS.md.
