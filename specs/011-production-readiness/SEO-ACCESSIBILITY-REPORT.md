# SEO y accesibilidad

## Rastreo

El build sirve títulos y tarjetas sociales en HTML para portada, cartelera y fichas DEMO conocidas. Con un origen HTTPS configurado se generan canonical y enlaces sociales. Las publicaciones de Studio todavía dependen de hidratar la SPA para sus metadatos específicos, por lo que el bot social sin JavaScript no verá esa ficha individual. Un snapshot aprobado o prerender acotado sería el siguiente paso si se requieren esas vistas previas.

VITE_AFORO_INDEXABLE=1 junto a VITE_AFORO_SITE_ORIGIN habilita solo portada y /eventos. Las fichas ficticias y rutas privadas siguen noindex. Studio y Access añaden controles globales de rastreo. El build incluye 404.html. El código de estado 404 depende del host y su regla de fallback SPA.

Event JSON-LD queda pendiente de eventos auténticos. Organization requiere datos verificados del titular. El catálogo académico no publica datos estructurados que puedan hacer pasar la simulación por una venta oficial. [Directrices de Google](https://developers.google.com/search/docs/appearance/structured-data/sd-policies).

## Accesibilidad

Objetivo [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Chrome verificó las cinco resoluciones por cliente, foco inicial y resultado de ingreso. Lighthouse mide casos acotados. Se corrigieron blancos táctiles, contraste de un estado agotado y discordancias entre etiqueta visible y nombre accesible. Queda por comprobar lector de pantalla, flujos secundarios y contraste de todos los estados. [Chrome](evidence/browser.json) · [Lighthouse](evidence/lighthouse.json).
