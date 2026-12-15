# Comparación local de rendimiento

Cinco contextos nuevos de Chromium sobre Vite y API Core locales. Resolución 1440 × 900. Los datos son exploratorios y reflejan el comportamiento de desarrollo en esta estación. La primera observación de tarjeta usa el mismo selector Playwright en las dos corridas.

| Mediana | Fase 023 | Fase 024 |
| --- | ---: | ---: |
| DOMContentLoaded | 545 ms | 387 ms |
| First Contentful Paint | 836 ms | 632 ms |
| Primera observación de tarjeta | 1050 ms | 2174 ms |
| Recursos observados al completar la comprobación | 71 | 94 |

El contenido inicial se pintó antes. La primera tarjeta observada tardó más en la segunda corrida. Queda por aislar el costo de renderizar la cuadrícula y la carga de miniaturas en un build de producción con mediciones controladas. La fase compactó el manifiesto local de aproximadamente 62 KB a 12 KB antes de la medición final.

Evidencia cruda en antes.json y despues.json. Reproducción con performance.cjs y la URL local de cartelera.

## Corrección aplicada a la regresión de primera tarjeta (2026-12-07)

Se identificó que `frontend/src/pages/Events.tsx` montaba sincrónicamente los 200 componentes `<PosterCard>` en el primer render de `/eventos`. Se implementó renderizado progresivo inicial de 24 tarjetas con carga incremental automática mediante `IntersectionObserver` (y botón accesible de respaldo «Mostrar más eventos»), conservando el conteo total de los 200 eventos y el filtrado completo del catálogo. La medición comparativa en vivo contra Vite + API Core locales queda lista para re-ejecución con `node specs/024-web-visual-refinement/performance.cjs`.
