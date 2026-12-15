# Resultados · fase 027

El laboratorio local se sembró con 200 eventos y 5 000 compradores. Cada corrida clonó 385 filas de inventario con 152 000 plazas totales, cero vendidos y cero retenidos. La huella inicial de todas las corridas se contrasta con [stock-template.json](evidence/stock-template.json). Los datos de fase 026 se conservaron en su proyecto de Compose.

## Primera matriz, incluido el arranque

Cada escalón programó 5 000 VU, 20 segundos de dispersión inicial y 60 segundos de carga máxima programada. La CPU del contenedor k6 tiene una cuota de 3 vCPU y el proxy de 0,5 vCPU. Los picos de Docker se interpretan como muestras, con variación alrededor de las cuotas asignadas.

| Pausa | RPS | p95 lectura | p95 transacción | Error técnico | Pagos DEMO |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 20 s | 145,01 | 5 819 ms | 6 373 ms | 0 % | 1 273 |
| 10 s | 246,70 | 5 755 ms | 6 115 ms | 0 % | 2 030 |
| 5 s | 254,40 | 12 030 ms | 12 003 ms | 30,44 % | 769 |
| 2 s | 386,93 | 12 193 ms | 12 001 ms | 31,75 % | 1 431 |

Los cuatro escalones superaron los objetivos de latencia. Las pausas de 5 y 2 segundos activaron el umbral de parada por errores técnicos. Los RPS incluyen respuestas fallidas. La consola de k6 mostró un recuento anómalo de iteraciones interrumpidas en el escalón abortado de 2 segundos. Se conserva el log y se usan las solicitudes, iteraciones completadas y métricas del resumen JSON para el análisis. [Matriz CSV](evidence/matrix.csv)

## Segunda matriz, ventana estable

Se aplicaron los objetivos a las solicitudes iniciadas entre los segundos 35 y 120, con dispersión inicial de 30 segundos. El corte de seguridad se mantuvo para toda la corrida. El resumen y la matriz conservan también las métricas agregadas de arranque, carga y drenaje.

Con 20 segundos de pausa, la ventana estable pasó los dos objetivos con p95 de 401,74 ms en lectura y 449,16 ms en transacciones, sin errores técnicos en 18 468 solicitudes. El promedio de toda la corrida fue de 177,49 RPS, con p95 de 801,89 ms en lectura y 1 121,77 ms en transacciones. Con 10 segundos, el p95 estable de lectura subió a 621,86 ms, el de transacciones a 555,91 ms y la tasa de errores técnicos estable se mantuvo en cero. Esa corrida promedió 346,41 RPS. La latencia de lectura cruza su objetivo antes de que los errores técnicos obliguen a abortar.

Con 5 segundos, la ventana estable registró p95 de 12 053 ms en lectura, 12 003 ms en transacciones y 17,36 % de errores técnicos. El promedio de la corrida subió a 386,34 RPS, mientras los pagos DEMO bajaron de 5 028 a 4 788 entre los escalones de 10 y 5 segundos. Cada corrida comenzó con el mismo stock y su base conserva las operaciones resultantes. A 10 segundos, la cola muestreada del pool llegó a 243 frente a 80 a 20 segundos. El generador y el proxy alcanzaron muestras cercanas a sus cuotas de CPU. Estos datos muestran presión en varios componentes del host compartido y motivan medir con un generador separado antes de atribuir toda la degradación al API.

Con 2 segundos, la segunda corrida se abortó aproximadamente al minuto por errores. Su ventana estable parcial registró 39,20 % de errores técnicos, con p95 de 11 901 ms en lectura y 10 984 ms en transacciones. La corrida promedió 418,43 RPS, con 30,75 % de errores técnicos en toda la ejecución. El cliente contó 1 980 respuestas exitosas de pago y SQL registró 1 982 plazas vendidas. La diferencia es compatible con pagos confirmados en servidor sin respuesta exitosa observada por k6. No se trazaron esos casos individualmente. También se observó el recuento anómalo de interrupciones de k6 en esta ráfaga. [Matriz CSV](evidence/matrix.csv)

El escalón intermedio de 15 segundos promedió 223,25 RPS y completó 3 432 pagos. Su ventana estable registró p95 de 3 053,09 ms en lectura y 2 714,98 ms en transacciones, con cero errores técnicos. La cola muestreada del pool llegó a 271 y el proxy registró mayor presión que a 10 segundos. Los percentiles variaron entre repeticiones y ritmos en el host compartido. **20 segundos fue la pausa más corta que cumplió los objetivos en la ventana estable observada.** La ventana abarcó 85 segundos y los objetivos de latencia global, con arranque incluido, se superaron también en esa corrida.

Las nueve corridas tuvieron la misma huella de inventario inicial. PostgreSQL registró cero violaciones en las consultas de inventario, pago, emisión, admisión, propietario de Wallet y consistencia de reservas. [Integridad SQL por corrida](evidence/integrity.json)

