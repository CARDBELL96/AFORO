---
name: aforo-iterative-execution
description: Implementar o recuperar una tarea de AFORO que requiera varias iteraciones verificables.
---

# aforo-iterative-execution

**Propósito y activación.** Implementar o recuperar una tarea de AFORO que requiera varias iteraciones verificables.

**Procedimiento obligatorio y herramientas.** Abrir el checkpoint de la fase, acotar iteraciones y tiempo, ejecutar cada compuerta aplicable y conservar intentos fallidos. Si se repiten dos fallos equivalentes, documentar la corrección antes de reintentar.

**Restricciones.** Respeta el alcance autorizado, Constitution y AGENTS.md. Usa el [protocolo y checkpoint](../../../specs/020-engineering-governance/protocol.md) y conserva trabajo local ajeno.

**Aceptación, evidencia y salida.** El verificador autoriza el cierre o el checkpoint conserva un bloqueo, la evidencia y el siguiente paso.
