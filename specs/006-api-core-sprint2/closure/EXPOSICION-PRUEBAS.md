# Demostración local de pruebas de AFORO

## Preparación

Desde la raíz, usar Node.js 22, Docker Compose y una base dedicada al ensayo. Instalar si falta alguna dependencia:

```powershell
npm ci
npm ci --prefix frontend
npm ci --prefix studio
npm ci --prefix backend
npx playwright install chromium
```

En la misma terminal, iniciar el proyecto Compose independiente y configurar solo conexiones locales. La contraseña indicada pertenece al laboratorio descartable y debe coincidir con la usada al inicializar su volumen.

```powershell
$env:AFORO_DB_PASSWORD = 'aforo_exhibition_local'
npm run demo:services
$env:DATABASE_URL = "postgresql://aforo:$($env:AFORO_DB_PASSWORD)@127.0.0.1:55542/aforo_test"
$env:REDIS_URL = 'redis://127.0.0.1:56489'
npm run demo:tests
```

Si Docker ya ofrece PostgreSQL y Redis locales, se pueden utilizar esos puertos con una base exclusiva terminada en `_test`. El comando completo compila API Core y aplica la cadena de migraciones. El comando E2E directo reutiliza la compilación de API Core. Los casos crean esquemas únicos y el E2E de exposición los elimina al terminar. Los puertos de Vite pueden cambiarse con `AFORO_BROWSER_START_PORT` si hay un proceso local ocupándolos.

## Acciones durante la exposición

| Acción | Comando desde la raíz | Archivo generado |
| --- | --- | --- |
| Ejecutar todas las pruebas y producir reportes | `npm run demo:tests` | `test-results/report/index.html` |
| Ejecutar solo la suite rápida | `npm run demo:unit` | `test-results/report/unit.html` |
| Abrir el informe de unitarias | `npm run demo:unit:open` | `test-results/report/unit.html` |
| Ver el navegador mientras corre el E2E | `npm run demo:e2e:headed` | `test-results/e2e/index.html` |
| Ver y ejecutar escenarios desde Playwright UI | `npm run demo:e2e:ui` | UI local |
| Abrir el reporte E2E, videos y trazas | `npm run demo:e2e:report` | `test-results/e2e/index.html` |
| Abrir la cobertura | `npm run demo:coverage:open` | `test-results/coverage/index.html` |
| Abrir el índice general | `npm run demo:open` | `test-results/report/index.html` |
| Actualizar el índice después de un E2E separado | `npm run demo:report` | `test-results/report/index.html` |

La cobertura API Core se genera también como `test-results/coverage/coverage-summary.json`, `coverage-final.json` y `lcov.info`. Las integraciones pueden desplegarse por archivo en la sección propia del índice. Los casos de Node Test y Jest conservan sus runners. Vitest UI requiere el runner Vitest y las pruebas actuales tienen reportes HTML sin cambiar su ejecución. El índice HTML cubre los resultados de integración sin añadir otro pipeline Allure. [Vitest UI](https://vitest.dev/guide/ui.html)

## Evidencias y privacidad

Playwright genera HTML y JSON con duración por escenario, capturas enmascaradas y evidencias de fallos. Videos y trazas sólo se guardan en el equipo local. Los QR, las claves y los códigos se ocultan de la captura. Los diagnósticos crudos, que pueden contener valores efímeros del entorno de ensayo, no se publican y quedan fuera de Git. CI archiva el índice y la cobertura. El reporte E2E se publica como artefacto si pasa la ejecución y con las trazas y videos desactivados. [Reporteros de Playwright](https://playwright.dev/docs/test-reporters)

En Playwright la compra de Mercado Pago externo se marca omitida. La suite Jest incluye Orders Sandbox con transporte controlado. Los pagos de tarjeta y Yape del recorrido local usan el adaptador académico.

## Resultados verificados

Ejecución del 3 de diciembre de 2026 a las 08:05 (Perú), en `dev`, commit base `c5dfb4ec04d11a78520eb67778f05fbf332f5a3f` más cambios locales. Windows x64, Node 22.20.0, Chromium Playwright, PostgreSQL 16 y Redis 7.4 en el proyecto Compose de exposición. Las migraciones se aplicaron desde cero y la segunda ejecución confirmó que ya estaban aplicadas.

| Suite | Aprobadas | Fallidas | Omitidas |
| --- | ---: | ---: | ---: |
| Web | 81 | 0 | 0 |
| Studio | 38 | 0 | 0 |
| Access | 5 | 0 | 0 |
| API Core sin servicios | 39 | 0 | 16 |
| API Core integrada | 55 | 0 | 0 |
| Playwright | 2 | 0 | 1 |

Los 16 casos omitidos deliberadamente sin servicios se aprobaron al ejecutar la suite integrada. Los recorridos Playwright duraron 31,6 segundos (tarjeta) y 24,0 segundos (Yape). Cada uno generó 19 capturas enmascaradas, videos y una traza. Se comprobó búsqueda y apertura de ficha, registro y login de comprador, reserva, persistencia del método de pago, visualización de Wallet y emisión. El escenario usa API HTTP para alta y publicación de un evento, sesión de Administrador Plus, creación de una cuenta y comprobación de su clave provisional. La interfaz de Studio realiza la asignación de puerta y sector, y la de Access rechaza un QR ajeno, admite un boleto legítimo mediante entrada manual y rechaza el segundo canje. No se ensayó una cámara física.

| Cobertura API Core | Sentencias | Ramas | Funciones | Líneas |
| --- | ---: | ---: | ---: | ---: |
| Línea base integrada histórica de este sprint | 76,51 % | 65,65 % | 84,40 % | 76,18 % |
| Último cierre de cobertura sobre TypeScript | 80,13 % | 71,68 % | 86,12 % | 85,16 % |
| Ejecución de exposición sobre TypeScript | 80,13 % | 71,68 % | 86,12 % | 85,16 % |

El índice de unitarias abrió en Chromium, desplegó el detalle por archivo y se verificó a 1440 y 390 px. También pasó `npm run check` de Web. GitHub Actions queda configurado y sin ejecución remota en esta intervención.
