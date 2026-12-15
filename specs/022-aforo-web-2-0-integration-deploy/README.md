# Spec 022 — AFORO Web 2.0: Informe de Integración y Despliegue en Vercel

**Fecha:** 2026-12-07  
**Rama:** `dev` (sin `git commit`, `push` ni `merge` automáticos)  
**Estado:** Integrado en `frontend/`, verificado localmente y publicado en producción en Vercel (`cardbell/aforo-web`).

---

## 1. URLs e Identificadores de Despliegue

| Entorno | URL | Deployment ID | Estado |
| :--- | :--- | :--- | :--- |
| **Laboratorio referencia (1.6.1)** | `http://127.0.0.1:4180/web-1-1.html` | Local (`lab/`) | Activo |
| **Aplicación integrada local** | `http://127.0.0.1:4173/` | Local (`frontend/`) | Activo |
| **Vercel Preview (`aforo-web`)** | `https://aforo-gh7jd5k7y-cardbell.vercel.app` | `dpl_A9ZHFY14LKm61mkvKkt6bD1VSDhh` | `READY` (verificado vía `vercel curl`) |
| **Vercel Producción (`aforo-web`)** | `https://aforo-web-coral.vercel.app` (`https://aforo-bbxnxxg57-cardbell.vercel.app`) | **`dpl_CdpRUpG2X899heSr7eXcx4TDq8gE`** | **`READY` · Aliased** |
| **Rollback estable previo** | `https://aforo-9m89pji6y-cardbell.vercel.app` | **`dpl_3oMfznmdmr4Y7Z9t7Cuc8nDD1CMi`** | Conservado para reversión inmediata |

---

## 2. Decisiones Arquitectónicas

- **Monolito Modular (ADR-001) y Hexagonal (ADR-002)**: preservados sin alteraciones. No se creó ningún microservicio ni proyecto Vercel adicional; AFORO Web 2.0 consume `/api/v1` mediante proxy same-origin hacia Azure Container Apps (`https://aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io`).
- **Aislamiento de los 400 eventos sintéticos**: los 400 eventos demostrativos permanecen exclusivamente en `lab/`; producción sirve únicamente los **20 eventos reales publicados en Neon PostgreSQL** (más cualquier evento futuro publicado desde AFORO Studio).
- **Configuración de despliegue (`scripts/vercel-config.mjs` y `frontend/public/_headers`)**:
  - Se incorporó la ruta SPA `/escena-local` y su prerenderizado estático `escena-local/index.html` en `frontend/vite.config.ts`.
  - Se actualizó `Permissions-Policy` de AFORO Web a `camera=(), microphone=(), geolocation=(self)` para permitir la geolocalización voluntaria en Escena Local.
- **Inmutabilidad CSS (Spec 001 / `regression.test.ts`)**: `base.css`, `editorial.css`, `explore.css` y `home.css` permanecieron 100 % intactos; toda la evolución 2.0 se cargó en `frontend/src/styles/web20.css` con `0` usos de `zoom:`.

---

## 3. Resultados Reales de Pruebas y Auditoría

