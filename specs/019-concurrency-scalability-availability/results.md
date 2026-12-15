# Resultados medidos — 5 de diciembre de 2026

Entorno local Windows, Docker 29.10.1, PostgreSQL 16, Redis 7.4, k6 2.4.0, dos procesos Node de API Core y proxy HTTP en la misma máquina. No es una medición de Azure. Los percentiles son de reserva, mientras que el throughput incluye creación de sesión y reserva. Cada VU intenta reservar una entrada para un comprador DEMO distinto. Las SQL miden el saldo inmediatamente antes y después.

| VU | Cupos | Aceptadas | Aforo | Error técnico | req/s | p50 ms | p95 ms | p99 ms | Sobreventa |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 5 | 5 | 5 | 0 | 71,17 | 182,79 | 227,31 | 231,42 | 0 |
| 50 | 25 | 25 | 25 | 0 | 83,36 | 722,31 | 975,38 | 1000,98 | 0 |
| 100 | 50 | 50 | 50 | 0 | 52,24 | 2270,34 | 3226,11 | 3243,05 | 0 |
| 250 | 125 | 125 | 125 | 0 | 105,09 | 2890,56 | 3253,05 | 3525,09 | 0 |
| 500 | 100 | 100 | 320 | 80 | 170,70 | 3041,06 | 3634,87 | 3769,63 | 0 |
| 500, repetición | 100 | 100 | 267 | 133 | 183,98 | 2479,51 | 2974,30 | 3091,06 | 0 |
| 50, última entrada | 1 | 1 | 49 | 0 | 143,11 | 400,65 | 499,26 | 509,07 | 0 |

La lectura estable a 50 VU resolvió 3000 solicitudes, 49,37 req/s, p50 de 3,83 ms, p95 de 43,09 ms, p99 de 116,31 ms y 0 errores. La prueba de contención a 50 VU quedó por debajo de 1000 ms y 1 % de errores técnicos, en una oleada de 50 intentos. Las dos mediciones son independientes.

En ambas corridas a 500 VU, el número de errores técnicos coincidió con los rechazos TCP de loopback durante la creación de sesión. Aumentar a 4096 el backlog solicitado al proxy local no eliminó el defecto. El resultado señala un límite del entorno de generación/ingreso. La latencia de reservas que alcanzaron API Core creció desde 100 VU, compatible con contención, aunque no se aisló todavía el tiempo de bloqueo frente a la espera de pool. No se cambiaron transacciones ni políticas productivas sin datos que justifiquen hacerlo.

## Integridad y recuperación

- Los 50 pagos simulados con una misma clave devolvieron una sola orden. PostgreSQL confirmó una orden y dos tickets. Entre 50 escaneos simultáneos del mismo QR hubo una admisión. Un QR distinto lanzado con la misma tanda también se admitió. Las peticiones pasaron por los dos puertos de réplica.
- Al detener una réplica se observaron 2 respuestas 502 y 15 respuestas 200 en la ventana de caída. El primer 200 se observó 215 ms después del primer probe de esa ventana. Se observó respuesta 200 en toda la ventana tras reiniciarla.
- Redis detenido: 14 respuestas 200 durante la ventana de fallo. PostgreSQL detenido: una respuesta 200 durante la detección inicial y 11 respuestas 503. Tras el comando de reinicio, cuatro 503 antes del primer 200 observado a 861 ms desde el primer probe de recuperación. Este reloj excluye la duración del comando Docker. Se conservaron los recuentos de 1 pago, 2 tickets y 2 admisiones.
- Las muestras de Docker representan PostgreSQL y Redis y no capturan picos breves ni consumo por réplica. En las muestras de la corrida principal, PostgreSQL llegó a 11,66 % de CPU y Redis a 0,96 %. En esas muestras, la memoria fue 69,7 MiB y 7,65 MiB, respectivamente. No es una estimación de capacidad.

## Azure

Consulta de solo lectura en West US. La configuración devuelta define 0,5 vCPU, 1 GiB, min/max de 1 réplica y puerto 4310. Startup TCP cada 3 s, liveness TCP cada 10 s y readiness HTTP /health cada 10 s. La respuesta devolvió nula la revisión lista y las reglas explícitas de escala en esa consulta. No se certificó disponibilidad de producción. La evidencia está en `evidence/azure-readonly.json`.

