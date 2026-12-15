# 05 — Laboratorio Creativo, Roadmap, Matriz de Riesgos y Estrategia de Calidad

**Alineación operativa:** [`.agents/MULTIAGENT_MODEL.md`](../../.agents/MULTIAGENT_MODEL.md) (Codex + Antigravity Neon + Antigravity Carbon).

---

## 1. Estrategia del Laboratorio Creativo Independiente

Para experimentar con animaciones cinematográficas, GSAP ScrollTrigger, Lenis, View Transitions, prototipos inspirados en Codrops o pruebas de Three.js **sin contaminar ni desestabilizar** `frontend/`, `studio/` ni `access/`:

- **Ubicación recomendada**: carpeta aislada en el repositorio (ej. `lab/` o `frontend-lab/` fuera del bundle de producción de AFORO Web, sin scripts que afecten `npm run check` ni despliegues).
- **Propósito**:
  1. Validar fluidez real (60 fps en desktop y rendimiento aceptable en móvil) antes de promover un efecto a `frontend/`.
  2. Probar la integración GSAP + Lenis + React 19 + `prefers-reduced-motion` sin riesgo de regresión en el checkout o catálogo.
  3. Prototipar las 4 plantillas de `Event Experience` y las interacciones de mapa de `Escena Local`.
- **Regla de promoción a producción**: ningún experimento del laboratorio pasa a `frontend/` sin cumplir: (a) presupuesto de bundle, (b) `prefers-reduced-motion` verificado, (c) contraste WCAG AA y (d) aprobación del Product Owner / Dirección Técnica.

---

## 2. Roadmap de Implementación (Alineado a Spec Kit y Multiagente)

| Fase | Alcance Principal | Agentes y Flujo | Criterio de Salida (Exit Gate) |
| :--- | :--- | :--- | :--- |
| **Fase 00 (Actual)** | Investigación, auditoría, dirección artística, arquitectura 2.0 y documentación en `specs/018-aforo-experience-2-0/`. | **Neon** ➔ Aprobación **PO / Dirección Técnica** | Documentación completa y aprobada; sin cambios de código. |
| **Fase 01 — Especificación y Laboratorio** | Crear `spec.md`, `plan.md`, `tasks.md` (`/speckit-specify`, `/speckit-plan`, `/speckit-tasks`); aprobar dependencias base (`gsap`, `motion`, opcional `lenis`); montar Laboratorio Creativo con 3 prototipos clave. | **Neon** (spec) ➔ **Carbon** (revisión licencias/seguridad) ➔ **Codex** (lab) | Prototipos validados en rendimiento y accesibilidad; dependencias aprobadas. |
| **Fase 02 — Sistema de Diseño 2.0 y AFORO Web Core** | Tokens 3 capas, corrección de fuente display, simplificación de Header (`Chrome.tsx`), View Transitions en `router.tsx` y nueva Landing cinematográfica (`Home.tsx`). | **Codex** (implementación + pruebas) ➔ **Neon** (trazabilidad) | `npm run check` verde, proporción nativa 100 %, sin regresiones E2E. |
| **Fase 03 — Escena Local (`/escena-local`)** | Extensión de consulta geográfica en `Catalog`, mapa Google Maps interactivo con `AdvancedMarkerElement` + clustering, filtros por ciudad/fecha/categoría/distancia y geolocalización voluntaria. | **Codex** (backend + web) ➔ **Carbon** (revisión privacidad, API key restrictions, CSP) | Mapa operativo con fallback manual verificado y auditoría Carbon aprobada. |
| **Fase 04 — Motor `Event Experience` + Studio + Intelligence** | Esquema `EventExperienceV1` en `Catalog`, renderizado declarativo en `EventDetail.tsx` y `DigitalTicket.tsx`, editor con vista previa en Studio y propuesta IA con Gemini. | **Codex** (backend + web + studio) ➔ **Carbon** (auditoría XSS, validación JSON, sanitización URLs) | Cero código arbitrario, contraste AA garantizado, QR Ed25519 intacto, cierre Carbon verificado. |
| **Fase 05 — Cierre, Pulido y Convergencia** | Verificación integral en AFORO Web, Studio y Access (confirmando que Access permanece ultraligero), auditoría final de rendimiento/accesibilidad y `/speckit-converge`. | **Codex** ➔ **Carbon** (verificación final) ➔ **Neon** (cierre documental) ➔ **PO** | Evidencias reales completas y aprobación del Product Owner. |

---

## 3. Matriz de Riesgos, Dependencias y Costos

