# Plan Consolidado de Ejecución — Dominios Personalizados `aforo.tech` (Fase 025)

- **Fecha**: 2026-12-07 (ejecutado y verificado el 2026-12-08)
- **Rama**: `dev`
- **Estado**: **Ejecutado y verificado en producción (`aforo.tech`, `www.aforo.tech`, `studio.aforo.tech`, `access.aforo.tech`, `notificaciones@aforo.tech` activos; `api.aforo.tech` documentado con bloqueador de plataforma Azure Express `ExpressCustomDomainsNotSupported`)**
- **Restricciones**: Sin exposición de secretos, sin contratación de servicios adicionales (100 % en planes Free/Hobby/Consumption existentes), preservación estricta del **monolito modular** ([ADR-001](../../docs/complementos/adrs/ADR-001-seleccion-estilo-monolito-modular.md)) y la **arquitectura hexagonal** ([ADR-002](../../docs/complementos/adrs/ADR-002-adopcion-arquitectura-hexagonal.md)), y conservación íntegra de las URLs `*.vercel.app` y FQDN Azure como contingencia.

---

## 1. Estado verificado en solo lectura (2026-12-07)

| Proveedor | Estado verificado (solo lectura) | Evidencia clave |
| --- | --- | --- |
| **Cloudflare** | Zona `aforo.tech` **`active`** (`plan: Free Website`), NS `coco.ns.cloudflare.com` / `junade.ns.cloudflare.com`. Token DPAPI `active` (vence `2027-01-07T04:59:59Z`) con permisos de mínimo privilegio: `#zone:read`, `#zone_settings:read`, `#dns_records:read`, `#dns_records:edit`. | `zoneId: 2f816ed626bd441dd9884b53f9422b90`. Respaldo DNS guardado en `%LOCALAPPDATA%\AforoBackups\dns-aforo-tech-20261207-222638\cloudflare-dns-backup.json` (`0` registros existentes). |
| **Azure Container Apps** | `aforo-api-core` en `rg-aforo` (`West US`, `Running` / `Succeeded`), sin dominios personalizados aún. | FQDN actual: `aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io`. `customDomainVerificationId`: `3A3A6AD67581499BACF1E5A3A3BE7BA817099DD169B7D6241D935F1C394844A9`. |
| **Vercel (`cardbell`, Hobby)** | CLI autenticada, `0` dominios personalizados actuales. Proyectos activos: `aforo-web`, `aforo-studio`, `aforo-access`. | Contingencia preservada: `aforo-web-coral.vercel.app`, `aforo-studio.vercel.app`, `aforo-access.vercel.app`. |
| **Resend** | `0` dominios verificados actuales (usa `onboarding@resend.dev`). | Al registrar `aforo.tech` bajo autorización, se obtendrán los registros DKIM/SPF exactos para habilitar `notificaciones@aforo.tech`. |

---

## 2. Matriz exacta de registros DNS a crear en Cloudflare (tras autorización)

