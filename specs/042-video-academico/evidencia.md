# Registro del montaje · 16/12/2026

Alcance audiovisual autorizado en la solicitud del estudiante. Carpeta local de producción `ENTREGA_FINAL_AFORO/02_VIDEO/` y fuentes por plano en `ENTREGA_FINAL_AFORO/02_VIDEO/Creditos.md` *(archivos binarios y locución conservados localmente, excluidos del repositorio público)*. Se conservaron el informe y la fase 041 sin cambios.

| Control | Evidencia y alcance |
|---|---|
| G01 | Guion (`ENTREGA_FINAL_AFORO/02_VIDEO/Guion.md`) de 614 palabras en nueve bloques. Storyboard (`ENTREGA_FINAL_AFORO/02_VIDEO/Storyboard.md`) de 42 planos y 99 frases. |
| G02 y G03 | Registro de `npm run check` (`ENTREGA_FINAL_AFORO/02_VIDEO/Control/check.log`). Código 0, 97 pruebas Web ejecutadas y aprobadas, cero fallidas u omitidas. Incluye TypeScript, Vite y metadatos. No se ejecutó `check:all`. |
| G04 | No aplica. No se alteraron ni levantaron servicios de datos. |
| G05 | Recorrido local (`ENTREGA_FINAL_AFORO/02_VIDEO/Originales/recorrido-local.webm`) con Playwright, 1440 × 900, sin tráfico externo. Lector probado en 390 (`Control/lector-390.png`) y 1366 (`Control/lector-1366.png`) px, teclado, movimiento reducido y nueve selecciones sin desbordamiento. Sin permiso de micrófono solicitado por el agente. |
| G06 | Revisión de capturas, extractos y mosaico (`ENTREGA_FINAL_AFORO/02_VIDEO/Control/planos.jpg`). Se excluyeron los formularios con datos, identificadores de sesión y QR. Los originales sensibles permanecen en sus ubicaciones históricas. La identificación académica de portada es la autorizada. |
| G07 | Modelo C4 niveles 2 y 3, ADR 001–003 y 008. Tres clientes, un monolito modular hexagonal y un rol de administración dentro de Studio. Se distingue la confirmación de reserva de la selección. |
| G08 | [039](../039-concurrent-capacity-validation/reporte-5000.html) y [040](../040-repository-release-readiness/resultados.md). C con 1 reserva y 4.999 rechazos, B con 500 reservas y 4.500 rechazos. Sin sobreventa ni errores técnicos en ambos escenarios. Se reutilizaron mediciones. No se hicieron pruebas contra producción. |
| G09 y G10 | El montaje provisional es comprobable. Quedan pendientes la voz real, la comprobación auditiva de frases y la aprobación humana. Mantener abierto el cierre. |

## Iteraciones

Se descartó el tramo de Wallet con QR y el inicio de sesión. La primera hoja de contacto para vídeo presentó una altura impar incompatible con el relleno de FFmpeg. Se regeneró con dimensiones pares. La revisión de planos llevó a ampliar CP-01, recortar la región de interés en Escena Local y retrasar la entrada del carrito. Se verificaron nuevamente las secuencias de Web y Studio. Para validar los filtros se utilizó solo un fragmento instrumental con silencio añadido. No se generó voz.

El tiempo nominal se conserva al faltar tomas. El programa de exportación recalcula el reloj de cada bloque y permite afinar cada frase mediante marcas. La evidencia de sincronía con el estudiante requiere sus nueve grabaciones.

## Verificación de la previsualización

El MP4 provisional (`ENTREGA_FINAL_AFORO/02_VIDEO/AFORO_Prevision.mp4`) dura 300 segundos y ocupa 41.977.602 bytes. El control de FFmpeg (`ENTREGA_FINAL_AFORO/02_VIDEO/Control/AFORO_Prevision.md`) confirma 9.000 fotogramas decodificados sin errores, 1920 × 1080 a 30 fps, H.264 y AAC, música a −23,5 LUFS con pico de −8,8 dBFS y cero intervalos negros detectados. Las 99 entradas SRT coinciden con el reloj de composición. Se revisaron fotogramas del MP4 (`Control/verificacion.jpg`) y el mosaico de planos. No se observaron recortes de los textos de composición. Las vistas de aplicaciones incluyen acercamientos intencionales.

Faltan las nueve tomas del estudiante. Las instrucciones de montaje (`ENTREGA_FINAL_AFORO/02_VIDEO/LEEME.md`) detallan el renderizado definitivo y la revisión de sincronía. No se realizó síntesis ni clonación de voz. El estado pendiente corresponde al cierre de G09 y G10 del vídeo definitivo.

## Ampliación FINAL CUT · 16/12/2026

El bloqueo por falta de voz anterior queda resuelto. Se recibieron los nueve originales (reubicados en fase 044 a `ENTREGA_FINAL_AFORO/02_VIDEO/Narracion/Originales/`) y se comprobaron sus huellas SHA-256 (`ENTREGA_FINAL_AFORO/02_VIDEO/Control/Final/conservados.csv`). No se cambió la velocidad ni se sustituyeron frases. La denominación del docente en el vídeo definitivo sigue el último encargo del estudiante.

- G09 · Montaje definitivo (`ENTREGA_FINAL_AFORO/02_VIDEO/AFORO_Video_Final.mp4`) de 273,967 s y 59.709.888 bytes. Se revisaron los 44 planos, la voz, el reloj de 95 subtítulos y la continuidad. El primer render reveló recortes en el panel de Intelligence y la fecha del pase. Se ajustaron ambos y se repitieron la exportación y las verificaciones (`Control/Final/ultima0.jpg` y `Control/Final/ultima1.jpg`).
- G10 · Comparación y fuentes (`ENTREGA_FINAL_AFORO/02_VIDEO/Control/Comparativo_Final.md`), control del MP4 (`Control/Final/verificacion.json`) y prueba en Chrome (`Control/Final/reproduccion.json`). Se decodificaron 8.219 fotogramas sin intervalos negros ni discrepancias de presencia de subtítulos. El AAC del MP4 mide −15,3 LUFS y −2,1 dBTP.
- La regresión local (`ENTREGA_FINAL_AFORO/02_VIDEO/Control/Final/check.log`) ejecutó 97 pruebas Web, 97 aprobadas y 0 fallidas. La validación de los reportes experimentales reutilizó los JSON de laboratorio. Sin despliegues, cambios del producto ni operaciones remotas.

Las verificaciones técnicas quedan registradas. La aprobación artística corresponde al estudiante y se registra por separado de los controles.
