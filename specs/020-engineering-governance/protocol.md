# Protocolo de ejecución y Definition of Done

**Ciclo.** SPECIFY → PLAN → IMPLEMENT → TEST → EVALUATE → DIAGNOSE → FIX → RETEST → VERIFY → DOCUMENT.

Antes de modificar código, registrar alcance, criterio, verificación propuesta, baseline, límites de autorización y Constitution Check en la fase. Tras cada intento, comparar los resultados con los criterios, aislar un diagnóstico y conservar el fallo. Aplicar la corrección justificada, repetir la verificación y ejecutar las regresiones pertinentes. Si la evidencia contradice el criterio, permanece pendiente. Cada intento automático tiene tiempo máximo y presupuesto total de corridas. Tras dos fallos con la misma huella se exige una corrección o hipótesis distinta documentada. El mecanismo no invoca agentes automáticamente.

| Gate | Qué verificamos | Evidencia mínima |
| --- | --- | --- |
| G01 | Requisitos y trazabilidad | Especificación, plan, criterio y tarea conectados. |
| G02 | Tipos y compilación | Código de salida y registro del compilador. |
| G03 | Unidad y regresión | Runner oficial, total y resultados por estado. |
| G04 | Integración | Servicios locales aislados, migraciones aplicables y suite sin omisiones obligatorias. |
| G05 | E2E | Escenario real, contexto y artefacto de navegador o cliente. |
| G06 | Seguridad | Revisión defensiva acotada y pruebas de autorización, secretos y datos según superficie. |
| G07 | Arquitectura | Referencia a código, contratos, ADR y C4 afectados. |
| G08 | Rendimiento/concurrencia | Baseline, JSON y SQL; separar saturación y rechazo comercial. |
| G09 | Validación visual | Referencias, capturas, recorrido por teclado, motion reducido y aprobación humana registrada. |
| G10 | Documentación/evidencia | Spec Kit actualizado, limitaciones y comandos reproducibles. |

Los perfiles docs, governance, backend, performance y visual establecen requisitos mínimos; añadir compuertas cuando el impacto lo exija. Declarar explícitamente el motivo de cada compuerta no aplicable. El perfil de backend exige PostgreSQL terminado en _test y Redis de loopback para G04; AFORO_REQUIRE_INTEGRATION impide una omisión silenciosa. Los demás controles usan los runners existentes o evidencia revisada. Un resultado registrado manualmente es una atestación con artefacto, no una prueba de autoría, criterio artístico ni autenticidad de un reporte. Los gates automáticos no se pueden aprobar manualmente.

**Definition of Done.** Todos los requisitos y criterios obligatorios están satisfechos. Compilación y regresiones pertinentes aprobadas. Arquitectura preservada, cero defectos críticos introducidos, evidencia accesible y Spec Kit actualizado. Si corresponde, aprobación humana. Rendimiento exige datos medidos e integridad exige concurrencia y verificación de invariantes. CI prueba el verificador y conserva los runners existentes. La revisión de un cambio no depende de que CI esté instalado localmente.

## Operación local

En la fase, crear verification.json usando el de 020 como ejemplo. Guardar las evidencias en la fase mediante rutas relativas. Desde la raíz:

```powershell
$phase='specs/020-engineering-governance'
node scripts/governance/checkpoint.cjs init $phase
node scripts/governance/checkpoint.cjs start $phase
node scripts/governance/checkpoint.cjs run $phase G03
node scripts/governance/checkpoint.cjs status $phase
```

Tras revisar evidencias, usar gate FASE G01 PASS ruta, criterion FASE CA-01 PASS ruta y close FASE. Un cierre incumplido devuelve 1. Para repetir run, indicar como argumento final la corrección aplicada. Si hace falta aprobación, usar review FASE ruta tras recibirla. Si se bloquea, usar block FASE causa evidencia intentos impacto siguiente-acción; para retomar usar resume FASE nota. Solo un proceso escritor debe actualizar un checkpoint de fase a la vez. Un límite agotado requiere un nuevo plan explícito y conservación del checkpoint anterior.

Estados PENDING, IN_PROGRESS, VALIDATING, FAILED_VALIDATION, REMEDIATING, BLOCKED, AWAITING_HUMAN_REVIEW y DONE. El JSON persiste la configuración, las últimas verificaciones, el historial y los bloqueos. Los logs de ejecución reciben un prefijo de secuencia y se conservan. Los artefactos deben estar dentro de la fase.

## Activación de skills

Codex puede descubrir skills en .agents/skills y el catálogo de una sesión ya abierta puede requerir recarga. AGENTS.md y MULTIAGENT_MODEL.md proporcionan la ruta explícita. En un agente sin catálogo compatible, cargar el SKILL.md indicado manualmente. Descubrimiento, activación por tarea y ejecución de gates son eventos distintos.

Para interrumpir una corrida, comprobar primero que el proceso finalizó. El punto de control guarda inFlight antes de ejecutar. Al retomar con resume, el intento previo queda en historial y consume un número de iteración aunque su evidencia no haya llegado a escribirse.