## Bloqueo inicial (resuelto en iteración Azure A2)

En la primera iteración local, el operador confirmó que no había un segundo equipo físico ni canal Tailscale configurado, dejando `CA-02` pendiente. Posteriormente se autorizó la **Alternativa A2** (dos VMs efímeras en Azure for Students conectadas por Global VNet Peering privado, sin modificar producción y con presupuesto máximo de USD 5).

## Certificación con generador independiente en Azure (Alternativa A2)

### Topología y aislamiento

- **Grupo temporal**: `rg-aforo-perf-027-tmp` (aislado de `rg-aforo` de producción; eliminado íntegramente al cierre).
- **Host SUT (`vm-sut-cl`)**: `Standard_D4s_v4` (4 vCPU, 16 GiB RAM, Ubuntu 24.04 LTS) en `chilecentral` (`10.27.1.4`). Ejecutó `aforo-perf-027` (`2× api-c` de 1,5 vCPU / 1 GiB, `proxy-c` de 0,5 vCPU / 256 MiB, PostgreSQL 18, Redis 7.4) con la misma plantilla verificada (`385` sectores, `152 000` plazas, `stockHash: d8360d08c6764d03655a4698e3574060`).
- **Host generador (`vm-k6-br`)**: `Standard_D4s_v4` (4 vCPU, 16 GiB RAM, Ubuntu 24.04 LTS, `k6 v0.57.0`) en `brazilsouth` (`10.27.2.4`).
- **Conectividad**: Global VNet Peering privado (`10.27.2.0/24 ↔ 10.27.1.0/24`), RTT medido `49,7–52,8 ms` en reposo (`57,1–58,0 ms` bajo carga), `0 %` pérdida de paquetes. Acceso SSH restringido por NSG únicamente a la IP del operador (`/32`); puerto `44327/tcp` permitido únicamente desde `10.27.2.0/24`. PostgreSQL y Redis nunca expuestos a Internet.

### Matriz de resultados independientes (Azure A2)

| Escenario | VUs | Pausa | Duración | RPS | p95 lectura (estable / global) | p95 transacción (estable / global) | Error técnico | Pagos DEMO = SQL `sold` | Invariantes SQL | Código |
| --- | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: | ---: |
| `azure-cal-p20` | 500 | 20 s | 69 s | 19,70 | 149,7 / 257,3 ms | 64,8 / 69,4 ms | 0 % | 150 = 150 | 0 | 0 |
| **`azure-soak-p20`** | **5 000** | **20 s** | **30m 50s** | **215,38** | **176,0 / 255,7 ms** | **72,8 / 73,0 ms** | **0 %** | **44 280 = 44 280** | **0** | **0** |
| `azure-p15` | 5 000 | 15 s | 136 s | 236,79 | 172,7 / 297,0 ms | 71,4 / 84,1 ms | 0 % | 3 589 = 3 589 | 0 | 0 |
| `azure-p10` | 5 000 | 10 s | 131 s | 352,41 | 173,0 / 294,0 ms | 74,7 / 88,8 ms | 0 % | 5 155 = 5 155 | 0 | 0 |
| **`azure-p7`** | **5 000** | **7 s** | **129 s** | **496,36** | **221,4 / 300,9 ms** | **156,0 / 193,0 ms** | **0 %** | **7 105 = 7 105** | **0** | **0** |
| `azure-p5` | 5 000 | 5 s | 127 s | 661,33 | 1 040,0 / 1 117,7 ms | 2 113,2 / 1 933,6 ms | 0,0285 % | 9 304 = 9 304 | 0 | 99 |

- **Certificación CA-02**: `azure-soak-p20` completó **398 530 solicitudes HTTP** y **442 608 iteraciones** durante **30 minutos efectivos** (`30m 50s` totales con drenaje) desde un host físicamente separado, con `p95` estable de lectura **`176,0 ms`** (`< 500 ms`), `p95` estable de transacción **`72,8 ms`** (`< 1 000 ms`, `~15–22 ms` de procesamiento interno sobre el RTT base de `57,1 ms`), **`0 %` de errores técnicos**, pico de `k6 RSS = 2 325 MiB`, `proxy-c = 19,67 %` CPU, `api_act = 80`, `pg_pool_wait = 21` y **cero violaciones en las 11 invariantes SQL**.
- **Diagnóstico confirmado de la anomalía `15 s` vs `10 s`**: en host compartido local, `stable-p15` registró `3 053 ms` por un pico sostenido de `12 s` en `t=38–50 s` (`api_act=272`, `pg_wait=239`) amplificado por contienda de CPU con `k6` (`316 %` CPU sobre 4 núcleos físicos). Con generador físicamente separado, **la anomalía desaparece**: `azure-p15` (`172,7 ms` / `71,4 ms`) y `azure-p10` (`173,0 ms` / `74,7 ms`) se comportan de forma monótona y limpia.
- **Límite operativo independiente**: el menor escalón aprobado a `5 000 VU` sube de `20 s` (host local) a **`7 s` (`496,36 RPS`, `221,4 ms` lectura, `156,0 ms` transacción, `0 %` errores)**. El primer incumplimiento ocurre en **`5 s` (`661,33 RPS`)**, donde `proxy-c` satura su cuota (`50,33 %` de `0,5 vCPU`) y la cola del pool PostgreSQL alcanza `339` solicitudes (`api_act = 437`), manteniendo aun así `0,0285 %` de errores técnicos y **cero violaciones SQL** (`9 304 = 9 304`).

