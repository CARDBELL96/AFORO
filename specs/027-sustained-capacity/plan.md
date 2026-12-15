# Plan

Se reutilizan el contrato de tráfico, el contenedor k6 con 3 GiB, dos réplicas de 1,5 vCPU y un proxy de 0,5 vCPU de la fase 026. El proyecto `aforo-perf-027` crea su propio PostgreSQL, Redis y redes. Su plantilla de datos se genera desde el seeder nacional y se clona por corrida. Cada sector activo de capacidad positiva comienza con al menos 400 plazas sintéticas para sostener compras durante la ventana de medición. Las corridas comparten la distribución inicial entre sí. La fase 026 terminó con otra distribución de stock.

La matriz inicial ejecuta pausas de 20, 10, 5 y 2 segundos con la misma dispersión de arranque y un minuto de observación. La repetición programa 120 segundos, dispersa las llegadas en 30 segundos y aplica los umbrales de latencia a las solicitudes iniciadas entre los segundos 35 y 120. Los escenarios mantienen el umbral de abortar por degradación grave desde los 15 segundos. Los escalones adicionales de 15, 7 o 3 segundos permiten acotar el intervalo entre dos resultados. El análisis registra por separado simulaciones ejecutadas en un solo host y corridas con un generador físicamente separado.

La ruta para un generador separado usa el puerto de loopback del proxy, mediante un canal privado autorizado. k6 verifica el encabezado de fase en el chequeo de salud antes de abrir el escenario de carga. No se publica el API de laboratorio en una interfaz pública.

Las fases 019 y 026 aportan reglas, baseline y runners. Los cambios se limitan a utilidades de laboratorio y documentación. Se mantienen los ADR, el esquema de negocio y las vistas C4 oficiales.
