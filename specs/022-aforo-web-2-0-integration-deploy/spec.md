# Spec 022 — AFORO Web 2.0: Integración Productiva y Despliegue en Vercel

**Fecha:** 2026-12-07  
**Rama:** `dev`  
**Correlativo verificado:** `022` (sucesor inmediato de `021-final-project-closure`)  
**Origen visual aprobado:** AFORO Web 1.6.1 (`lab/`, especificado en `specs/018-aforo-experience-2-0/09..15`)  
**Destino productivo:** `frontend/` (AFORO Web) y proyecto Vercel existente `aforo-web` (`https://aforo-web-coral.vercel.app`, scope `cardbell`)  
**Cumplimiento constitucional:** Principios I–V de [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md).

---

## 1. Objetivo

Integrar fielmente la experiencia visual aprobada de **AFORO Web 1.6.1** (del laboratorio aislado `lab/`) dentro de la aplicación funcional **AFORO Web** (`frontend/`), conectada a los contratos reales de **API Core** (Azure Container Apps + Neon PostgreSQL + Upstash Redis), validarla de forma iterativa y publicarla en el proyecto existente `aforo-web` de Vercel (Preview primero, Producción tras pasar todas las compuertas), preservando la referencia de rollback del despliegue previo (`dpl_3oMfznmdmr4Y7Z9t7Cuc8nDD1CMi`).

---

## 2. Alcance y Requisitos Funcionales

### RF-022-01 · Migración visual fiel desde AFORO Web 1.6.1
- **Hero cinematográfico**: rotación automática cada 7 s de hasta 10 eventos reales del catálogo, barra de progreso segmentada, pausa/reanudar, navegación manual y por teclado, precarga selectiva del siguiente slide y parallax controlado con GSAP ScrollTrigger.
- **Navegación y sistema de diseño Carbon/Coral/Lime/Cream**: cabecera editorial (Cartelera, En tendencia, Ciudades, Escena Local, Buscar `/`, Wallet, Guardados, Carrito y menú de cuenta real sin accesos al laboratorio).
- **Carrusel 3D (`CircularCarousel`)**: exclusivamente presets `Cylinder`, `Orbit` y `Panorama` (sin `Wheel`, con migración silenciosa `'wheel' → 'cylinder'` en `localStorage`), identificado explícitamente como **Selección editorial** (sin inventar rankings de popularidad).
- **Directorio territorial panorámico unificado**: 6 destinos destacados + botón centrado **`Descubre más destinos del Perú`** / **`Mostrar menos destinos`** + 20 territorios restantes = 26 unidades territoriales sin duplicados por `unitId`, con las 26 panorámicas verificadas y estilos computados idénticos entre destacadas y secundarias.
- **Escena Local**: navegación territorial multinivel (Perú › Departamento › Provincia › Ciudad › Recinto › Evento), 26 geometrías verificadas INEI + 195 provincias diferidas, geolocalización voluntaria sin persistir coordenadas precisas, vista cartográfica con adaptador Google Maps Platform y fallback honesto claramente identificado.
- **Identidad visual individual por evento**: 6 presets declarativos (`underground`, `electro`, `raiz`, `indie`, `jazz`, `urbano`) aplicados a `EventDetail` y `DigitalTicket` sin alterar el bloque QR protegido (`#ffffff`/`#000000`).
- **Wallet 3D, Carrito Carbon, Cuenta, Favoritos y Estados vacíos** coherentes con el sistema de diseño 2.0 y totalmente responsive (`360–1920 px`).

### RF-022-02 · Integración funcional con el ecosistema real AFORO
- Consumir `/api/v1/catalog/published` en producción (`VITE_AFORO_CORE=1`, `VITE_AFORO_PUBLISHED_CATALOG=1`), **sin importar los 400 eventos sintéticos a producción**.
- Preservar íntegramente registro, inicio de sesión, sesiones `HttpOnly`, modo comprador académico (`VITE_AFORO_UNVERIFIED_BUYER_MODE=1`), recuperación de cuenta, perfil e historial de compras.
- Preservar selección de sectores, cotización/revalidación (`confirmSelection`), reservas con TTL (`/reservations/hold`), carrito, favoritos, pagos simulados (tarjeta y Yape), configuración existente de Mercado Pago Sandbox (`/payments/mercado-pago`), emisión de entradas (`/tickets/mine`) con QR Ed25519 verificable por **AFORO Access** y eventos publicados desde **AFORO Studio**.
- Habilitar ruta SPA `/escena-local` y `Permissions-Policy: geolocation=(self)` en la configuración de despliegue de AFORO Web.

### RF-022-03 · Despliegue seguro en Vercel con Preview, Producción y Rollback
- Generar artefacto prebuilt enlazado al origen real de API Core (`https://aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io`) sin modificar Azure, Neon, Redis, Studio ni Access.
- Publicar primero un **Preview Deployment** en el proyecto existente `aforo-web` y validarlo sin escribir datos destructivos en producción.
- Promover a **Producción** conservando `https://aforo-web-coral.vercel.app`, verificando HTTPS, rutas (`/`, `/eventos`, `/escena-local`, `/cuenta/ingresar`, `/legal/aviso-legal`), recursos multimedia, proxy `/api/v1/catalog/published` y CORS.
- Conservar explícitamente el despliegue anterior (`dpl_3oMfznmdmr4Y7Z9t7Cuc8nDD1CMi`) y el procedimiento exacto de rollback.

---

## 3. Requisitos No Funcionales y Compuertas de Aceptación

- **CA-01 (Compilación y pruebas existentes)**: `npm --prefix frontend run check` (`tsc --noEmit`, todas las pruebas unitarias existentes + nuevas de Web 2.0, `vite build`, `verify-readiness.mjs`) con `0` fallos.
- **CA-02 (Pruebas E2E Playwright)**:
  - `0 px` de desbordamiento horizontal en `360, 390, 768, 1024, 1440 y 1920 px`.
  - 10 ciclos completos del Hero + retorno a 0 + pausa/reanudar.
  - 3 modos del carrusel (`Cylinder`, `Orbit`, `Panorama`), ausencia de `Wheel` y migración `'wheel' → 'cylinder'`.
  - Directorio panorámico unificado: 36 propiedades computadas idénticas entre destacadas y secundarias, `0` duplicados, expansión/contracción y navegación.
  - Navegación territorial en Escena Local y búsqueda en Cartelera.
  - Compra simulada completa hasta Wallet 3D y decodificación fiel del QR (`#ffffff`/`#000000`, verificado con `jsQR`).
  - Accesibilidad básica, skip-link, navegación por teclado y `prefers-reduced-motion: reduce`.
  - `0` errores de consola, `0` `pageerror`, `0` recursos rotos.
- **CA-03 (Rendimiento y bundles)**: Medición real con Lighthouse (o auditoría automatizada equivalente en Chromium) + tamaño de bundles y verificación de carga diferida (`PeruInteractiveMap`, `CartographicCityMap`, `LocalScenePage`, `peru-provinces-geo`, `TicketsModal`, `CoreCheckout`).
- **CA-04 (Comparación visual)**: Capturas comparativas entre laboratorio (`lab/`) y aplicación integrada (`frontend/`), inspeccionadas visualmente.
- **CA-05 (Preservación arquitectónica y Git)**: Monolito modular y arquitectura hexagonal intactos; `backend/`, `studio/`, `access/` sin cambios funcionales; sin `git commit`, `push` ni `merge` sin autorización del Product Owner.