| Compuerta | Comando / Herramienta | Resultado Medido |
| :--- | :--- | :--- |
| **Unitarias + TS + Build + Metadatos Web** | `npm --prefix frontend run check` | **86 / 86 aprobadas**, `0` fallidas, `tsc --noEmit` 0 errores, Vite build limpio, `verify-readiness.mjs` OK |
| **Regresión Studio y Access** | `npm --prefix studio run test` + `npm run test:access` | Studio **38 / 38**, Access **5 / 5** (`0` fallidas) |
| **Playwright E2E Web 2.0 (Local)** | `node frontend/tests/web20-e2e.mjs` | **`WEB20_E2E_OK`**, **`0` errores** (tras corregir `pattern` Unicode `/v` en `Checkout.tsx`): 10 ciclos Hero, 3 presets (`Cylinder`, `Orbit`, `Panorama`) sin `Wheel`, migración `'wheel' → 'cylinder'`, 26 unidades sin duplicados, 36 propiedades computadas idénticas en `360–1920 px`, `0 px` overflow en 6 anchos, Escena Local + geolocalización concedida/denegada, compra completa hasta Wallet 3D + QR decodificado con `jsQR`, skip-link, teclado y `prefers-reduced-motion` |
| **Lighthouse (Desktop, local)** | `npx lighthouse http://127.0.0.1:4173 --preset=desktop` | **Performance: 87**, **Accessibility: 100**, **Best Practices: 100**, **SEO: 66** (`noindex` académico intencional); `FCP 0.3 s`, `LCP 2.1 s`, `TBT 110 ms`, `CLS 0.002` |
| **Bundles y Carga Diferida** | `vite build` (producción) | Inicial `index-*.js` = `423.89 kB` (`123.06 kB` gzip), `index-*.css` = `209.20 kB` (`36.92 kB` gzip). Diferidos: `CircularCarousel` (`16.24 kB`), `PeruInteractiveMap` (`14.21 kB`), `CartographicCityMap` (`15.27 kB`), `LocalScenePage` (`24.22 kB`), `TicketsModal` (`36.51 kB`), `CoreCheckout` (`16.65 kB`), `gsap` (`70.36 kB`), `ScrollTrigger` (`43.58 kB`), `peru-regions-geo` (`151.59 kB`), `peru-provinces-geo` (`140.33 kB`) |
| **Preview Vercel (`dpl_A9ZHFY...`)** | `vercel curl` autenticado | `/`, `/escena-local`, `/media/regions/reg-amazonas.jpg` = `200`; `/api/v1/catalog/published` = `200` (`20` eventos); `/api/v1/payments/mercado-pago` = `200` (`enabled: true`); `/api/v1/identity/profile` = `401` |
| **Producción Vercel (`dpl_CdpRUp...`)** | `node frontend/tests/web20-remote-verify.mjs` | **`REMOTE_VERIFY_OK_PRODUCTION`**: `200` en `/`, `/eventos`, `/escena-local`, `/cuenta/ingresar`, `/legal/aviso-legal`, multimedia `/media/...`; `/api/v1/catalog/published` = `20` eventos; Mercado Pago `enabled: true`; CORS `204` (`https://aforo-web-coral.vercel.app`); `0` errores en Playwright desktop (`1440 px`) y móvil (`390 px`, `0 px` overflow) |

---

## 4. Procedimiento de Rollback

Para restaurar de inmediato la versión estable anterior (`dpl_3oMfznmdmr4Y7Z9t7Cuc8nDD1CMi`) sin afectar API Core, Neon, Redis, Studio ni Access:

```powershell
vercel promote dpl_3oMfznmdmr4Y7Z9t7Cuc8nDD1CMi --scope cardbell
# o bien mediante alias directo:
vercel alias set https://aforo-9m89pji6y-cardbell.vercel.app aforo-web-coral.vercel.app --scope cardbell
```

Luego verificar `curl -I https://aforo-web-coral.vercel.app` y `https://aforo-web-coral.vercel.app/api/v1/catalog/published`.

---

## 5. Limitaciones y Pendientes

1. **Google Maps Platform en vivo**: `VITE_GOOGLE_MAPS_KEY` y `VITE_GOOGLE_MAPS_MAP_ID` no están configuradas todavía; Escena Local opera con fallback cartográfico claramente identificado (`googleMapsRealValidated: false`).
2. **E2E con escritura en producción**: no se crearon compras ni eventos destructivos contra Neon producción durante esta verificación; el flujo completo con escritura + QR Ed25519 en Access permanece verificado localmente y en los recorridos controlados de `015`/`021`.
3. **Commit y push en Git**: todos los cambios permanecen sin confirmar en la rama `dev` a espera de autorización explícita del Product Owner.
