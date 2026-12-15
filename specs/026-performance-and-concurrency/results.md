# Resultados y diagnóstico · fase 026

El equipo local tiene un Intel Core i5-10300H con 4 núcleos físicos y 8 procesadores lógicos, Windows x64 compilación 26300 y 17 GB de RAM física reconocida. Docker Desktop asignó 8 CPU lógicas y 8,24 GB. La ejecución usó PostgreSQL 18.7, Redis 7.4.12, Node 22.23.5 y k6 0.57.0. El runtime Linux proviene de v1.0.7 y monta la compilación local actual. Las huellas de la compilación se registraron en [api-build-sha256.json](evidence/api-build-sha256.json). Los límites efectivos y el sistema anfitrión se registraron en [container-limits.txt](evidence/container-limits.txt) y [windows-host.json](evidence/windows-host.json).

Se conservaron los contratos de API Core y los tres clientes. La base PostgreSQL aislada contenía 200 publicaciones y 5000 compradores independientes. Los perfiles A y B se ejecutaron en la misma estación y sin tráfico público. El generador tenía un límite de 3 vCPU y 2 GiB. A tenía una réplica de 0,5 vCPU y 1 GiB. B tenía una réplica de 2 vCPU y 2 GiB.

## Línea base A/B observada

| Perfil | Carga | RPS | p95 lectura | p95 transacción | Error técnico |
| --- | ---: | ---: | ---: | ---: | ---: |
| A | 10 VU | 3,72 | 124,68 ms | 63,67 ms | 0 % |
| A | 100 VU | 34,53 | 701,77 ms | 409,42 ms | 0 % |
| A | 500 VU | 163,26 | 1617,86 ms | 1273,19 ms | 0,18 % |
| B | 100 VU | 34,12 | 342,27 ms | 51,25 ms | 0 % |
| B | 500 VU | 171,96 | 342,54 ms | 147,62 ms | 0 % |
| B | 1000 VU | 322,76 | 1873,65 ms | 440,63 ms | 0,19 % |
| B | llegada de 300 iter/s | 237,99 | 259,69 ms | 659,45 ms | 0 % |
| B | 500 VU sostenidos, 30 min | 177,54 | 15,52 ms | 48,34 ms | 0,024 % |
| B | 5000 VU programados | 262,29 | 11274,23 ms | 11363,11 ms | 46,34 % |

El intento con 5000 VU de B terminó por el umbral de seguridad a los 18,5 s. El pico en k6 durante ese tramo rondó el límite asignado de 3 vCPU. La saturación observada no identifica por sí sola qué capacidad alcanzaría el API con un generador separado. En A, a 500 VU, la CPU de API se acercó a 0,5 vCPU y el pool alcanzó 96 esperas en una muestra. La primera evidencia de latencia fuera del objetivo en A ocurrió a 100 VU. En B el límite operativo observado en los escalones probados queda entre 500 y 1000 VU bajo el patrón de pausa de 2 s. El ensayo abierto de A agotó el plazo en la preparación inmediatamente posterior al estrés y no generó su carga programada. Se conserva el intento.

El escenario navega el catálogo, reproduce el filtrado local del cliente, cotiza sectores, reutiliza sesiones preparadas e intercala una muestra de logins reales. Ejecuta compras simuladas, Wallet, consultas de Studio y asignaciones de Access. Los QR y la idempotencia tienen pruebas separadas. Las respuestas 429 y los rechazos HTTP 409 admitidos se contabilizan por separado del error técnico. Los objetivos de latencia se verifican con el volumen de tráfico registrado, incluidas las respuestas esperadas. La salida detallada distingue HTTP, iteraciones y VU observados.

## Estimación condicionada

