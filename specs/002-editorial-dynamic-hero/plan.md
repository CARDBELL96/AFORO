# Plan técnico F1 — Hero editorial dinámico

**Rama de trabajo real**: dev · **Fecha**: 2026-11-20 · **Especificación**: [spec.md](spec.md).

## Resumen

Mantener Home y componentes compartidos; añadir selección pura y tema por slug en lib/hero.ts, cambiar únicamente Hero en Home.tsx y el bloque previo al marcador de secciones inferiores en home.css. Sin dependencias.

## Contexto técnico

React 19, TypeScript 5.7, Vite 6; node --test mediante tsx. Store real: lib/store.tsx. Modelo AforoEvent sin estado publicado ni prioridad editorial. Reloj DEMO existente: 20/10/2026. Photo ofrece foto remota, póster y glifo de reserva. Las rutas son /eventos/:slug y #entradas.

## Comprobación constitucional

I: no se altera monolito modular ni interfaces de backend. II: selección y compra no se modifican. III: se conservan identidad, proporción nativa y responsive. IV: DEMO visible. V: spec, plan, tareas, pruebas y convergencia trazables. Sin violaciones antes ni después del diseño.

## Estructura y decisiones

- frontend/src/lib/hero.ts: seleccionar featured vigente mediante effectiveEnd; rechazar fechas inválidas y fin incoherente; ordenar por inicio y luego id/slug. No mutar entrada.
- Paleta por slug pulso-pacifico: coral cálido, violeta claro y ambiente ciruela; paleta neutral de marca para futuros destacados sin calibración. No ampliar AforoEvent innecesariamente.
- Home.tsx: conservar Hero interno, estado cargando con estructura estable, metadatos del evento y dos enlaces. Ticket aporta acceso/horario/artista sin repetir el título grande.
- home.css: custom properties locales y variante de título fluida; proteger contenido desde el marcador del carril de próximos eventos.
- frontend/src/lib/hero.test.ts: selección, empate, vigencia, catálogo congelado, fallback, datos reales y contraste de paleta.
- specs/002-editorial-dynamic-hero/: documentación de implementación y validación.

## Verificación

Capturar ANTES y DESPUÉS a 360×800, 768×1024, 1024×768 y 1440×900; medir geometría, links, fuente, foco, overflow y secciones inferiores. Capturar sin featured, imagen fallida, título largo y reduced-motion inyectando solo datos sintéticos de prueba en navegador. Ejecutar npm run check, que incluye typecheck, test y build; no repetir sus subcomandos sin motivo.

Las pruebas históricas de regression.test.ts comparan hashes calculados contra el archivo que se lee en el mismo proceso y evidencias históricas de 001. Se conservarán intactas y se complementarán con hashes de base anteriores a F1 y mediciones nuevas. No se editarán evidencias 001 para hacerlas pasar.

## Complejidad

Una utilidad pequeña, dos archivos existentes de producción y pruebas específicas. Sin proveedores, nuevas librerías, carrusel o extracción de color. El setup oficial se resuelve con SPECIFY_FEATURE_DIRECTORY sin cambiar de rama.
