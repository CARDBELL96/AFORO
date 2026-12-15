# SECURITY AUDIT — Validación del Stack Creativo y Pre-Implementación (Spec 018)

**Feature:** `specs/018-aforo-experience-2-0/` (AFORO Experience 2.0)  
**Fecha:** 2026-12-05  
**Auditor:** Antigravity — Perfil Carbon (`aforo-antigravity-carbon`)  
**Alcance:** Validación preventiva de Agent Skills, dependencias npm creativas, vectores de seguridad de *Escena Local*, *EventExperienceV1* y *AFORO Intelligence*, y revisión de carencias puntuales en gobernanza de agentes antes de iniciar el Laboratorio Creativo.  
**Veredicto Global:** **APROBADO CON CONDICIONES (Habilitado para iniciar Laboratorio Creativo aislado)**

---

## 1. Matriz de Recursos Evaluados (Skills y Dependencias)

### 1.1. Agent Skills Evaluadas

| Skill / Catálogo | Fuente Oficial | Licencia Verificada | Scripts / Binarios | Riesgos Principales | Estado / Veredicto |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Anthropic `frontend-design`** | `https://github.com/anthropics/skills` (`skills/frontend-design`) | **Apache-2.0** | **Ninguno** (solo `SKILL.md` + `LICENSE.txt`) | Riesgo bajo en contenido; riesgo de cadena de suministro si se instala ejecutando `npx skills` remoto sin auditar. | **APROBADA (Copia manual estática)** |
| **Vercel Agent Skills** (`vercel-react-best-practices`, `web-design-guidelines`) | `https://github.com/vercel-labs/agent-skills` | **MIT** | **Ninguno** en estas 2 skills (`SKILL.md` + `rules/*.md` / `references/*.md`) | Reglas de Next.js podrían inducir cambios incompatibles con Vite SPA si no se filtran; evitar `npx skills` directo. | **CONDICIONADA (Adaptación manual filtrada a React 19 + Vite)** |
| **UI UX Pro Max** | `https://github.com/nextlevelbuilder/ui-ux-pro-max-skill` | **MIT** | **Sí**: `scripts/search.py` (Python) + paquete npm `ui-ux-pro-max-cli` | Mantenedor individual comunitario, ejecución local de scripts/CLI y corpus extenso susceptible a *indirect prompt injection* o deriva de contenido. | **RECHAZADA como skill ejecutable / CLI** (solo lectura pasiva humana si se requiere) |
| **OpenAI Skills** (frontend / diseño) | `https://github.com/openai/skills` | **Mixta por carpeta** (Apache-2.0 en sistema; **Figma Developer Terms Beta** en `figma-*`) | Variable por skill | Términos propietarios Beta en skills de Figma (`figma-implement-design`, `figma-generate-library`) y requerimientos de tokens/MCP externos. | **CONDICIONADA POR SKILL** (Rechazadas `figma-*` sin aprobación legal; solo admitir carpetas con `LICENSE.txt` MIT/Apache-2.0 explícito y sin scripts no auditados) |

> **Nota sobre commits exactos:** Desde el entorno sandbox sin red directa a `git ls-remote`, los hashes SHA exactos del HEAD actual de esos repositorios se marcan como **[No verificado en vivo]**. Antes de copiar cualquier `SKILL.md`, Codex o el operador debe fijar y registrar el commit SHA exacto del archivo inspeccionado (ver Sección 5).

---

### 1.2. Dependencias de Ejecución Evaluadas (npm)

