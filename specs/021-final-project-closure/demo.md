# Demostración técnica de AFORO en 12 minutos

| Tiempo | Qué mostrar | Evidencia |
| --- | --- | --- |
| 0:00–1:00 | Problema, actores y alcance de la plataforma. | C01 y C02 en la matriz. |
| 1:00–3:30 | C1–C4, puertos y límites de módulos. Explicar por qué PostgreSQL autoriza cupos y Redis acelera lecturas. | Arquitectura, esquema y diagrama de secuencia. |
| 3:30–6:30 | Compra simulada con Wallet, control de puerta y rechazo del segundo ingreso. | Playwright en entorno sintético y registros de integración. |
| 6:30–8:30 | Resultados de pruebas, cobertura y quality gates. | Jest, HTML de cobertura y Spec Kit 020–021. |
| 8:30–10:15 | Contención, réplicas, recuperación y restauración. Mostrar los valores y el fallo de 1.000 VU. | Dashboard de 019, SQL y comparación del restore. |
| 10:15–11:15 | Intelligence. Mostrar el modo del proveedor y explicar aprobación humana, validación y límites. | Configuración Studio y pruebas del adaptador. |
| 11:15–12:00 | Infraestructura pública, seguridad, SLO y pendientes. | Matriz C10–C13 y C17. |

Desde la raíz, con dependencias ya instaladas, Docker activo y Chromium de Playwright disponible:

```powershell
# Contraseña descartable de la base local exclusiva de pruebas.
$env:AFORO_DB_PASSWORD = Read-Host 'Contraseña del volumen local de prueba'
$env:AFORO_EXHIBITION_POSTGRES_PORT = '57543'
$env:AFORO_EXHIBITION_REDIS_PORT = '57489'
docker compose -p aforo-exhibition-021 -f backend/compose.yaml -f backend/compose.exhibition.yaml up -d --wait
$env:DATABASE_URL = "postgresql://aforo:${env:AFORO_DB_PASSWORD}@127.0.0.1:57543/aforo_test"
$env:REDIS_URL = 'redis://127.0.0.1:57489'
$env:CI = '1'
npm run demo:tests
npm run demo:open
npm run demo:e2e:headed -- --grep "Compra con"
npm run demo:e2e:report
npm run demo:coverage:open
Invoke-Item specs/019-concurrency-scalability-availability/evidence/dashboard.html
```

Para la exposición, conserva el [reporte E2E](../../test-results/e2e/index.html), la [cobertura API](../../backend/coverage/index.html) y el [dashboard k6](../019-concurrency-scalability-availability/evidence/dashboard.html) disponibles de antemano. El ensayo de 30 minutos se presenta con los resultados ya medidos. Las capturas de prueba usan cuentas sintéticas y enmascaran los datos del recorrido.

En la defensa distingue el orden de negocio de la medición. PostgreSQL contiene y verifica los cupos y canjes. El proveedor de pago de la demostración es simulado. El 99,9% es el objetivo de disponibilidad, y una prueba corta de recuperación describe solamente el intervalo observado.

En Windows, si 55542 está reservado, define AFORO_EXHIBITION_POSTGRES_PORT en un puerto local libre, como 57542, verificado en esta fase antes de iniciar Compose y usa el mismo puerto en DATABASE_URL. Redis admite el ajuste equivalente con AFORO_EXHIBITION_REDIS_PORT.