## Evidencia

[Gráficos y SQL de inventario](evidence/main/index.html) · [Última entrada](evidence/last-seat/runs.json) · [Pagos y QR](evidence/integrity/integrity.json) · [Fallos controlados](evidence/resilience/resilience.json) · [Lectura estable](evidence/read-steady-50/read.json)
## Lectura experimental a 2500 VU y regresión

El pico llegó a 2500 VU. Registró 31.744 solicitudes, 775,56 req/s, 9735 errores técnicos (30,67 %), p50 de 720,04 ms, p95 de 3157,13 ms y p99 de 4968,10 ms. Falló el umbral de errores. El escenario fue de lectura local.

En 15 muestras separadas de pg_stat_activity durante la ventana de lectura se observaron como máximo 4 conexiones, excluyendo la consulta de muestreo. No se capturaron conexiones activas ni en espera de bloqueo. El muestreo no captura la espera del pool durante las oleadas de reserva.

Jest con PostgreSQL y Redis locales pasó 56 pruebas en 9 suites, sin omisiones. La fase añade registro concurrente de un correo y expiración concurrente. La suite de ecosistema ya dispara dos webhooks firmados en paralelo contra un adaptador simulado y comprueba una sola entrada.

Al finalizar la primera iteración quedaban pendientes la resistencia de 30 minutos, la caracterización de timeouts externos, la mezcla concurrente de los tres clientes, las métricas por réplica y las cuotas efectivas de Neon/Upstash. Las secciones siguientes actualizan esa evidencia. El 99,9 % sigue siendo un objetivo mensual.

[Pico a 2500 VU](evidence/spike-read-2500/read.json) · [Regresión Jest](evidence/jest-regression.txt) · [Muestras de conexiones](evidence/runtime-samples.jsonl) · [Repetición 500 VU](evidence/retake-500/index.html)
## Extensión de diagnóstico TCP

En la primera ronda con una réplica detrás del proxy, el cliente recibió 19 respuestas exitosas de reserva y PostgreSQL contabilizó 41 retenciones activas para el evento, sin sobreventa. La discrepancia de 22 demuestra por qué debe conciliarse una respuesta ambigua con la misma clave de idempotencia. Ni k6 ni el proxy reintentan silenciosamente. El plazo de proxy se hizo explícito y configurable en laboratorio para aislar su efecto. La serie de comparación conserva 5 s.

El control mínimo de Windows devolvió solo 485, 305 y 499 conexiones aceptadas entre tres tandas de 500. Hay rechazos antes de alcanzar cualquier lógica de API Core, PostgreSQL o Redis. Esto reproduce el problema de transporte con k6 y un listener Node simple, pero no identifica por sí solo el mecanismo preciso de la pila del anfitrión. La serie de réplica mide además fallos HTTP que no deben atribuirse a TCP.

EXPLAIN ANALYZE de lectura, en la base aislada, observó índice reservation_sector en la consulta de expiración y escaneo secuencial barato en la tabla outbox pequeña. Los recuentos de inventario negativo, sobreventa, órdenes, emisiones y admisiones duplicadas fueron cero. El plan y los recuentos se conservan en evidence/extreme/sql.txt. No se propusieron índices con base en una muestra insuficiente.

La nueva lectura Azure informó Running, modo Single, latest aforo-api-core--latest y ready nulo. Conservó región, puerto, min/max y recursos de la lectura anterior. Un estado administrativo Running por sí solo no verifica la revisión lista ni disponibilidad.

Las configuraciones nuevas se midieron en el mismo anfitrión con la resistencia de 50 VU de fondo y se identifican por carpeta. Las ejecuciones también registran las huellas de los scripts una vez incorporado ese control. No se presentan como comparativas de capacidad exclusiva ni como resultados de Azure.
### Causa aislada y comparación de transporte

