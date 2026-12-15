# Tareas y evidencia 019

- [x] Revisar arquitectura, ADR-003 y ADR-007 y cotejar controles en API Core.
- [x] Preparar Compose aislado, proxy local, perfiles de lectura, runner de contención e informe HTML.
- [x] Medir contención 10/50/100/250/500 VU y lectura sostenida a 50 VU. El umbral técnico falló en ambas corridas a 500 VU.
- [x] Validar pago y admisión en dos réplicas y ejecutar regresión con webhook simulado, registro y expiración concurrentes.
- [ ] Medir tráfico combinado, timeouts de adaptadores externos y resistencia de 30 minutos.
- [x] Medir reinicio de réplica, Redis y PostgreSQL con probes continuos en ventanas separadas.
- [x] Consultar en modo lectura escala, recursos y sondas de la aplicación Azure y estimar coste en West US.

| Escenario | Evidencia |
| --- | --- |
| Lectura normal, estrés, pico, resistencia | Perfiles en `backend/load/availability-read.js`. |
| 500 compradores / 100 entradas; 50 / 1 | `backend/load/run.cjs` verifica aceptaciones esperadas, rechazos, saldo y retenciones persistidas. |
| 50 intentos sobre mismo QR, QR distintos, compra duplicada y webhook repetido | Ver resultados y límites en results.md. |
| Correo simultáneo, expiración y tráfico Web/Studio/Access | Ver resultados y límites en results.md. |
| Fallos de réplica y dependencias | Fallos de réplica, PostgreSQL y Redis ejecutados con tráfico k6. Fallos de correo e IA quedan pendientes. |

Los informes históricos de la fase 006 se conservan y no representan esta fase.
- [x] Ejecutar pico experimental de lectura a 2500 VU. Umbral técnico fallido.
## Extensión

- [x] Añadir perfiles local directo, proxy y hasta cinco réplicas, telemetría por proceso y un control TCP independiente.
- [x] Reproducir rechazos TCP fuera de API Core y contrastar resultados ambiguos con SQL.
- [x] Agregar dashboard navegable, comparativas y evidencias de infraestructura.
- [x] Confirmar el escenario de 500 VU en Linux con dos réplicas y cola acotada, sin carga de fondo. Tres corridas limpias.
- [x] Ejecutar resistencia de 30 minutos y matriz diagnóstica.
- [x] Ejecutar 100 pagos y admisiones duplicadas y caos local con tráfico k6 e integridad SQL.
- [x] Probar 1000 VU en Linux después de confirmar 500 VU. El gate falló y quedó registrada la evidencia.
- [ ] Evaluar estabilidad de 1000 VU, cinco réplicas y HA tras resolver la saturación observada.