| ID | Riesgo / Dependencia | Probabilidad | Impacto | Costo Potencial | Mitigación Concreta |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **R-01** | **Degradación de LCP/INP** por exceso de animaciones, videos pesados o Three.js. | Alta | Alto | \$0 | Presupuesto de rendimiento estricto, `React.lazy` por ruta, `LazyMotion`, videos en formato comprimido/poster primero, Three.js fuera de la ruta crítica. |
| **R-02** | **Costos o abuso de cuota en Google Maps Platform** (Escena Local). | Media | Alto | Variable según tráfico (Google Maps Platform ofrece créditos mensuales gratuitos; **[No verificado]** tarifas exactas vigentes para el proyecto al momento de despliegue). | Restringir `VITE_GOOGLE_MAPS_KEY` por HTTP Referrer en Google Cloud Console, fijar alertas de presupuesto, cargar Maps solo al entrar a `/escena-local` y mantener fallback manual completo. |
| **R-03** | **Costos / cuota de Gemini API** en AFORO Intelligence. | Media | Medio | Variable según plan de Google AI / Vertex (**[No verificado]** plan activo del equipo). | Mantener modo `test` para pruebas, *rate limiting* local/servidor ya existente y validación de tamaño de brief. |
| **R-04** | **Inyección XSS o rotura visual** desde `EventExperienceV1` (IA o usuario). | Media | Crítico | \$0 | Esquema JSON estricto (`additionalProperties: false`), enums cerrados, validación de URLs (`https://` únicamente, cero `javascript:`/`data:text/html`), auditoría obligatoria de Carbon. |
| **R-05** | **Conflicto de licencias** (ej. Commons Clause en React Bits o GSAP). | Baja | Medio | \$0 | No incluir React Bits como dependencia ni crear herramientas competidoras de GSAP; priorizar estándares web (W3C) y librerías MIT/Apache-2.0. |
| **R-06** | **Pérdida de legibilidad del código QR** en entradas personalizadas. | Media | Crítico | \$0 | El contenedor del QR en `DigitalTicket.tsx` es inmutable (negro puro sobre blanco puro + quiet zone) independientemente del tema del evento. |
| **R-07** | **Fricción con CSS nativo** al adoptar librerías acopladas a Tailwind. | Alta | Medio | \$0 | Descartar Aceternity UI y Magic UI como dependencias; adoptar librerías agnósticas a CSS (`gsap`, `motion`, `lenis`). |
| **R-08** | **Contaminación de AFORO Access** con librerías o animaciones. | Baja | Crítico | \$0 | Regla constitucional de alcance: `access/` permanece aislado en TypeScript vanilla sin dependencias creativas. |

---

## 4. Estrategia de Rendimiento, Seguridad y Accesibilidad

### 4.1. Rendimiento (Metas Propuestas — No Medidas Aún)
*Distinción obligatoria (Constitution Principio IV): los valores siguientes son **metas de calidad propuestas** para Experience 2.0, no resultados medidos.*
- **LCP objetivo (AFORO Web)**: $\le 2.5\text{ s}$ en 4G simulado.
- **INP objetivo**: $\le 200\text{ ms}$.
- **CLS objetivo**: $\le 0.1$ (dimensiones explícitas en imágenes, fuentes locales con `font-display: swap`).
- **Aislamiento de carga**: Google Maps y los módulos de animación pesada solo se cargan en las rutas que los necesitan (`React.lazy` + `import()`).

### 4.2. Seguridad (Gobernada con Antigravity Carbon)
- **Motor `Event Experience`**: validación en cliente **y** en servidor (nunca confiar solo en el frontend); bloqueo de HTML/CSS/JS arbitrario; sanitización estricta de URLs de medios.
- **Google Maps**: restricción por dominio (HTTP Referrer) y restricción a APIs específicas (Maps JS, Places) en Google Cloud; cero secretos privados en variables `VITE_*`.
- **Geolocalización**: consentimiento explícito por acción del usuario, sin almacenamiento persistente de ubicación personal.
- **Skills y dependencias externas**: ninguna instalación sin revisión previa de procedencia, licencia, seguridad (Carbon) y aprobación del Product Owner.

### 4.3. Accesibilidad (WCAG 2.1 AA)
- **Movimiento reducido**: cumplimiento estricto de `prefers-reduced-motion: reduce` en CSS, GSAP (`gsap.matchMedia`), Motion (`<MotionConfig reducedMotion="user">`) y Lenis (desactivado).
- **Contraste automático**: toda combinación generada por promotor o por AFORO Intelligence debe superar contraste AA ($\ge 4.5:1$ texto normal, $\ge 3:1$ texto grande/controles).
- **Navegación por teclado y lectores de pantalla**: foco visible preservado (`:focus-visible`), alternativa en lista accesible al mapa de Escena Local, y pausa disponible para elementos en movimiento continuo (como el ticker/marquee).
