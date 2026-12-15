# ADR-008: Arquitectura de Dominios Personalizados (`aforo.tech`) y Autenticación de Correo

- **Estado**: Aceptado y desplegado parcialmente en producción (`aforo.tech`, `www.aforo.tech`, `studio.aforo.tech`, `access.aforo.tech`, `notificaciones@aforo.tech` activos; `api.aforo.tech` bloqueado por plataforma Azure Container Apps Express)
- **Fecha**: 2026-12-07 (ejecutado y verificado en producción el 2026-12-08)
- **Contexto**: [Fase 012](../../../specs/012-azure-vercel-cloud/ops.md), [Fase 025](../../../specs/025-custom-domain-aforo-tech/plan.md), [ADR-001](ADR-001-seleccion-estilo-monolito-modular.md), [ADR-002](ADR-002-adopcion-arquitectura-hexagonal.md), [ADR-007](ADR-007-despliegue-academico-consumption.md).

## Contexto y Problema

El ecosistema AFORO opera sobre tres aplicaciones cliente en Vercel Hobby (`aforo-web`, `aforo-studio`, `aforo-access`), un núcleo monolítico modular en Azure Container Apps (`aforo-api-core`) y envío transaccional mediante Resend. Hasta la fecha utilizaba dominios genéricos `*.vercel.app`, FQDN técnico de Azure y el remitente de prueba `onboarding@resend.dev` (limitado al titular de la cuenta). Con la delegación DNS activa de `aforo.tech` en Cloudflare (`coco.ns.cloudflare.com`, `junade.ns.cloudflare.com`), se requiere una topología de dominios personalizados sin introducir microservicios, sin costos adicionales y preservando la seguridad de sesiones y la contingencia.

## Decisión

1. **Topología de subdominios sobre `aforo.tech`**:
   - `https://aforo.tech` → **AFORO Web** (`www.aforo.tech` redirige permanentemente vía HTTP 308 a `https://aforo.tech`).
   - `https://studio.aforo.tech` → **AFORO Studio**.
   - `https://access.aforo.tech` → **AFORO Access**.
   - `https://api.aforo.tech` → **AFORO API Core** (Azure Container Apps Consumption, preservando el monolito modular de 6 módulos y la arquitectura hexagonal).
   - `notificaciones@aforo.tech` → **Resend** autenticado mediante DKIM/SPF/DMARC.
2. **Delegación TLS nativa (Cloudflare DNS-only)**:
   - Los registros DNS en Cloudflare se gestionan en modo `proxied: false` para delegar la emisión y renovación gratuita de certificados TLS directamente a Vercel (Let's Encrypt) y Azure Container Apps (Managed Certificates), evitando bucles de proxy y respetando el principio de mínimo privilegio del token (`#dns_records:edit`).
3. **Preservación del proxy `/api/v1` del mismo origen**:
   - Cada cliente en Vercel continúa enrutando `/api/v1/*` hacia `https://api.aforo.tech/api/v1/*` desde su propio origen, manteniendo cookies `HttpOnly` / `Secure` / `SameSite=Lax` y protección CSRF/Origin sin exponer cookies de terceros.
4. **Contingencia dual**:
   - `AFORO_CORS_ORIGINS` autoriza simultáneamente los nuevos dominios `*.aforo.tech` y los dominios previos `*.vercel.app` durante la transición para garantizar reversión instantánea.

## Consecuencias

- **Positivas**: Identidad institucional unificada (`aforo.tech`), desbloqueo de envío de correos de verificación a cualquier destinatario vía `notificaciones@aforo.tech`, cero costos adicionales de infraestructura y cero alteraciones al núcleo de dominio ni a las fronteras hexagonales.
- **Compensaciones**: Requiere mantener sincronizada la lista blanca de orígenes en Azure (`AFORO_CORS_ORIGINS`), Google Maps referrers y webhook de Mercado Pago Sandbox.
