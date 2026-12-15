# Continuidad · Fase 024

El entorno local de 023 se conserva. Web responde en http://127.0.0.1:5173 y API Core en http://127.0.0.1:4323. Se usó la base aforo_national_demo y únicamente cuentas y pagos ficticios.

## Diseño y contratos

- El perfil reutiliza Identity y el historial de entradas con la sesión existente. El recuento de guardados conserva el alcance del navegador. Las sugerencias de ciudad se derivan de TERRITORY_QUOTAS y permiten escribir una ciudad fuera del directorio.
- El router conserva History API y añade View Transitions donde están disponibles. El navegador ejecuta una entrada corta con Web Animations cuando la API nativa falta. Las transiciones no se ejecutan con movimiento reducido. Los modales conservan sus comportamientos de foco, Escape y cierre.
- Se auditaron 200 publicaciones, con 200 huellas distintas y 200 portadas decodificadas. El archivo final comprende 18 portadas de artista, 9 fotografías de ambientación y 173 ilustraciones. La matriz consigna autor, fuente, licencia, punto focal, formatos y huellas.
- Se agregaron siete fuentes documentales o ambientales. Algunas tomas de archivo verificadas quedaron pendientes por límites de descarga o falta de una copia adecuada. Las ilustraciones y los recursos de archivo se distinguen en la interfaz.

## Reproducción

- node specs/024-web-visual-refinement/browser.cjs utiliza los tres motores instalados de Playwright. Usa cuentas sintéticas y valida compra simulada en Chromium.
- node specs/024-web-visual-refinement/media-audit.cjs decodifica las 200 portadas y actualiza las planchas.
- node specs/024-web-visual-refinement/performance.cjs seguido de la ruta de salida registra cinco mediciones locales. El informe identifica una regresión en la primera observación de tarjeta aunque mejoró el primer pintado de contenido.
- npm run check ejecuta tipos, 86 pruebas, build y metadatos.

## Evidencias

- evidencias/matriz-fotografica.json, audit-medios.json y las cuatro planchas.
- evidencias/perfil-1440.png, perfil-820.png, perfil-390.png y archivo-en-ficha.png.
- evidencias/recorrido-transiciones.webm, navegadores.json y playwright.txt.
- evidencias/rendimiento.md, antes.json, despues.json y check-web.txt.

Quedan la ampliación documental y la revisión visual del Product Owner. No se hicieron commits, pushes, merges ni despliegues.
La verificación directa del árbol local del 10 de diciembre confirmó 200 identificadores, 98 portadas de artista y 102 referenciales, con autor, fuente y licencia en todas las filas. Se comprobaron 395 rutas de variantes y ninguna faltaba. Esta comprobación figura en evidencias/verificacion-catalogo-2026-12-10.json. El respaldo de cinco publicaciones de Chechito fue referencial y sigue etiquetado como tal.
