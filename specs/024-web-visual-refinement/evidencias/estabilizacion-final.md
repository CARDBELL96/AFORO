# Informe Consolidado de Estabilización Final — Fases 023 y 024 (AFORO Web)

- **Fecha**: 2026-12-07
- **Rama**: `dev` (sin commits, push, merge ni despliegues)
- **Alcance**: Estabilización final de **AFORO Web** preservando los 200 eventos, las 195 portadas curadas, el perfil del comprador, las transiciones implementadas, el monolito modular y la arquitectura hexagonal de **AFORO API Core**.

---

## 1. Catálogo fotográfico y auditoría de procedencia/licencias (200/200)

- **Cobertura final**: **200/200** portadas con fotografías reales verificadas (`0` ilustraciones, `0` imágenes IA, `0` archivos faltantes, `0` créditos faltantes):
  - `58` — **Fotografía del concierto verificada** (`29,0 %`)
  - `40` — **Fotografía del artista verificada** (`20,0 %`)
  - `102` — **Fotografía referencial del espectáculo** (`51,0 %`, incluye los 5 eventos de *Chechito*)
- **Resolución temporal para los 5 eventos de Chechito**:
  - Se asignaron temporalmente 5 fotografías referenciales autorizadas de conciertos tropicales/cumbia (`GORE Callao` Dominio Público y `Wikimedia Commons` `CC BY-SA 4.0`), clasificadas explícitamente como `kind: "environment"` / `Fotografía referencial del espectáculo`, con leyenda visible *«Fotografía referencial de concierto de cumbia · No representa al artista (simulación académica DEMO)»*, sin atribuirlas a Chechito.
- **Auditoría de los 6 fotogramas extraídos de YouTube (`16` eventos: `Armonía 10` × 4, `Pelo D’Ambrosio` × 6, `Uchpa` × 6)**:
  - Todas las URLs (`k1aEi8WH6ZM`, `iUwKlQvlvKY`, `3bwrdQ9CGsE`, `55BG1bZcgUM`, `j1rgPk2hXbU`, `a6VMfxvRzKk`) fueron verificadas directamente en sus páginas de YouTube confirmando la etiqueta oficial `Creative Commons Attribution license (CC BY 3.0)`, con atribución completa al canal autor, enlace a la fuente original, enlace a `https://creativecommons.org/licenses/by/3.0/` y registro de modificaciones en [creditos.html](../../../frontend/public/img/national-024/creditos.html) y [matriz-fotografica.json](matriz-fotografica.json).
  - **Observación jurídica honesta**: la licencia `CC BY 3.0` en YouTube es declarada por quien sube el video; para un entorno comercial futuro se recomienda sustituirlos progresivamente por kits de prensa con cesión directa del artista o fotógrafo titular. Para el alcance académico DEMO con atribución completa, cumplen la verificación documental vigente.

---

## 2. Verificación visual, transiciones, móvil y `prefers-reduced-motion`

Verificado localmente sobre el build de producción (`vite preview --host 127.0.0.1 --port 4173`) mediante [stabilize-verify.mjs](../stabilize-verify.mjs), con capturas guardadas en `specs/024-web-visual-refinement/evidencias/estabilizacion/` e inspeccionadas visualmente:

- **Vistas comprobadas (`0` errores de consola y `0` `pageerror`)**:
  - Inicio desktop (`01-inicio-desktop.png`) y móvil (`09-inicio-mobile.png`)
  - Catálogo `/eventos` desktop (`02-catalogo-desktop.png`) y móvil (`10-catalogo-mobile.png`)
  - Buscador overlay con atajo `/` (`03-buscador.png`)
  - Escena Local `/escena-local` (`04-escena-local.png`)
  - Detalle de evento `/eventos/the-1975-aforo-sessions` (`05-detalle-evento.png`)
  - Perfil del comprador `/cuenta/perfil` (`06-perfil.png`)
  - Checkout `/checkout` (`07-checkout.png`)
  - Wallet `TicketsModal` (`08-wallet.png`)
- **Navegación y accesibilidad**:
  - Navegación hacia atrás (`popstate` desde detalle de evento hacia `/escena-local`): **verificada (`true`)**.
  - Dispositivos móviles (`390×844`): **`0 px` de desbordamiento horizontal** en Inicio y Catálogo.
  - `prefers-reduced-motion: reduce`: **verificado (`true`)**, respetando la desactivación de animaciones sin bloquear navegación.

---

## 3. Métricas de rendimiento medidas (build de producción local)

Evidencia cruda en [metrics.json](estabilizacion/metrics.json):