| Paquete npm | Fuente Oficial | Versión Estable Verificada | Licencia | Deps. Transitivas (Prod) | CVEs Activas Conocidas | Laboratorio Creativo (`lab/`) | Producción (`frontend/` / `studio/`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| **`gsap`** *(incl. ScrollTrigger)* | `https://gsap.com` / npm `gsap` | `3.13.0` (línea `3.13.x`–`3.15.x`; exigir `>= 3.13.0`) | **Standard "No Charge" GSAP License** | **0** | **0** *(CVE-2020-28478 solo afectó `< 3.6.0`)* | **APROBADA** | **APROBADA** *(sin exponer constructores visuales competidores)* |
| **`motion`** | `https://motion.dev` / npm `motion` | `15.0.1` | **MIT** | Mínimas (`motion-dom`, `motion-utils`, `tslib`) | **0** | **APROBADA** | **APROBADA** *(con `LazyMotion` y `reducedMotion="user"`)* |
| **`lenis`** | `https://github.com/darkroomengineering/lenis` | `1.3.29` / `1.3.30` | **MIT** | **0 / mínimas** | **0** | **APROBADA** | **CONDICIONADA** *(sujeta a superar validación de accesibilidad teclado/modales en `lab/`)* |
| **`@googlemaps/markerclusterer`** | `https://github.com/googlemaps/js-markerclusterer` | `2.6.2` | **Apache-2.0** | Ligeras (`supercluster`, `kdbush`) | **0** | **APROBADA** | **APROBADA** *(exclusivo ruta diferida `/escena-local`)* |
| **`three`** | `https://github.com/mrdoob/three.js` | `0.187.0` | **MIT** | **0** | **0** | **APROBADA (Solo Experimental)** | **RECHAZADA en bundle base** *(prohibido en `frontend/`, `studio/` y `access/`)* |

> **Regla absoluta para `access/` (AFORO Access):** **RECHAZADAS TODAS** las dependencias anteriores en `access/`, que debe mantenerse en TypeScript vanilla sin librerías creativas.

---

## 2. Hallazgos de Seguridad y Severidad (`SEC-018-*`)

| ID | Severidad | Componente / Ámbito | Descripción del Hallazgo / Riesgo | Mitigación Obligatoria para Implementación |
| :--- | :---: | :--- | :--- | :--- |
| **SEC-018-01** | **Alta** | `EventExperienceV1` + `DigitalTicket.tsx` (URLs multimedia y XSS/SSRF en cliente) | El validador actual (`studio/src/aiContracts.ts` y `backend/.../intelligence-contracts.ts`) filtra `[<>\u0000]`, pero si `EventExperienceV1` añade `coverUrl`, `bannerUrl`, `teaserVideoUrl` o `gallery[]`, sin validación estricta de URL podrían colarse esquemas `javascript:`, `data:image/svg+xml` maliciosos, credenciales en URL, tracking externo o respuestas no-imagen cuando `DigitalTicket.tsx` ejecuta `fetch(src)` + `readAsDataURL(blob)` para incrustar en el SVG descargable. | 1. Preferir IDs internos (`/api/v1/catalog/media?id=<uuid>`). Si se admiten URLs externas, validar con `new URL()` exigiendo `protocol === "https:"`, sin `username`/`password`, sin IPs privadas/localhost y bajo lista blanca de dominios.<br>2. En `DigitalTicket.tsx`, verificar `["image/jpeg","image/png","image/webp"].includes(blob.type)` antes de incrustar en `ticketSvg`.<br>3. Nunca interpolar valores de evento sin escapar dentro de `url(...)` en CSS ni en SVG (`escapeXml` obligatorio). |
| **SEC-018-02** | **Alta** | `EventExperienceV1` (Validación servidor + Aislamiento de Checkout, Pagos y QR) | Si `experienceConfig` solo se validara en `studio/` (frontend) o si las variables CSS dinámicas (`--exp-*`) se inyectaran en `:root` global, un payload manipulado vía API podría alterar la visibilidad/contraste del checkout, suplantar avisos de pago o degradar el contraste blanco/negro y *quiet zone* del QR Ed25519. | 1. Validar `EventExperienceV1` **en backend** (`Catalog` capa de Aplicación) con `additionalProperties: false` y enums cerrados antes de guardar.<br>2. Acotar variables `--exp-*` solo al contenedor del evento (`[data-event-experience]`), **nunca** a `/checkout`, `CartDrawer` ni modales de pago.<br>3. Mantener inmutable el bloque `<TicketQr>` (`fill="#fff"`, `fill="#000"` y margen de `+8` módulos en `qr.ts`). |
| **SEC-018-03** | **Media** | `Escena Local` + `Google Maps` (`Referrer-Policy`, `Permissions-Policy`, Cuotas) | En `backend/src/http.ts` se usa `Referrer-Policy: no-referrer` y `Permissions-Policy: geolocation=()`. Si el hosting de `AFORO Web` aplicara `no-referrer`, fallará la restricción por HTTP Referrer de `VITE_GOOGLE_MAPS_KEY`; y sin restricción de API/cuota en GCP, un tercero puede extraer la key pública y agotar saldo/cuota. | 1. Configurar en el hosting de `AFORO Web`: `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy: geolocation=(self)`.<br>2. En Google Cloud Console: restringir `VITE_GOOGLE_MAPS_KEY` por HTTP Referrer exactos + restringir solo a *Maps JavaScript API* (y *Places API* solo si aplica) + alerta/tope duro de facturación.<br>3. Cargar Maps solo bajo demanda en `/escena-local` y aplicar *debounce* $\ge 300\text{ ms}$ en filtros. |
| **SEC-018-04** | **Media** | `Escena Local` (Privacidad de Geolocalización) | Solicitar `navigator.geolocation` automáticamente o enviar coordenadas exactas del usuario en logs/telemetría o almacenamiento persistente expondría datos sensibles de ubicación. | 1. Invocar `navigator.geolocation.getCurrentPosition` **solo** tras clic explícito en *"Usar mi ubicación"*.<br>2. No usar `watchPosition` continuo; no persistir lat/lng del comprador en `localStorage`, cookies ni logs del backend (`http_request`).<br>3. Si se consulta al backend por cercanía, redondear coordenadas a 2–3 decimales ($\approx 100\text{ m} - 1\text{ km}$) o filtrar en cliente cuando el catálogo publicado sea pequeño. |
| **SEC-018-05** | **Media** | `AFORO Intelligence` (Prompt Injection indirecta y agotamiento de cuota Gemini) | En `backend/src/modules/catalog/infrastructure/intelligence.ts` ya existe un buen blindaje (`redirect: "error"`, `x-goog-api-key` en header, `responseJsonSchema` y validación post-LLM). Al ampliar el contrato a `EventExperienceV1`, el aumento de campos podría elevar latencia/tokens o permitir textos persuasivos engañosos en `badgeLabel` (ej. `"ENTRADA GRATUITA OFICIAL"`). | 1. Mantener el patrón actual de `intelligence.ts` (datos serializados como contexto no confiable + `valid(schema, data)` post-LLM).<br>2. Restringir `badgeLabel` a longitud corta ($\le 24$ caracteres) o enum cerrado de etiquetas editoriales permitidas.<br>3. Exigir sesión autenticada de organizador + *rate limiting* por organización/usuario en endpoints `/api/v1/studio/ai/*`. |
| **SEC-018-06** | **Media** | Agent Skills externas (`npx skills` y scripts Python/CLI) | Instalar skills mediante `npx skills add ...` o incorporar `ui-ux-pro-max-skill` ejecuta código de terceros no fijado en el entorno de desarrollo (con potencial acceso al workspace o variables locales). | Prohibir `npx skills add` y prohibir `ui-ux-pro-max-cli` / `scripts/search.py`. Adoptar skills únicamente como archivos Markdown puros (`SKILL.md`), inspeccionados línea por línea y copiados manualmente fijando commit SHA. |
| **SEC-018-07** | **Baja** | Licencia de `gsap` vs alcance de Studio | La *Standard "No Charge" GSAP License* prohíbe usar GSAP para crear una herramienta visual de creación de animaciones que compita con Webflow/GSAP. | Mantener `EventExperienceV1.motion.intensity` limitado a presets declarativos de alto nivel (`none | subtle | expressive`); no construir editores de timelines/keyframes GSAP en AFORO Studio. |

---

## 3. Verificación de Gobernanza de Agentes (Solo Carencias Detectadas)

Se inspeccionaron `AGENTS.md`, `.agents/MULTIAGENT_MODEL.md`, `.agents/skills/aforo-codex-engineering/SKILL.md` y `CLAUDE.md`. La estructura multiagente ya existe y es coherente; **únicamente se registran las siguientes 3 carencias puntuales** para tener presentes al operar:

1. **Higiene de instalación npm en `aforo-codex-engineering/SKILL.md`**: el perfil indica no instalar sin evaluación previa, pero aún no explicita el uso obligatorio de versiones exactas (`--save-exact`), `--ignore-scripts` (para paquetes frontend puros) y verificación de lockfile/`npm audit` en el Laboratorio.
2. **Regla de confinamiento de dependencias de `lab/`**: no está aún escrito en el perfil de Codex que las dependencias experimentales (especialmente `three` y `lenis`) deben instalarse **únicamente** dentro del `package.json` propio de `lab/`, sin tocar el `package.json` raíz ni `frontend/`, `studio/` o `access/`.
3. **Referencia cruzada en `CLAUDE.md`**: `CLAUDE.md` referencia `AGENTS.md` y `constitution.md`, pero aún no enlaza directamente `.agents/MULTIAGENT_MODEL.md` (impacto bajo porque `AGENTS.md` §9 ya lo enlaza).

*(Siguiendo las reglas de esta tarea, no se sobrescribieron las instrucciones existentes).*

---

## 4. Procedimiento Seguro de Instalación para Codex (Solo en `lab/`)

Cuando el Product Owner autorice a Codex iniciar la **Fase 01 (Laboratorio Creativo)**:

1. **Aislamiento de directorio**: crear `lab/` con su propio `package.json` privado (`"private": true`), independiente del `package.json` raíz y de los 3 clientes productivos.
2. **Instalación determinista y sin scripts post-install**:
   ```powershell
   # Ejecutar exclusivamente dentro de lab/
   npm install --save-exact --ignore-scripts gsap@3.13.0 motion@15.0.1 lenis@1.3.29
   ```
   *(Nota: Si una versión exacta puntual hubiera sido reemplazada en el registro npm al momento de instalar, usar la última versión de parche dentro de `3.13.x+`, `15.0.x` y `1.3.x` verificando inmediatamente con `npm audit --omit=dev`).*
   - Instalar `three@0.187.0` **solo si** se construye un experimento específico WebGL en `lab/`, también con `--save-exact --ignore-scripts`.
3. **Verificación post-instalación obligatoria por Codex**:
   - Ejecutar `npm audit` dentro de `lab/` y confirmar **0 vulnerabilidades altas/críticas**.
   - Confirmar con `git status -sb` que `package.json` raíz, `frontend/package.json`, `studio/package.json` y `backend/package.json` **no fueron modificados**.
4. **Adopción segura de referencia `frontend-design` / `vercel-react-best-practices` (si se autoriza)**:
   - Descargar únicamente el texto plano `.md` desde GitHub fijando commit SHA, verificar ausencia de instrucciones de ejecución de comandos/red/archivos fuera del workspace, y registrar el URL + commit SHA en la cabecera del archivo adaptado. **Nunca usar `npx skills add`**.

---

## 5. Criterios de Seguridad Obligatorios para el Laboratorio Creativo (`lab/`)

1. **Cero secretos**: `lab/` no debe leer `.env`, ni conectarse a base de datos productiva, ni usar claves reales de Mercado Pago/Culqi/Gemini; para pruebas de mapa usar mock o clave restringida a `http://localhost:*`.
2. **Cero ejecución dinámica**: prohibido `eval()`, `new Function()`, `dangerouslySetInnerHTML` con entradas dinámicas o inyección de `<style>` sin sanitizar en los prototipos de `EventExperienceV1`.
3. **Accesibilidad y seguridad vestibular**: todo prototipo en `lab/` debe probarse con `prefers-reduced-motion: reduce` activo y demostrar desactivación limpia de *pinning*, *scrubbing* y smooth scroll.
4. **Protección de QR**: cualquier prototipo de `DigitalTicket` personalizado debe mantener el recuadro del QR en `#FFFFFF` / `#000000` puro con margen de 4 módulos por lado (`+8` total) y verificación de lectura con `jsqr` / `BarcodeDetector`.

---

## 6. Limitaciones de esta Auditoría (Honestidad Técnica)

- **Sin ejecución de `npm audit` en vivo sobre los paquetes nuevos**: al estar prohibido instalar dependencias durante esta tarea y ejecutarse los comandos locales en sandbox sin red, la verificación de versiones y ausencia de CVEs se realizó contra fuentes públicas indexadas (npmjs / Snyk / NVD) a la fecha, no contra resolución en vivo del árbol `package-lock.json` local. Por ello, se exige que Codex ejecute `npm audit` inmediatamente tras crear `lab/package-lock.json`.
- **Hashes SHA de commits de repositorios de skills**: marcados como `[No verificado en vivo]` hasta el momento de descarga puntual autorizada.
- **Configuración externa de Google Cloud Console / Vercel / Azure**: las restricciones reales de HTTP Referrer y topes de facturación viven fuera del repositorio y deben ser verificadas directamente en consola por el Product Owner antes de desplegar *Escena Local*.
