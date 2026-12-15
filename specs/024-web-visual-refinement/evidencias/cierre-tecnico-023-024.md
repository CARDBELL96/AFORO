# Cierre Técnico — Fases 023 y 024 (AFORO Web)

- **Fecha**: 2026-12-07
- **Rama**: `dev` (sin commits, push, merge ni despliegues)
- **Arquitectura preservada**: Monolito modular y arquitectura hexagonal de AFORO API Core; 200 portadas fotográficas reales, perfil del comprador, transiciones y diseño actual conservados sin cambios de alcance.

---

## 1. Corrección de CLS en Escena Local (`/escena-local`)

- **Causa raíz**: `.route-loading` en `frontend/src/styles/motion.css` no reservaba altura de viewport durante la carga diferida (`Suspense`) de `LocalScenePage`, desplazando el `<Footer />` al resolverse el chunk.
- **Corrección aplicada**: se añadió `min-height: 100vh; align-items: flex-start; padding-top: 7rem; box-sizing: border-box;` a `.route-loading` sin alterar la dirección artística.
- **Resultado medido (build de producción local `vite preview`)**:
  - **Antes**: `CLS = 2.2267`
  - **Después**: **`CLS = 0.0004`** (cumple ampliamente `CLS ≤ 0.1`; `LCP = 504 ms`, `FCP = 84 ms`, `0` errores, `0 px` overflow).

---

## 2. Métricas de Lighthouse (build de producción local `http://127.0.0.1:4174/`)

Ejecutado con Chromium headless (`ms-playwright/chromium-1255`) sobre `vite preview` ([lighthouse-summary.json](estabilizacion/lighthouse-summary.json), [lighthouse-desktop.json](estabilizacion/lighthouse-desktop.json), [lighthouse-mobile.json](estabilizacion/lighthouse-mobile.json)):

| Perfil | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS | Speed Index |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Escritorio** | **86** | **100** | **100** | 66\* | 0.4 s | 2.2 s | 100 ms | **0.002** | 1.7 s |
| **Móvil** (4G simulado) | **63** | **100** | **100** | 66\* | 1.0 s | 14.5 s | 410 ms | **0.037** | 4.4 s |

*\*Nota SEO*: `66` es el valor esperado en build local DEMO porque `robots` se configura intencionalmente en `noindex, follow` cuando `VITE_AFORO_INDEXABLE !== '1'`.

---

## 3. Suites de pruebas y compilaciones ejecutadas

| Componente | Comando | Resultado |
| --- | --- | --- |
| **AFORO Web** | `npm run check` | **86/86 pasando** (`0` fallidas, `0` omitidas) + `tsc --noEmit` + `vite build` + `check:metadata` |
| **AFORO Studio** | `npm --prefix studio run test` + `build` | **38/38 pasando** (`0` fallidas) + `tsc -b && vite build` |
| **AFORO Access** | `npm run test:access` + `build:access` | **5/5 pasando** (`0` fallidas, incluye decodificación QR y rechazo de duplicados/QR inválidos) + `vite build` |
| **AFORO API Core** | `npm --prefix backend run test` | **9/9 suites ejecutadas aprobadas** (`45` pasando, **`17` omitidas** de integración PG/Redis local, `0` fallidas) |
| **Almacén DPAPI** | `scripts/cloud/Set-AforoCloudSecret.ps1 -SelfTest` | **`PASSED`** (`CLOUDFLARE_API_TOKEN`, `REDIS_URL`, `RESEND_API_KEY`, `AFORO_MAIL_FROM` verificados con DPAPI y modo `-Gui` preservado, sin exponer secretos) |

---

## 4. Bloqueadores reales pendientes

1. **Docker Desktop (motor Linux/WSL2) inactivo en esta estación**: al intentar conectar a `npipe:////./pipe/dockerDesktopLinuxEngine` tras lanzar `Docker Desktop.exe`, el daemon no estuvo disponible. Por honestidad técnica, **no se ejecutaron** las **17 pruebas de integración contra PostgreSQL/Redis locales** (de las 62 totales de API Core) ni el recorrido E2E conectado contra PostgreSQL local (compra → Wallet → emisión QR → validación → rechazo de segundo ingreso contra base local). Nunca se utilizó Neon de producción.
2. **Aprobación del Product Owner**: requerida antes de realizar commits, despliegue en Vercel y activación de `aforo.tech` (CORS en Azure + `VITE_AFORO_SITE_ORIGIN=https://aforo.tech` + carga de `CLOUDFLARE_API_TOKEN` real por el titular).
