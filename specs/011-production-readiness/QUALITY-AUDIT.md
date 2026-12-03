# Auditoría de calidad · Sprint 3

Corte de laboratorio en dev, 2 de diciembre de 2026. El [informe SEO y accesibilidad](SEO-ACCESSIBILITY-REPORT.md), la [matriz](COMPLIANCE-MATRIX.md) y los [riesgos de publicación](PRODUCTION-READINESS.md) detallan el alcance.

## Correcciones

- Web incorpora siete páginas legales en el router y footer. Usa WOFF2 local para la tipografía editorial y conserva su [licencia](../../frontend/public/fonts/BigShoulders-OFL.txt). Difiere las pantallas de compra, cuenta y Wallet. Elimina la espera artificial en la carga normal y precarga la foto principal de fichas DEMO conocidas.
- Se reforzaron foco, contraste, tamaños táctiles y nombres accesibles en portada, navegación y ficha. Access anuncia las decisiones con texto, icono y color. Studio y Access comparten favicon y excluyen rastreo.
- Se agrupa la lectura de inventario público de todos los eventos publicados. El bloqueo de la reserva sigue en PostgreSQL. API Core añade cabeceras, control de origen, correlación y cuota transaccional de medios. [Seguridad](SECURITY-AUDIT.md).
- Se actualizaron las revisiones compatibles de Vite y cross-spawn en sus lockfiles. Se conservó el modo simulado.

## Pruebas y medición

En Web se ejecuta npm run check, que incluye metadatos del build. Studio conserva npm test y npm run build. Access se verifica con npm run check:access. Core usa npm --prefix backend run check con PostgreSQL y Redis aislados.

Web registró 71 de 71 pruebas y validación del HTML en el perfil cerrado y con un origen de ensayo. Studio registró 29 de 29 y compilación. Access completó tipado y build. Core registró 24 de 24 pruebas en siete suites y 83,76 % de cobertura de líneas. El módulo inicial de Web pasó de 128,62 a 115,94 kB gzip en el build intermedio con Wallet diferida.

El [escenario de Chrome](../009-studio-integration/browser-smoke.cjs) admite AFORO_BROWSER_AUDIT=1 y AFORO_BROWSER_EVIDENCE apuntando a este directorio de evidencia. Verificó cinco tamaños por cliente, las siete rutas legales, el enlace de salto, la exclusión de cuenta y el circuito conectado. El escenario prepara la compra por HTTP y verifica Access desde el navegador con entrada manual. [Resultado](evidence/browser.json) · [Web](evidence/web-evento-publicado.png) · [Studio](evidence/studio-evento-publicado.png) · [Access](evidence/access-entrada-usada.png).

Lighthouse 13.6.0 usó el perfil móvil de laboratorio sobre Vite preview. [Medición inicial](evidence/lighthouse-baseline.json) · [Medición actual](evidence/lighthouse.json). El TBT informado es una métrica de laboratorio. INP, experiencia de campo y cobertura WCAG completa siguen pendientes.

La [segunda ronda](evidence/lighthouse-round-2.json) registró variación en Home y mantuvo LCP elevado en el detalle. Se conservaron ambas mediciones para distinguir el efecto sobre el tamaño de JavaScript de la latencia observada.

| Lighthouse móvil, última ronda | Rendimiento | Accesibilidad | Buenas prácticas | SEO | LCP | CLS |
|---|---:|---:|---:|---:|---:|---:|
| Home | 69 | 97 | 100 | 66 | 5,30 s | 0 |
| Ficha DEMO de The 1975 | 52 | 100 | 100 | 66 | 5,96 s | 0 |

Las dos páginas superan los objetivos de puntuación de accesibilidad y buenas prácticas en el ensayo. Quedan verificaciones automáticas sin aprobar en blancos táctiles de portada y nombre accesible del plano. Rendimiento y LCP quedan por debajo de sus metas. El resultado SEO incluye el bloqueo académico de rastreo. Las rondas locales no demuestran una mejora de LCP.

## Observabilidad

Health comprueba PostgreSQL. /metrics/cache expone métricas de Redis y Cache-Aside. Los logs de API incluyen ID de correlación, estado y duración. Studio y Access conservan sus indicadores de negocio. La analítica de navegación y conversión está documentada como integración futura. Cualquier activación debe definir finalidad, consentimiento, retención y una lista permitida de eventos agregados que excluya correos, QR, credenciales y rutas privadas.