Con 5000 VU y 2 s de pausa, la presión de llegada es varias veces el caudal que mantuvo B dentro de margen. Una pausa media de 20 s implica otro perfil y aproximadamente 250 iteraciones por segundo antes de descontar la latencia. Las iteraciones incluyen búsqueda sin HTTP y algunas transacciones emiten varias solicitudes, por lo que esa cifra no equivale a RPS. Para reproducir el escenario pausado en un laboratorio cloud privado, el punto de partida experimental son dos réplicas de 1,5 vCPU y 1 GiB, un proxy de 0,5 vCPU y un generador separado de al menos 3 vCPU y 3 GiB. Es un presupuesto para repetir la prueba de 30 minutos y el spike con el generador independiente. Presupuestar 20 conexiones de aplicación por réplica más conexiones de mantenimiento de PostgreSQL. La prueba local no determina un SKU cloud mínimo, una capacidad operativa de la configuración cloud ni un precio.
El caso independiente de expiración ejecutó una reserva de un cupo, un timeout inducido y reintento con la misma clave, un rechazo de otro comprador durante el hold y una admisión de reserva después del TTL real. Las cinco comprobaciones pasaron y la iteración duró 603 segundos.
Durante el soak se ejecutaron dos EXPLAIN ANALYZE puntuales sobre lecturas del catálogo. La consulta editorial tardó 0,605 ms y la consulta de inventario para 200 eventos tardó 2,854 ms. Ambas leyeron buffers en caché. La muestra no explica los segundos en la cola bajo ráfagas y orienta el siguiente análisis hacia espera del pool, serialización y CPU del generador.

El soak completó 370 940 iteraciones y 320 086 solicitudes HTTP. Registró 77 fallos técnicos y 28 583 rechazos funcionales esperados. El p99 fue 68,84 ms en lectura y 202,94 ms en transacción. Las muestras periódicas de PostgreSQL registraron un máximo de 22 conexiones y cero esperas de bloqueo o deadlocks. Los rechazos de inventario forman parte del tráfico medido y acortan el recorrido al evitar compras posteriores. Estos datos describen la mezcla y el stock durante esa corrida.

## Carreras independientes con el perfil B

| Carrera | Intentos | Aceptados HTTP | Rechazo esperado | Error técnico | Estado persistido |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 100 cupos | 5 000 | 100 | 1 602 | 3 298 | 100 reservas activas al consultar SQL |
| Último cupo | 5 000 | 1 | 3 463 | 1 536 | Una reserva activa al consultar SQL |
| Pago con clave repetida | 1 000 | 1 000 | 0 | 0 | Un pago, cuatro boletos |
| QR compartido | 5 000 | 1 | 4 999 | 0 | Una admisión |
| QR distintos | 1 000 | 1 000 | 0 | 0 | 1 000 admisiones |

El generador liberó los VU con una marca de tiempo común. Los p95 de dispersión local fueron 709 ms, 906 ms y 2 009 ms para las carreras de 100 cupos, último cupo y QR compartido. Las demás carreras completaron sus comprobaciones, incluida la separación de Wallet entre dos sesiones en el caso de pago. Las dos ráfagas de inventario preservaron el aforo y fallaron el criterio de completar todas las respuestas sin errores. Las pruebas de SQL dieron cero casos de inventario inválido, doble pago, doble admisión, doble emisión, propietario inconsistente de Wallet, reserva confirmada sin pago y boleto inconsistente. Los recuentos y estados se conservaron en [invariants.txt](evidence/invariants.txt).

Los logs del API confirmaron 3 298 y 1 536 respuestas HTTP 500 en las ventanas de las dos carreras de reserva. La instrumentación de PostgreSQL observó 3 299 y 1 536 timeouts en esas ventanas, con máximos de adquisición de 5 039 y 5 011 ms. Las colas de espera alcanzaron 4 941 y 4 487 solicitudes para un pool de 20 conexiones. Las consultas individuales alcanzaron 633 y 396 ms. La contención en el sector agota el tiempo de espera del pool y el tratamiento genérico devuelve 500. Una ampliación del pool que no limite la entrada puede trasladar la cola a PostgreSQL. La evidencia de las ventanas está en [hold-error-diagnosis.json](evidence/hold-error-diagnosis.json) y [hold-pool-diagnosis.jsonl](evidence/hold-pool-diagnosis.jsonl).

