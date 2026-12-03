    # Comparativa medida

Windows, Node 22, PostgreSQL 16.15 local, k6 1.6.1, Redis 7.4.11 en port comunitario para Windows. Compose y CI están configurados con la imagen Redis 7.4. API, DB y generador comparten el host. Estas corridas breves miden el laboratorio.

## Catálogo Cache-Aside frente a PostgreSQL

Dos instancias del mismo código y base, una con Redis y otra sin él. Cuatro corridas secuenciales en orden PostgreSQL–Redis–Redis–PostgreSQL, calentamiento previo, 100 llegadas/s durante 8 s y comprobación de las 20 propuestas. Cada fila muestra sus propios percentiles. No se promedian percentiles entre corridas.

| Corrida | Modo | p50 ms | p95 ms | p99 ms | HTTP/s | Errores | Caídas de iteración | Hits | Lecturas SQL |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | postgres | 1,52 | 2,40 | 3,07 | 100,1 | 0 | 0 | 0 | 801 |
| 2 | redis | 1,18 | 1,62 | 1,89 | 100,1 | 0 | 0 | 801 | 0 |
| 3 | redis | 1,19 | 2,68 | 12,12 | 100,1 | 0 | 0 | 801 | 0 |
| 4 | postgres | 1,46 | 2,10 | 2,43 | 100,1 | 0 | 0 | 0 | 801 |

100 % de aciertos durante las dos corridas calientes. Se evitaron las 1.602 lecturas SQL que habría requerido el mismo número de peticiones con caché deshabilitada. p50 bajó en ambas corridas Redis. p95 y p99 variaron y una corrida Redis tuvo peor cola. El throughput se fijó por el generador y estas corridas no miden su límite. [Datos de catálogo](evidence/catalog/comparison.json) · [Gráfico](evidence/catalogo.svg).

## Reservas y contención

Se repite el guion del Sprint 2 con un comprador y un intento de reserva por VU, mismo sector por escalón, capacidad inicial de VU/2 y PostgreSQL como autoridad. Se agregó mediana al registro. Cambiaron la cola TCP solicitada, la consulta redundante, el puerto del proceso y las condiciones puntuales de la ejecución. Se excluyen de la distribución de reserva quienes fallaron antes de enviar el hold. HTTP/s incluye sesiones y reservas. Redis no atiende estas operaciones.

| VU | p95 base ms | p50 cierre ms | p95 cierre ms | p99 cierre ms | HTTP/s cierre | Errores base → cierre | Éxitos | Rechazo de aforo | Cupos inicial → final | Sobreventa |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 50 | 323,1 | 256,2 | 338,4 | 394,3 | 215,5 | 0 → 0 | 25 | 25 | 25 → 0 | 0 |
| 100 | 226,0 | 220,8 | 252,1 | 253,9 | 632,4 | 0 → 0 | 50 | 50 | 50 → 0 | 0 |
| 250 | 417,1 | 400,2 | 462,1 | 469,8 | 770,0 | 0 → 0 | 125 | 125 | 125 → 0 | 0 |
| 500 | 731,3 | 930,1 | 1047,4 | 1059,3 | 693,7 | 43 → 0 | 250 | 250 | 250 → 0 | 0 |
| 1000 | 1005,7 | 767,9 | 1138,6 | 1155,0 | 1004,2 | 439 → 428 | 500 | 72 | 500 → 0 | 0 |
| 2000 | 2069,5 | 1313,4 | 2086,1 | 2143,6 | 1074,9 | 944 → 1103 | 897 | 0 | 1000 → 103 | 0 |

La base no guardó p50. Conserva p99 y throughput en su [JSON original](../evidence/k6/runs.json). A 2.000 VU el p95 pasó de 2.069,5 a 2.086,1 ms, un aumento de 16,5 ms (0,8 %). Los errores técnicos subieron de 944 a 1.103. A 500 VU los errores bajaron a cero, con latencia más alta. Los registros mantienen errores de conexión local a los escalones superiores y no aíslan la capacidad interna del servidor. La meta de 250 ms queda pendiente. Hubo cero sectores sobrevendidos en los dos conjuntos. [Resultados completos](evidence/contention/runs.json) · [Gráfico](evidence/reservas.svg) · [Salida de 2.000 VU](evidence/contention/k6-2000.txt).