| Vista | DOMContentLoaded | FCP | LCP | CLS | Imágenes rotas | Overflow X | Peso img transferido |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Inicio (`/`, 1440×900)** | 148 ms | 524 ms | 524 ms | **0.0018** | 0 | 0 px | 7571 KB (carrusel + catálogo) |
| **Catálogo (`/eventos`, 1440×900)** | 48 ms | 168 ms | 168 ms | **0.0078** | 0 | 0 px | 83 KB |
| **Detalle de evento** | 56 ms | 172 ms | 172 ms | **0.0334** | 0 | 0 px | 139 KB |
| **Inicio móvil (`390×844`)** | 119 ms | 388 ms | 404 ms | **0.0009** | 0 | 0 px | 3839 KB |
| **Catálogo móvil (`390×844`)** | 18 ms | 104 ms | 104 ms | **0.0009** | 0 | 0 px | 522 KB |
| **Escena Local (`/escena-local`)** | 22 ms | 100 ms | 620 ms | **2.2267** *(ver observación)* | 0 | 0 px | 2137 KB |

- **Primera observación de tarjeta en `/eventos` (build de producción)**: **`248 ms`** (corrigiendo la regresión de `2174 ms` reportada anteriormente en desarrollo).
- **Observaciones honestas de optimización**:
  1. En `/escena-local`, el `CLS` medido (`2.2267`) proviene de la hidratación diferida (`Suspense` + carga de chunks GeoJSON del mapa). Se recomienda reservar altura mínima fija (`min-height`) al contenedor del mapa en una siguiente iteración menor sin alterar el diseño.
  2. El chunk principal `index-*.js` (`561.6 kB` sin comprimir, `137.86 kB` gzip) supera el umbral informativo de 500 kB de Vite; funcional y rápido en local, con margen de *code-splitting* adicional si se requiere.

---

## 4. Pruebas funcionales y de integración

- **AFORO Web (`npm run check`)**: `tsc --noEmit` (0 errores), **86/86 pruebas unitarias pasando** (`0` fallidas, `0` omitidas), `vite build` y `check:metadata` aprobados.
- **AFORO API Core (`npm --prefix backend run test`)**: **9/9 suites ejecutadas aprobadas** (`45` pruebas pasando, `17` omitidas de integración PG/Redis local por ausencia de contenedor activo en esta estación, `0` fallidas), confirmando integridad de compras, reservas, inventarios, OpenAPI, Mercado Pago Sandbox y autorización Studio/Access.

---

## 5. Preparación para despliegue en Vercel y dominio personalizado `aforo.tech` (sin desplegar)

Revisión completada sobre `scripts/vercel-config.mjs`, `frontend/public/_headers`, `frontend/src/lib/seo.ts`, `scripts/cloud/Set-AforoCloudSecret.ps1` y `specs/012-azure-vercel-cloud/ops.md`:

- **Listo**:
  - `scripts/vercel-config.mjs` configura correctamente el proxy `/api/v1/(.*)` hacia API Core, cabeceras de seguridad (`CSP`, `X-Frame-Options: DENY`, `Permissions-Policy: geolocation=(self)`), `X-Robots-Tag: noindex, nofollow` en rutas privadas (`/cuenta`, `/checkout`, `/compra`) y fallback SPA.
  - `frontend/src/lib/seo.ts` genera `canonical` y `og:url` dinámicamente a partir de `VITE_AFORO_SITE_ORIGIN` (listo para recibir `https://aforo.tech`).
  - `scripts/cloud/Set-AforoCloudSecret.ps1` ya admite `CLOUDFLARE_API_TOKEN` cifrado con DPAPI (`-SelfTest: PASSED`) para gestionar DNS de `aforo.tech` cuando se autorice.
- **Bloqueadores reales / prerrequisitos antes de activar `aforo.tech` en producción**:
  1. **CORS en API Core (Azure Container Apps)**: `AFORO_CORS_ORIGINS` actualmente autoriza `https://aforo-web-coral.vercel.app`, `aforo-studio.vercel.app` y `aforo-access.vercel.app`; deberá añadirse `https://aforo.tech` (y `https://www.aforo.tech` si aplica) antes de cortar tráfico.
  2. **Variable `VITE_AFORO_SITE_ORIGIN`**: configurar `https://aforo.tech` al generar el paquete con `Stage-AforoVercel.ps1` para que canonicals y OpenGraph apunten al dominio personalizado.
  3. **DNS en Cloudflare y verificación en Vercel**: requiere guardar el token real `CLOUDFLARE_API_TOKEN` en el almacén protegido DPAPI (por el titular), registrar el dominio `aforo.tech` en el proyecto `cardbell/aforo-web` en Vercel y crear los registros `A` / `CNAME` correspondientes tras autorización explícita.
  4. **Aprobación visual del Product Owner**: requerida antes de publicar esta revisión de fases 023–024.