Con un listener HTTP 204 sin negocio, Node en Windows aceptó 232 de 500 conexiones en cada una de tres ejecuciones. En un contenedor Linux sin red externa, el mismo script aceptó 500 de 500 en las tres. Versiones v22.20.0 y v22.23.5, respectivamente. Los TCP 1212 también aparecieron en el camino directo de AFORO sin proxy. La causa reproducida es la aceptación de conexiones de ráfaga en el entorno Windows observado; el mecanismo exacto de cola del kernel no quedó medido. La hipótesis de una limitación exclusiva de k6, balanceador, PostgreSQL o Redis queda descartada para ese grupo de errores.

Escalonar el control TCP durante dos segundos dio 500 conexiones en las tres repeticiones. Las reservas en Windows con la misma llegada controlada registraron 0, 298 y 13 errores técnicos. La mejora del transporte no valida estabilidad del negocio. En el experimento de lectura con 100 llegadas solicitadas por segundo se registraron 2911 operaciones HTTP y p95 de 220,75 ms sin error HTTP; las iteraciones descartadas se consultan separadamente en el JSON.

Con Linux y 2 réplicas se reprodujeron tres ráfagas de 500 sin rechazos TCP. Los errores técnicos fueron 119, 0 y 0, y el p95 osciló entre 2733,55 y 3842,04 ms. Con dos fallos de sonda, la primera repetición registró 157 errores de upstream y las otras pasaron. Con plazo de proxy de 10 s se observaron 353, 347 y 0 errores. La instrumentación capturó hasta 210 esperas en el pool de una réplica, adquisiciones de hasta 7167 ms y timeouts simultáneos. Aumentar el plazo del proxy por sí solo no consolidó 500 VU. La fase prueba un límite de solicitudes en vuelo en laboratorio para contener la espera del pool. Esta política no cambia Azure ni las reglas de reserva.

El control local de 1000 VU se dejó sin ejecutar en la serie sin límite de solicitudes, porque las tres corridas previas de 500 no alcanzaron el criterio. El 2500 histórico fue lectura y falló el umbral. No se extrapola capacidad a 5000.
El perfil de llegadas constantes descartó 90 iteraciones sobre 3001 iniciadas o descartadas. El umbral de generación falló aunque las 2911 solicitudes HTTP registradas no devolvieron errores. Separar rechazos de HTTP de carga que k6 no pudo iniciar.

El límite local de 20 solicitudes activas por réplica y una cola de 600 hasta 15 s se implementó y verificó con un servidor controlado. La regresión cubre entrega de una sola escritura tras timeout y eliminación de encabezados hop-by-hop. En Linux con plazo de 10 s, tres ráfagas de reservas con el límite activo dieron 33, 0 y 0 errores técnicos, con 100 retenciones y cero sobreventas en todas. p95 15420,13, 7109,47 y 5798,54 ms. El límite protege al pool a costa de trasladar espera al proxy. Conservamos el valor por defecto anterior y el límite como opción de laboratorio, ya que la serie completa aún incumple la estabilidad.
### Resistencia ejecutada

El perfil incluyó un minuto de subida, 30 minutos a 50 VU y un minuto de bajada. k6 registró 83.109 lecturas en 1920,49 s, 43,27 req/s, 49 errores (0,059 %), p50 de 16,03 ms, p95 de 508,74 ms y p99 de 1335,08 ms. El error quedó por debajo del 1 %. La latencia p95 superó por 8,74 ms el objetivo de referencia. Parte de la corrida coincidió con las pruebas diagnósticas del mismo anfitrión y el mismo almacén de pruebas. Los resultados agregados no prueban estabilidad de memoria por proceso ni disponibilidad mensual. El log y las muestras Docker originales quedan en evidence/soak-baseline.

Con el límite activo se observaron como máximo 2 peticiones pendientes en el pool frente a 210 sin límite, y una adquisición máxima de 1171 ms frente a 7167 ms en las muestras. Esta mitigación reduce la presión sobre conexiones, aunque la cola de ingreso pasa a concentrar la espera. El ensayo de 100 solicitudes de pago simulado devolvió una orden y conservó dos entradas. En 100 escaneos concurrentes del mismo QR hubo una admisión y el segundo QR válido se admitió en la misma tanda. Pasaron por ambas réplicas. SQL confirmó una orden, dos emisiones, dos admisiones y dos ventas.