C repitió las carreras contra eventos nuevos. La de 100 cupos completó 100 HTTP 200 y 4 900 HTTP 409. La del último cupo completó un HTTP 200 y 4 999 HTTP 409. La del QR compartido completó 5 000 HTTP 200 con una admisión y 4 999 rechazos de negocio en el cuerpo. Los tres escalones registraron cero errores técnicos y cero respuestas 429. SQL confirmó 100 y una reserva activa en los sectores respectivos, una admisión y cero violaciones de las invariantes revisadas. [integrity-scaled-runs.json](evidence/integrity-scaled-runs.json) · [invariants-final.txt](evidence/invariants-final.txt)

## Comparación con dos réplicas

C usó dos API Core de 1,5 vCPU y 1 GiB por réplica, con un proxy local de 0,5 vCPU. PostgreSQL y Redis siguieron compartidos por las réplicas. Los escalones se ejecutaron de forma consecutiva sobre el stock resultante de pruebas anteriores. El tráfico exacto de pago, caché y bloqueos varía con ese estado. Se conserva la comparación como observación operativa.

| Carga con pausa base de 2 s | RPS | p95 lectura | p95 transacción | Error técnico |
| --- | ---: | ---: | ---: | ---: |
| 500 VU | 154,71 | 533,91 ms | 569,03 ms | 0,013 % |
| 1 000 VU | 287,18 | 3 615,35 ms | 2 226,21 ms | 0,015 % |
| 2 500 VU | 384,13 | 11 999,75 ms | 10 102,74 ms | 6,64 % |
| 5 000 VU | 235,81 | 11 385,50 ms | 11 393,77 ms | 78,36 % |

El ensayo de 5 000 VU de 2 s en C se abortó a los 16,45 s y k6 notificó 5 000 iteraciones interrumpidas. C tampoco cumplió el p95 de lectura con 500 VU en el escalón de 45 s. El chequeo de recuperación posterior al soak de B, al bajar a 10 VU, registró p95 de 26,03 ms en lectura, 62,43 ms en transacciones y cero errores técnicos.

El primer intento escalonado de C conservó 5 000 VU hasta la última muestra disponible a 3 min 26,9 s. k6 salió con código 137 y Docker registró el OOM de su contenedor de 2 GiB. No hubo resumen final de k6 de ese intento. La repetición elevó la memoria de k6 a 3 GiB, acotó el heap de Go y repuso la disponibilidad del catálogo sintético para ejercitar los pagos. El límite de CPU de k6, la tasa de pausas y la topología del API se conservaron. El inventario adicional se aplica solo al catálogo de laboratorio y mantiene las reservas y compras previas.

La repetición pasó los umbrales de k6 con 5 000 VU durante 5 min 30 s, incluidos 30 s de dispersión inicial y cinco minutos de carga posterior. Completó 78 755 iteraciones, 70 042 solicitudes HTTP y 6 956 pagos DEMO. El tráfico promedió 200,10 RPS en el intervalo total registrado y los p95 fueron 112,27 ms en lecturas y 167,80 ms en transacciones. Se observaron dos errores técnicos, el 0,0029 %, y 20 respuestas 429 contabilizadas aparte. k6 registró cero iteraciones descartadas por el programador y 95 interrumpidas al terminar los 20 s de gracia. El login tuvo un p95 de 702,71 ms en la muestra de 20 solicitudes. SQL posterior confirmó las invariantes revisadas. [Matriz CSV](evidence/matrix.csv) · [Percentiles por ruta](evidence/scenario-endpoints.csv) · [SQL posterior](evidence/invariants-post-retry.txt)

