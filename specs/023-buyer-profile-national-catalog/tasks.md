# Tareas y balance

- [x] T01 · Perfil responsive con campos personales, fotografía y preferencias persistidos en PostgreSQL.
- [x] T02 · Cambio de correo mediante código y contraseña actual, rotación de contraseña y revocación de sesiones.
- [x] T03 · Carga inicial de 200 publicaciones locales y 26 unidades territoriales. Segunda ejecución con cero inserciones.
- [x] T04 · Proyección compartida en API Core, conteos derivados de eventos y acceso al directorio desde el footer.
- [x] T05 · Suites de Web, Core y Access, compilación de Studio y recorrido Playwright.
- [ ] T06 · Revisión visual del Product Owner y revisión independiente del alcance de seguridad por Carbon.

## Archivos creados

- Web: frontend/src/components/BuyerProfile.tsx, frontend/src/styles/buyer-profile.css.
- Core: backend/migrations/016-buyer-profile.sql, backend/scripts/seed-national.ts, backend/scripts/national-poster.ts.
- Spec Kit: spec.md, plan.md, tasks.md, contracts.md, browser.cjs, verification.json, checkpoint.json, continuidad.md y evidencias de la fase 023.

## Archivos modificados

- Web: frontend/public/creditos.html, frontend/src/components/{CartographicCityMap,CinematicHero,CityStripsSection,EventCard,EventQuickModal,FeaturedCarouselSection,Footer}.tsx, frontend/src/data/{events,peru-territory,repository}.ts, frontend/src/lib/{experience-themes.ts,store.tsx,identity/session.tsx}, frontend/src/pages/{Account,EventDetail,Home,LocalScenePage}.tsx.
- Core: backend/package.json, backend/src/{core,http-contract,openapi,server}.ts, backend/src/db/deploy.ts, backend/src/modules/catalog/infrastructure/studio.ts, backend/src/modules/identity/application/accounts.ts, backend/src/modules/identity/infrastructure/{http,postgres}.ts.
- Regresión de Core: backend/tests/{deploy,ecosystem,openapi}.test.cjs.

## Archivos y datos conservados

Se preservaron el laboratorio, Studio, Access, las migraciones anteriores, ADR y carpetas oficiales C4. Se conservaron las fotografías acreditadas, panorámicas, proveedores de mapas configurables, carruseles aprobados y composición artística de autenticación. La carga no elimina eventos, organizaciones, reservas, pagos ni entradas. No hay archivos propuestos para sustitución. El trabajo previo en dev sigue en el árbol local.
