# 03 — Dirección Artística y Estrategia del Sistema de Diseño 2.0

**Versión:** 1.0 (Propuesta Fase 00)  
**Alineación:** Constitution Principio III (Coherencia Visual, Proporción Nativa al 100 % y Calidad de Experiencia).

---

## 1. Propuesta de Dirección Artística: *"Pulso Cinematográfico Peruano"*

AFORO 1.0 ya construyó una base editorial oscura reconocible (`#101114` noche, `#f4f0e8` papel/crema, `#ff5538` pulso naranja, `#d8f36a` señal lima). **AFORO Experience 2.0** no descarta esa identidad: la evoluciona desde un *catálogo editorial plano* hacia un **escenario digital vivo** inspirado en la autenticidad cultural de *Boiler Room*, el sentido de universo propio de *Tomorrowland* y el ritmo cinematográfico de *Zentry*, anclado en la escena musical y cultural del Perú.

### Principios Estéticos
1. **Contraste de Escenario y Papel**: Alternar actos oscuros inmersivos (*Stage* `#101114` / `#17181d`) con pausas editoriales luminosas (*Paper* `#f4f0e8`) para dar respiración visual y jerarquía narrativa.
2. **Tipografía como Arquitectura**: Titulares monumentales (`clamp`), cursiva editorial (`Lora`) para énfasis emocional y monospace (`JetBrains Mono`) para datos técnicos de aforo, fechas, coordenadas y códigos de pase.
3. **Movimiento con Propósito (Nunca Decoración Vacía)**:
   - *Macro-movimiento* (scroll-driven / GSAP ScrollTrigger): revela actos narrativos en la landing y transiciones entre secciones.
   - *Micro-movimiento* (Motion / CSS): confirma acciones, hover de carteles, selección de sectores y apertura de billetera.
   - *Cero fricción comercial*: al llegar a `TicketPicker` y `Checkout`, el movimiento se atenúa al mínimo para priorizar velocidad y confianza.
4. **Identidad Camaleónica Controlada**: En AFORO Web manda la marca AFORO; al entrar a un evento (`/eventos/:slug`), el espacio adopta la identidad declarativa del evento (`Event Experience`) manteniendo intactos los controles críticos de navegación, seguridad y compra.

---

## 2. Estrategia del Sistema de Diseño 2.0 (CSS Nativo + Tokens en 3 Capas)

Se preserva la decisión probada del repositorio de **CSS nativo modular con Custom Properties** (sin migrar forzosamente a Tailwind CSS), evolucionando `frontend/src/styles/base.css` y armonizando tokens con `studio/` y `access/` en **3 capas de tokens**:

1. **Capa 1 — Primitivos de Marca (Inmutables)**:
   - Colores base (`--af-ink-950`, `--af-stage-900`, `--af-paper-100`, `--af-pulse-500`, `--af-signal-400`), escala de espaciado fluido y radios.
2. **Capa 2 — Tokens Semánticos de Superficie y Tipografía**:
   - `--surface-bg`, `--surface-elevated`, `--text-primary`, `--text-secondary`, `--border-subtle`, `--accent-primary`, `--accent-ink` (siempre validado con contraste mínimo WCAG AA $\ge 4.5:1$ para texto normal y $\ge 3:1$ para display).
   - **Corrección tipográfica detectada en auditoría**: alojar localmente la fuente condensada display (o adoptar `@fontsource/barlow-condensed`, ya usada en `studio/`) para reemplazar la referencia sin `@font-face` de `Big Shoulders Display`.
3. **Capa 3 — Tokens Dinámicos de `Event Experience` (Alcance Acotado)**:
   - Inyectados exclusivamente sobre el contenedor raíz del evento (`[data-event-experience]`) mediante variables CSS seguras: `--exp-bg`, `--exp-surface`, `--exp-accent`, `--exp-ink`, `--exp-font-display`, `--exp-font-body`, `--exp-motion-scale` (`0 | 0.5 | 1`).

### Escala de Movimiento (Motion Tokens)
- `--motion-instant: 120ms` (botones, chips, estados activos).
- `--motion-ui: 240ms` (drawers, modales, filtros).
- `--motion-editorial: 550ms` (revelado de bloques y tarjetas).
- `--motion-cinematic: 900ms` (transiciones de portada y actos en landing).
- **Regla de accesibilidad global**: bajo `@media (prefers-reduced-motion: reduce)` o `motionIntensity: "none"`, `--exp-motion-scale` cae a `0`, GSAP desactiva *pinning/scrub* vía `gsap.matchMedia()`, Lenis no se inicializa y los contenidos son 100 % visibles desde el primer frame.

---

## 3. Reorganización de Navegación y Experiencia por Cliente

### 3.1. AFORO Web (`frontend/`)
- **Simplificación del Header (`Chrome.tsx`)** para eliminar el desbordamiento a 2 líneas observado en auditoría:
  - Navegación principal limpia (máximo 4 enlaces de una sola línea): **Cartelera** (`/eventos`), **Escena Local** (`/escena-local`), **Sonidos** (`/#categorias`), **Explorar** (`/` o editorial).
  - Reubicar el selector de ciudad dentro de **Escena Local** y en el buscador/filtros de Cartelera, descargando el header superior.
  - Consolidar `Mis Entradas` + `Cuenta` en un clúster derecho compacto y claro.
- **Arquitectura Narrativa de la Landing (`Home.tsx`)**:
  1. *Acto 1 — Hero Cinematográfico*: evento destacado a pantalla completa con transición de imagen/video en bucle liviano, tipografía monumental y CTAs inmediatos.
  2. *Acto 2 — Pulso de Cartelera*: galería interactiva con microinteracciones y filtros rápidos por género.
  3. *Acto 3 — Escena Local Teaser*: invitación visual al mapa interactivo de ciudades y talento local peruano (enlace directo a `/escena-local`).
  4. *Acto 4 — Sonidos y Atmósferas*: mosaico editorial con transición de acento cromático.
  5. *Acto 5 — Cierre y Confianza*: transparencia de entradas verificables con QR Ed25519 y acceso a Studio/Organizadores.
- **Transiciones entre páginas**: adoptar `document.startViewTransition` en `frontend/src/router.tsx` (con degradación progresiva inmediata donde no esté soportado) para conectar la tarjeta del catálogo con el hero de `EventDetail`.

### 3.2. AFORO Studio (`studio/`)
- Mantener la estética sobria de herramienta profesional (*dark SaaS workspace*), sin sobrecargarla con animaciones cinematográficas.
- Evolucionar el área de identidad visual hacia el **Editor de Experiencias Digitales** (detallado en el documento 04), con vista previa embebida en tiempo real y asistencia de **AFORO Intelligence**.

### 3.3. AFORO Access (`access/`)
- **Regla estricta de preservación operativa**:
  - Mantener TypeScript vanilla + CSS mínimo sin React, sin GSAP, sin Lenis y sin Motion.
  - **Prohibidas** las animaciones de entrada, parallax, transiciones largas o efectos de blur sobre el visor de cámara o resultados de escaneo.
  - Únicamente alinear tokens de color/tipografía de marca si es necesario, preservando el contraste extremo (`#101114` + `#d8f36a`) y respuesta instantánea (`< 100 ms` visual/auditivo).
