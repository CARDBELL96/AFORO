---
name: aforo-performance-engineering
description: Medir rendimiento, concurrencia, resiliencia o capacidad de AFORO.
---

# aforo-performance-engineering

**Propósito y activación.** Medir rendimiento, concurrencia, resiliencia o capacidad de AFORO.

**Procedimiento obligatorio y herramientas.** Consultar aforo-persistence y Spec Kit 019. Ejecutar k6 exclusivamente en laboratorio, registrar baseline, carga efectiva, percentiles, recursos y SQL. Separar errores de transporte, técnicos y rechazos comerciales. Repetir cambios comparables sin relajar invariantes ni umbrales.

**Restricciones.** Respeta el alcance autorizado, Constitution y AGENTS.md. Usa el [protocolo y checkpoint](../../../specs/020-engineering-governance/protocol.md) y conserva trabajo local ajeno.

**Aceptación, evidencia y salida.** G08 tiene datos reales, verificación de invariantes y límites de inferencia.