[Integridad a 100 intentos](evidence/extreme/integrity-100/integrity.json) · [Regresión de la cola del proxy](evidence/extreme/proxy-queue-test.txt)

### Caos con tráfico activo

A 10 VU en lectura se registraron 718 solicitudes y 51 errores (7,10 %) durante inyecciones. El umbral normal falló, como evidencia del impacto de la indisponibilidad provocada. Los probes separados vieron un 502 al retirar la réplica, 9 respuestas 503 con PostgreSQL detenido y 8 en la ventana de recuperación. El primer 200 de esa ventana llegó a 1673 ms desde su primer probe. Los 29 probes con Redis detenido o pausado devolvieron 200. Concurrencia y conmutación de una réplica no garantizan continuidad cuando PostgreSQL es indisponible. Se conservaron los recuentos de dos pagos, cuatro entradas y cuatro admisiones antes y después. Los comandos de inyección con reloj y los probes están en evidence/extreme/chaos/resilience.json.

La primera regresión Jest, ejecutada con carga diagnóstica paralela, falló en el caso Redis por el plazo de 125 ms. La repetición al terminar la carga pasó 57 de 57 pruebas en nueve suites con PostgreSQL y Redis reales aislados. Se mantuvieron el plazo y las aserciones. La prueba nueva de timeout de Mercado Pago usa un transporte controlado, exige fallo explícito 502 y verifica que no hay reintento automático. El escenario de ecosistema ejecuta Wallet, workspace Studio y canjes en paralelo con sesiones independientes, como regresión funcional.

### Confirmación independiente de 500 VU y navegador

Tras terminar la resistencia, las inyecciones y Playwright, se repitió el candidato de Linux con dos réplicas y 20 solicitudes en vuelo por réplica. Las tres ráfagas a 500 compradores dieron exactamente 100 reservas confirmadas y 400 rechazos comerciales por corrida, cero errores técnicos o TCP y cero sobreventas. El p95 fue 3618,42 / 2793,80 / 2077,20 ms. El throughput HTTP, incluidas sesiones, fue 171,35 / 257,95 / 320,43 req/s. Este resultado acota a un escenario demostrado la capacidad de 500 VU, con un solo sector en contención y los parámetros concretos. Los tiempos de espera no se trasladan a Azure como un SLA. Se conservan las corridas con carga de fondo que fallaron.

Playwright pasó ambos recorridos de tarjeta y Yape simulados con catálogo, Wallet, Studio, admisión y rechazo duplicado; el proveedor externo quedó fuera del selector. Cobertura Jest de 80,13 % statements, 71,68 % branches, 86,12 % functions y 85,16 % lines.

[Corridas de confirmación](evidence/extreme/linux-bounded-quiet/execution.txt) · [Resultados de navegador](evidence/extreme/e2e-local.txt)

### Exploración de 1000 compradores

Tras las tres confirmaciones limpias a 500 VU se elevó una sola corrida a 1000 VU en Linux, manteniendo el límite de 20 en vuelo por réplica. PostgreSQL confirmó 100 retenciones y cero sobreventas. Se observaron 542 rechazos de aforo y 358 errores técnicos, de los cuales 248 en sesión, con cero TCP rechazados. El p95 de las reservas que llegaron a ejecutarse fue 2641,95 ms. La cifra excluye al comprador cuya sesión no llegó a completarse. Se detuvo la escalada transaccional al fallar el gate. Evidencia en evidence/extreme/linux-bounded-1000/linux-2-1/runs.json.

**Pendientes.** Capacidad estable por encima de 500 VU, cinco réplicas, prueba de capacidad con la mezcla completa de los clientes, saturación y pérdida de red de PostgreSQL, recuperación con fallos de correo y Gemini, y cuotas/RTT efectivos de proveedores. Se cubrieron timeouts simulados de pagos, pruebas funcionales con los tres roles en paralelo y caída/reinicio de una réplica y almacenes con tráfico activo. Los resultados no demuestran alta disponibilidad de producción.