> [!IMPORTANT]
> Todos los registros web y de API se configurarán en modo **DNS-only (`proxied: false`, nube gris)** en Cloudflare para que **Vercel** (Let's Encrypt) y **Azure Container Apps** (Managed Certificate gratuito) emitan y renueven sus certificados TLS sin interferencias ni bucles de redirección, y sin requerir `#zone_settings:edit`.

| Subdominio / Host | Tipo | Destino / Contenido exacto | Proxy CF | Propósito |
| --- | :---: | --- | :---: | --- |
| `@` (`aforo.tech`) | `A` | `76.76.21.21` *(o IP/target exacto devuelto por `vercel domains add`)* | `false` | **AFORO Web** (dominio principal) |
| `www` (`www.aforo.tech`) | `CNAME` | `cname.vercel-dns.com` | `false` | Redirección HTTP 308 permanente a `https://aforo.tech` gestionada por Vercel |
| `studio` (`studio.aforo.tech`) | `CNAME` | `cname.vercel-dns.com` | `false` | **AFORO Studio** |
| `access` (`access.aforo.tech`) | `CNAME` | `cname.vercel-dns.com` | `false` | **AFORO Access** |
| `api` (`api.aforo.tech`) | `CNAME` | `aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io` | `false` | **AFORO API Core** (Azure Container Apps) |
| `asuid.api` (`asuid.api.aforo.tech`) | `TXT` | `3A3A6AD67581499BACF1E5A3A3BE7BA817099DD169B7D6241D935F1C394844A9` | `false` | Validación de propiedad de dominio en Azure Container Apps |
| `resend._domainkey` | `TXT` | *(valor DKIM devuelto por `POST /domains` en Resend)* | `false` | Firma DKIM para `notificaciones@aforo.tech` |
| `send` | `MX` | *(servidor feedback SMTP devuelto por Resend, prio 10)* | `false` | Retorno SPF / Bounce de Resend |
| `send` | `TXT` | *(registro `v=spf1 include:amazonses.com ~all` devuelto por Resend)* | `false` | Autenticación SPF de Resend |
| `_dmarc` | `TXT` | `v=DMARC1; p=none;` | `false` | Política DMARC inicial de monitoreo para `aforo.tech` |

---

## 3. Configuración técnica integral (HTTPS, CORS, CSP, Sesiones, Integraciones y SEO)

1. **HTTPS / TLS**:
   - **Vercel** emite TLS automático para `aforo.tech`, `www.aforo.tech`, `studio.aforo.tech` y `access.aforo.tech` + redirección 308 de `www.aforo.tech` → `https://aforo.tech`.
   - **Azure Container Apps** emite un **Managed Certificate gratuito** para `api.aforo.tech` (`az containerapp hostname add` + `az containerapp hostname bind --validation-method CNAME`).
   - API Core mantiene HSTS (`Strict-Transport-Security`) y rechazo de HTTP sin `x-forwarded-proto: https`.
2. **CORS y compatibilidad dual (contingencia `*.vercel.app` preservada)**:
   - `AFORO_CORS_ORIGINS` en Azure Container Apps incluirá **los 6 orígenes** simultáneamente:
     `https://aforo.tech,https://studio.aforo.tech,https://access.aforo.tech,https://aforo-web-coral.vercel.app,https://aforo-studio.vercel.app,https://aforo-access.vercel.app`
   - `AFORO_STUDIO_ORIGIN` se actualizará a `https://studio.aforo.tech`.
3. **Cookies, Sesiones y Proxy `/api/v1`**:
   - Los tres frontends continúan consumiendo `/api/v1/*` mediante **proxy de mismo origen en Vercel** (`scripts/vercel-config.mjs`), apuntando su destino backend a `https://api.aforo.tech` (con contingencia inmediata al FQDN de Azure).
   - Al mantenerse el patrón **same-origin proxy**, las cookies de sesión `aforo_session` (`HttpOnly`, `Secure`, `SameSite=Lax`) y la validación CSRF/Origin siguen operando de forma aislada y segura en `aforo.tech`, `studio.aforo.tech` y `access.aforo.tech` sin abrir cookies third-party.
4. **CSP y Cabeceras de Seguridad**:
   - Se conservan intactas las cabeceras de `scripts/vercel-config.mjs` y `frontend/public/_headers`: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(self)` (Web) / `camera=(self)` (Access) y `X-Robots-Tag: noindex, nofollow` en `/cuenta`, `/checkout` y `/compra`.
5. **Resend (`notificaciones@aforo.tech`)**:
   - Tras verificar el dominio `aforo.tech` en Resend, actualizar el secreto DPAPI `AFORO_MAIL_FROM` a `AFORO <notificaciones@aforo.tech>` y propagar a `aforo-api-core`. Esto habilita la entrega real de códigos de verificación a cualquier correo electrónico.
6. **Google Maps**:
   - En Google Cloud Console (si se usa `VITE_GOOGLE_MAPS_KEY`), añadir como *HTTP referrers* permitidos: `https://aforo.tech/*`, `https://studio.aforo.tech/*` (conservando `https://aforo-web-coral.vercel.app/*` y `https://aforo-studio.vercel.app/*`). Sin clave configurada, AFORO mantiene su fallback cartográfico local seguro.
7. **Mercado Pago Sandbox**:
   - Actualizar `notification_url` / webhook en la aplicación de prueba a `https://api.aforo.tech/api/v1/payments/mercado-pago/webhook` y URLs de retorno a `https://aforo.tech/checkout` / `https://aforo.tech/compra/*`, conservando el flujo simulado DEMO.
8. **SEO y Metadatos**:
   - Al empaquetar AFORO Web con `Stage-AforoVercel.ps1`, pasar `VITE_AFORO_SITE_ORIGIN=https://aforo.tech` (manteniendo `VITE_AFORO_INDEXABLE=0` mientras siga en evaluación académica, o `1` si el PO autoriza indexación pública). `frontend/src/lib/seo.ts` generará automáticamente `canonical` y `og:url` bajo `https://aforo.tech`.

---

## 4. Secuencia ordenada de ejecución (una vez recibida la autorización)

1. **Resend**: crear dominio `aforo.tech` (`us-east-1`) vía API y extraer sus registros DKIM/SPF exactos.
2. **Cloudflare DNS**: crear los registros idempotentes de la tabla de la Sección 2 (`aforo.tech`, `www`, `studio`, `access`, `api`, `asuid.api`, DKIM, SPF, DMARC) en modo `proxied: false`.
3. **Azure Container Apps (`aforo-api-core`)**:
   - Vincular `api.aforo.tech` + emitir Managed Certificate gratuito (`CNAME` validation).
   - Actualizar `AFORO_CORS_ORIGINS` (6 orígenes), `AFORO_STUDIO_ORIGIN=https://studio.aforo.tech` y `AFORO_MAIL_FROM=AFORO <notificaciones@aforo.tech>`.
4. **Resend Verify**: disparar verificación de dominio `aforo.tech` y probar entrega controlada con `Test-AforoResend.ps1`.
5. **Vercel (`cardbell`)**:
   - Vincular `aforo.tech` y `www.aforo.tech` (con redirección 308 → `aforo.tech`) a `aforo-web`.
   - Vincular `studio.aforo.tech` a `aforo-studio` y `access.aforo.tech` a `aforo-access`.
   - Re-empaquetar y publicar los 3 clientes con `ApiOrigin=https://api.aforo.tech` y `VITE_AFORO_SITE_ORIGIN=https://aforo.tech` (conservando alias `*.vercel.app` previos como contingencia).
6. **Verificación integral post-corte**:
   - TLS/HTTPS `200` en `https://aforo.tech`, `https://studio.aforo.tech`, `https://access.aforo.tech`, `https://api.aforo.tech/health` y `308` en `https://www.aforo.tech`.
   - Proxy `/api/v1/catalog/published` (`200`), CORS `204` autorizado y rechazo de orígenes no autorizados, cookies de sesión, Wallet y envío real por `notificaciones@aforo.tech`.

## 5. Plan de reversión (contingencia cero pérdida)

- Las URLs `aforo-web-coral.vercel.app`, `aforo-studio.vercel.app`, `aforo-access.vercel.app` y `aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io` **permanecen operativas en todo momento**.
- Si ocurre cualquier incidencia en DNS o TLS, se restaura el respaldo DNS (`cloudflare-dns-backup.json`) y se revierte únicamente la revisión/alias afectado sin tocar la base de datos Neon ni el monolito modular.


---

## 6. Evidencia de ejecución en producción (2026-12-08)

- **Validación previa completa (sin omisiones)**:
  - AFORO Web (`npm run check`): **86/86** pruebas pasando + `tsc --noEmit` + Vite + `check:metadata`. CLS real de `/escena-local` verificado en `0.0001–0.0022` (`< 0.1`).
  - AFORO Studio: **38/38** pruebas pasando + `tsc -b` + Vite.
  - AFORO Access (`npm run check:access`): **5/5** pruebas pasando + `tsc` + Vite.
  - AFORO API Core (`AFORO_REQUIRE_INTEGRATION=1` con PostgreSQL 18 + Redis 7.4 locales): **10/10 suites, 62/62 pruebas aprobadas, 0 omitidas**, cobertura `80.61 %` statements / `85.50 %` lines.
  - Escaneo de secretos en `dist/` de los 3 clientes: **0 hallazgos**.
- **Neon PostgreSQL (`production`, `neondb`, PostgreSQL 18.7)**:
  - Respaldo lógico verificado: `%LOCALAPPDATA%\AforoBackups\neon-production-016-20261208-184008\production.dump` (`5 563 309 bytes`, SHA-256 `C15B04C904CDDF3193B35B2AC8551A14D08558C76AE7C0D2D8175D4B3AFE29BD`), restaurado con `pg_restore` en PostgreSQL 18 aislado sin red (`26` usuarios, `3` organizaciones, `20` eventos, `17` reservas, `15` boletos, `4` admisiones).
  - Migración aplicada: `016-buyer-profile.sql`.
  - Sincronización nacional idempotente (`backend/scripts/seed-national.ts` con empate por `originalSlug`): 1ra corrida `{"active":200,"inserted":180,"target":200}`, 2da corrida `{"active":200,"inserted":0,"target":200}`.
- **GHCR & Azure Container Apps (`westus`, `aforo-api-core`)**:
  - Imagen `ghcr.io/cardbell96/aforo-api-core:v1.0.7` (`linux/amd64`) publicada y promovida por digest: `sha256:1d3d368cf0789fd501d41f19d120b09487618c2cb56bfb6ff1370bd56bdc2f4b` (`Succeeded` / `Running`).
  - `AFORO_CORS_ORIGINS` dual (6 orígenes `*.aforo.tech` + `*.vercel.app`), `AFORO_WEB_ORIGIN=https://aforo.tech`, `AFORO_STUDIO_ORIGIN=https://studio.aforo.tech`, `AFORO_MAIL_FROM=AFORO <notificaciones@aforo.tech>`, `AFORO_ALLOW_UNVERIFIED_BUYERS=1`, `AFORO_MERCADO_PAGO_TEST=1`, Gemini en degradación controlada sin clave.
  - **Bloqueador de plataforma en `api.aforo.tech`**: `az containerapp hostname add` devolvió `(ExpressCustomDomainsNotSupported) Custom Domains is not supported for container app 'aforo-api-core' on express environments`. Los registros DNS `api` (CNAME) y `asuid.api` (TXT) quedaron creados en Cloudflare, pero sin crear infraestructura duplicada; los 3 clientes usan el proxy same-origin `/api/v1/*` hacia el FQDN TLS estable de Azure.
- **Cloudflare DNS (`zoneId: 2f816ed626bd441dd9884b53f9422b90`, `proxied: false`)**:
  - Respaldo previo: `%LOCALAPPDATA%\AforoBackups\dns-aforo-tech-20261208-173343\cloudflare-dns-backup.json` (`0` registros).
  - Registros exactos creados: `A aforo.tech -> 216.198.79.1`, `CNAME www -> d90562da997f4ccf.vercel-dns-017.com` (HTTP 308 → `https://aforo.tech/`), `CNAME studio -> b0042181329271f0.vercel-dns-017.com`, `CNAME access -> 631d1b888c37d268.vercel-dns-017.com`, `CNAME api -> aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io`, `TXT asuid.api`, `TXT resend._domainkey`, `MX send`, `TXT send`, `CNAME rsend`, `TXT _dmarc`.
- **Resend (`aforo.tech`, `id: 3998db85-337b-4830-b66c-53405cf58a5e`)**:
  - Estado **`verified`** (DKIM y SPF verificados). Envío de prueba aceptado desde `AFORO <notificaciones@aforo.tech>` (`id: 01a25812-a570-7d6f-a895-22e3500c850d`).
- **Vercel (`cardbell`, Hobby, `VITE_AFORO_SITE_ORIGIN=https://aforo.tech`, `VITE_AFORO_INDEXABLE=0`)**:
  - **AFORO Web**: `dpl_6iF5nWdE7aJH9Tix8DoJThS7TWXo` → `https://aforo.tech` (`index-DmNlEaze.js`, `READY`; contingencia `aforo-web-coral.vercel.app`).
  - **AFORO Studio**: `dpl_ALhXn87VAoDFE5JcLyZjNPxBKkEW` → `https://studio.aforo.tech` (`index-BIvfne1U.js`, `READY`; contingencia `aforo-studio.vercel.app`).
  - **AFORO Access**: `dpl_CFi2YebNEnvwjNqabN3agzYwaaPh` → `https://access.aforo.tech` (`index-D0KNUu1g.js`, `READY`; contingencia `aforo-access.vercel.app`).
- **Verificación integral en producción**:
  - Visual Playwright (`evidencias/production-domains-verify.json` + 7 capturas PNG): HTTP 200, `overflowX: 0` en escritorio y móvil, `0` imágenes rotas en Web (`191` imágenes cargadas en Home), `canonical: https://aforo.tech/`, `robots: noindex, follow`, `200` eventos visibles.
  - E2E autenticado (`evidencias/production-e2e-verify.json`, `production-commerce-access-e2e.json`, `production-qr-scan-e2e.json`): proxies `/api/v1/catalog/published` (`200` eventos en los 3), CORS `204` autorizado / `403` bloqueado, `POST /identity/profile` (`200` migración `016`), `quote` (`200`) → `hold` (`200`) → `payments/demo` (`200`, boleto `2ead73f3-e7de-4cdb-afbb-5d5e0cdbead9`) → Wallet → `access.aforo.tech/api/v1/gate/scan` 1er escaneo `admitted: true` y 2do escaneo `admitted: false` (`firstGate: "Puerta Principal"`), Mercado Pago Sandbox `enabled: true`, Studio organizador `200` y aislamiento Admin Plus `403`.
