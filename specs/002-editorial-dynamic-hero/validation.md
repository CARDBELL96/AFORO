# Validación F1 — 2026-11-20

## Resultado

Implementación local en dev, sin commit, merge o push. Suite final npm run check: 37 pruebas ejecutadas, 37 aprobadas, 0 fallidas; tsc --noEmit y vite build correctos. Advertencia preexistente: falta la fuente local jetbrains-mono-medium.woff.

## Línea base y evidencia nueva

Capturas y JSON en C:/Users/ACER/.codex/visualizations/2026/11/06/01a1b2dc-8431-70f0-8959-ca3937fb8fcc/sprint-f1-hero/.

- before.json y before-{360,768,1024,1440}.png: Hero previo.
- after.json y after-{360,768,1024,1440}.png: implementación final.
- scenarios.json: sin featured, catálogo vacío/error, título largo/palabra larga, fallo de fotografía, carga, foco, reduced-motion y apertura real de entradas en nueva pestaña.
- contrast.json: muestreo de fondo real con la copia temporalmente oculta en el navegador de prueba. Se usó alto1100px para cubrir todos los rectángulos; no se alteró CSS productivo.

| Ancho | Alto de viewport | Alto final del Hero | Scroll horizontal | Delta de alto cargando→destacado |
|---|---|---|---|---|
|360|800|804px|No|0px|
|768|1024|815.45px|No|0px|
|1024|768|657.86px|No|0px|
|1440|900|756px|No|0px|

Los títulos se adaptan naturalmente a dos, tres o cuatro líneas según el ancho; títulos sintéticos largos aumentan la altura y no se reducen artificialmente. Las pruebas de longitud se aislaron al Hero para no modificar las tarjetas de otras secciones mediante fixtures globales.

## Aislamiento y accesibilidad

Los hashes anteriores a F1 de base.css, chrome.css, editorial.css, explore.css, cards.css, detail.css, layers.css, regression.test.ts, store.tsx, events.ts, Photo.tsx y el bloque inferior de home.css coinciden tras la implementación. Las dimensiones internas de Catalogo, Categorías, Perú y cierre coinciden en los cuatro tamaños. La posición vertical puede cambiar al crecer el Hero móvil; no se promete identidad de su coordenada absoluta.

El acento de root sigue #ff5538; el Hero usa #ff7956. Foco de CTA: violeta,3px. Con reduced-motion el título registra animation-name:none. Las rutas reales verificadas llevan a /eventos/pulso-pacifico#entradas y presentan la ficha correcta; también se comprobaron los href de ficha general. Con la fotografía remota bloqueada se cargó /img/events/pulso-festival.webp.

Contraste mínimo muestreado del texto sobre el fondo:8.59:1; botón principal:7.30:1. Se verificó también el contraste sólido del hover con la paleta mediante pruebas unitarias. Es una medición de esta composición y no una certificación exhaustiva WCAG ni una prueba en dispositivos físicos.

## Convergencia

Se revisaron 9 requisitos FR,8 escenarios de aceptación,6 criterios SC, las decisiones del plan y5 principios constitucionales. Sin brechas pendientes dentro de F1. No se añaden tareas de convergencia vacías.

## Límites y continuidad

El catálogo es DEMO y su reloj sigue fijado en20/10/2026; Pulso Pacífico es el único featured vigente para esa referencia. No se presentó el concierto como confirmado comercialmente. Las limitaciones de cabecera móvil y fuentes de la auditoría general quedan fuera de F1. Sin nuevas dependencias, sin carrusel o extracción de píxeles.

F2 se planifica aparte y requiere aprobación antes de cambiar catálogo o geometría compartida. Las evidencias y pruebas históricas de001 permanecen intactas.