El generador ajustado alcanzó 2 215,94 MiB y un pico de CPU cercano a su cuota de 3 vCPU. El API alcanzó 57 peticiones activas simultáneas en una réplica y 35 solicitudes en espera en el pool, como picos muestreados. Los 5 000 VU incluyen las pausas de cada sesión. En la carga de pausa corta, el resultado sostenible verificado durante 30 min sigue siendo B a 500 VU. El resultado de C establece capacidad local para el patrón pausado medido. Queda pendiente comprobar 30 min a 5 000 VU, certificar el generador de forma independiente y medir una combinación superior de caudal con stock comparable. [Picos de recursos](evidence/resource-peaks.csv) · [Eventos de memoria](evidence/oom-events.txt)

## Recuperación de servicios

El catálogo respondió HTTP 200 durante la interrupción controlada de Redis en una muestra de 13 ms. Tras reiniciar Redis respondió en 12 ms con caché fría y 6 ms al repetir la consulta. Son sondas individuales. El reinicio controlado de API B durante una prueba con 100 VU confirmó el primer chequeo de salud posterior a los 3 807 ms. La corrida de tráfico terminó con código 0. Los datos por sonda y los contadores de aciertos, fallos y cargas de origen se conservan en [recovery.jsonl](evidence/recovery.jsonl).

## Regresión y alcance del cambio

Las cuatro suites completaron 191 pruebas con cero fallos u omisiones. API Core ejecutó 62 pruebas en 10 suites con PostgreSQL y Redis locales. AFORO Web ejecutó 86, Studio 38 y Access 5. Las compilaciones pasaron. Los tres clientes servidos desde sus builds devolvieron HTTP 200. Vite mantuvo un aviso de tamaño de chunk en AFORO Web. La prueba de ecosistema incluye webhooks duplicados y una notificación tardía con estado anterior simulado. El pago conserva el estado `paid` y la emisión permanece estable. Evidencias en [regression.json](evidence/regression.json), [api-regression.log](evidence/api-regression.log), [web-regression.log](evidence/web-regression.log), [studio-test.log](evidence/studio-test.log), [access-regression.log](evidence/access-regression.log) y [clients-smoke.log](evidence/clients-smoke.log).

El diagnóstico de llegada a 300 iteraciones por segundo registró latencia y códigos HTTP para nueve endpoints. Las 906 reservas de la muestra devolvieron 409 con el stock residual y la muestra no generó pagos. El p95 de la proyección nacional fue 480,21 ms frente a 20,26 ms del catálogo en caché. El desglose por código y ruta corresponde a esta muestra y las primeras corridas conservan percentiles globales. [endpoints.csv](evidence/endpoints.csv)

Se añadieron la fase `specs/026-performance-and-concurrency`, las composiciones `backend/load/compose.026*.yaml` y las herramientas `backend/load/026`. Se amplió el caso existente en `backend/tests/ecosystem.test.cjs` para cubrir el webhook tardío. Se conservaron los ADR, las vistas C4, el código de producto, los contratos, el QR firmado y el esquema de producción.

La compuerta G04 tuvo un intento fallido por timeout de conexión al puerto de loopback desde la sesión restringida. Se preservó el fallo en [G04-2.txt](evidence/gates/G04-2.txt). La repetición con acceso al mismo Compose local pasó las 62 pruebas. [G04-3.txt](evidence/gates/G04-3.txt)

Prometheus y Grafana quedaron activos en el laboratorio local. El panel muestra una selección de escenarios y usa el exportador de resultados de k6 y de los muestreos de recursos. Se comprobó la presencia del escenario sostenido y se capturaron las vistas de latencia, caudal, error y recursos. La matriz y el informe HTML conservan también los escenarios sin resumen de k6, con el código de salida cuando corresponde. [Informe HTML](evidence/report.html) · [Panel de resultados](evidence/grafana.png) · [Panel de recursos](evidence/grafana-recursos.png)