### Comparación entre fases 026, 027 local y 027 Azure A2

| Fase / Entorno | Escenario destacado | RPS | p95 lectura | p95 transacción | Error técnico | Integridad SQL |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Fase 026 (local compartido) | 500 VU sostenidos 30 min (perfil B) | 177,54 | 15,52 ms | 48,34 ms | 0,024 % | 0 violaciones |
| Fase 026 (local compartido) | 5 000 VU / 5 min (perfil C, 20 s) | 200,10 | 112,27 ms | 167,80 ms | 0,0029 % | 0 violaciones |
| Fase 027 (local compartido) | 5 000 VU / 2 min estable (20 s / 10 s) | 177,49 / 346,41 | 401,7 / 621,9 ms | 449,2 / 555,9 ms | 0 % / 0 % | 0 violaciones |
| **Fase 027 (Azure A2 separado)** | **5 000 VU / 30 min (20 s) · límite 7 s** | **215,38 · 496,36** | **176,0 · 221,4 ms** | **72,8 · 156,0 ms** | **0 % · 0 %** | **0 violaciones** |

### Costos reales estimados del ensayo y limpieza

- **Duración total de VMs activas**: `~1 h 10 min` (`03:03–04:15 UTC`, `2 × Standard_D4s_v4` a `USD 0,269/h` + `~0,306/h` ≈ **`USD 0,68`** cómputo + **`USD 0,03`** discos/IPs + Global VNet Peering sobre ~`15 GB` acumulados ≈ **`USD 1,05`** = **total estimado `~USD 1,76`**, muy por debajo del tope autorizado de **USD 5,00**).
- **Limpieza verificada**: `rg-aforo-perf-027-tmp` eliminado por completo al finalizar; `0` recursos huérfanos fuera de `rg-aforo`.

### Evaluación de solo lectura: traslado futuro de API Core a `chilecentral`

- **Disponibilidad verificada en `chilecentral`**: `Microsoft.App/containerApps` (`True`), `Microsoft.App/managedEnvironments` (`True`), `Microsoft.DBforPostgreSQL/flexibleServers` (`True`) y `Microsoft.Cache/redis` (`True`).
- **Latencia desde Perú**: `chilecentral` (`~115 ms` TCP) mejora en **`~70–80 ms`** respecto a `westus` (`183–193 ms`).
- **Impacto económico**: Container Apps Consumption tiene tarifa ~15–25 % superior por vCPU/GiB-s frente a `westus`, pero dentro de la cuota mensual gratuita y con bajo tráfico académico el impacto neto sigue siendo bajo (`< USD 5/mes`). En contraste, migrar PostgreSQL de Neon (capa gratuita) a Azure Database for PostgreSQL Flexible Server (`Standard_B1ms` ~USD 12–15/mes) o Redis de Upstash (capa gratuita) a Azure Cache for Redis Basic `C0` (`USD 0,0308–0,077/h` ≈ USD 22–56/mes) incrementaría sustancialmente el consumo mensual frente a mantener Neon/Upstash. **Recomendación**: trasladar únicamente `aforo-api-core` (Container Apps) a `chilecentral` si se prioriza menor latencia hacia Perú, conservando Neon y Upstash mientras se opere bajo créditos estudiantiles.

## Alcance de archivos

Se añadió el Compose 027, el encaminamiento de loopback y las herramientas de plantilla, matriz y reporte. Se ampliaron `fixtures.cjs`, `balance.cjs` y `traffic.js` de fase 026 con opciones de laboratorio para 027. Se conservaron la ruta de ejecución de fase 026, sus evidencias anteriores, el código de producto, los ADR, las vistas C4 y las bases existentes.

`npm run check` pasó 86 de 86 pruebas y completó tipos, compilación y metadatos. La compilación de API Core y su integración pasaron las 62 pruebas de 10 suites. PostgreSQL usó una base de regresión propia de la fase 027 y Redis usó la instancia local del laboratorio con un espacio de nombres de regresión. [Regresión](evidence/regression.json) · [Log de integración](evidence/gates/G04-2.txt)
