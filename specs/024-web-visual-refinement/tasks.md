# Balance de la fase 024

- [x] Refinar perfil, actividad, estado de edición y sugerencias territoriales.
- [x] Implementar transiciones de rutas, pestañas, territorios, portadas y diálogos con alternativa compatible.
- [x] Auditar las 200 portadas y entregar versiones WebP, créditos y planchas.
- [x] Reconstruir curaduría fotográfica de los 200 eventos mediante investigación documental (Wikipedia/Wikidata/Categorías de Wikimedia Commons, Openverse, Flickr CC y YouTube Creative Commons) e inspección visual multimodal directa (`58` concierto verificado, `40` artista verificado, `97` referencial del espectáculo, `5` pendiente de material autorizado — únicamente `Chechito`, `0` ilustraciones, `0` imágenes IA).
- [x] Completar investigación ampliada sobre los 21 casos pendientes: resueltos **16/21** (`Armonía 10` × 4, `Pelo D’Ambrosio` × 6, `Uchpa` × 6) con fotogramas de conciertos reales verificados bajo `CC BY 3.0`, conservando intactas las 179 portadas previas y registrando las candidatas sin autorización libre comprobada (LUM Flickr, Gran Teatro Nacional, Gob.pe, prensa de Chechito) sin incorporarlas al producto.
- [x] Generar galería visual interactiva de 200 portadas (`evidencias/galeria-200-portadas.html`), créditos (`frontend/public/img/national-024/creditos.html`) e informe de correspondencia visual real (`evidencias/informe-correspondencia-visual.md`).
- [x] Corregir regresión de rendimiento de primera tarjeta en `frontend/src/pages/Events.tsx` mediante renderizado progresivo inicial (24 tarjetas + `IntersectionObserver`).
- [x] Estabilización final 023–024: asignadas 5 fotografías referenciales temporales de cumbia/tropical para `Chechito` (expresamente identificadas como referenciales, sin atribuirse al artista; total `200/200` fotografías reales), auditadas licencias y fotogramas YouTube `CC BY 3.0`, verificadas 8 vistas + móvil + `prefers-reduced-motion` + navegación atrás (`0` errores), ejecutados `npm run check` (`86/86`) y `backend` (`9/9` suites ejecutadas), revisada preparación de Vercel + `aforo.tech` y consolidado `evidencias/estabilizacion-final.md`.
- [x] Cierre técnico 023–024: corregido CLS de `/escena-local` (`2.2267` → `0.0004`, objetivo `≤ 0.1`), ejecutados Web (`86/86`), Studio (`38/38`), Access (`5/5`), Lighthouse escritorio (`86/100/100`, `CLS 0.002`) y móvil (`63/100/100`, `CLS 0.037`), y verificado `Set-AforoCloudSecret.ps1 -SelfTest` (`PASSED` con `CLOUDFLARE_API_TOKEN`). Consolidado en `evidencias/cierre-tecnico-023-024.md`.
- [ ] Pendiente de entorno/PO: levantar motor Linux de Docker Desktop para completar las 17 pruebas de integración PG/Redis local (62/62 API Core) + E2E QR contra base local, y aprobación visual del Product Owner previa a commit/despliegue.

## Archivos creados

- frontend/src/lib/navigation-motion.ts, frontend/src/styles/motion.css y frontend/src/data/national-media.json.
- frontend/public/img/national-024 con 359 WebP y los créditos del nuevo archivo.
- La fase 024 con scripts de auditoría, medición y Playwright, especificación, plan, checkpoint y evidencias.

## Archivos modificados

- frontend/src/App.tsx, frontend/src/router.tsx, frontend/src/styles/index.css y frontend/src/styles/buyer-profile.css.
- Componentes Web BuyerProfile, PurchaseHistory, Icon, Photo, EventCard, EventQuickModal, AccountDialog, TicketsModal, Chrome, CinematicHero, FeaturedCarouselSection y Footer.
- Proyección editorial en frontend/src/data/events.ts y frontend/src/data/repository.ts. Desplazamiento accesible en frontend/src/pages/EventDetail.tsx.

## Preservación

La fase mantiene API Core, PostgreSQL, asignaciones de eventos, Studio, Access y sus contratos. Se conservaron los 200 identificadores y sus relaciones. Las variantes de fase 024 residen en Web con respaldo en los recursos de la fase 023. No se propone sustituir archivos históricos.
