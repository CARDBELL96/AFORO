# Validación F2 después de aprobación

Esta guía describe verificaciones futuras, no resultados ya ejecutados.

1. En dev, revisar git status, preservar F1 y capturar Inicio, Cartelera y Explorar antes del cambio.
2. Ejecutar npm run check desde la raíz tras implementar. Reportar tipos, número real de pruebas pasando/fallando y compilación.
3. Comprobar veinte registros e IDs/slugs únicos, vigencia al 2026-11-20, campos requeridos, sectores/precios y TOP tras reordenar.
4. Con npm --prefix frontend run dev, abrir /, /eventos y las veinte rutas /eventos/:slug. Probar ciudad, género, búsqueda, cero resultados y limpieza que recupera veinte.
5. Verificar DEMO junto a fecha/precio/acción, en ficha y entradas; no prometer concierto confirmado ni reserva real.
6. Revisar 360, 768, 1024 y 1440px a zoom 100%: geometría, foco, hover, selección, títulos largos y ausencia de scroll horizontal.
7. Hoja de contacto y manifiesto: veinte primarios diferentes y apropiados, permisos o creación original, cero imágenes rotas. Bloquear cargas y comprobar respaldos.
8. Confirmar enlaces Hero, detalle/entradas, teclado, movimiento reducido y estados persistidos antiguos sin reasignar artistas.
9. Registrar comandos, capturas, fallos y limitaciones en validation.md del sprint; ejecutar convergencia.

Preservar evidencias 001/F1, Studio, Access, C4 y reloj global. El aviso previo de fuente local JetBrains se documenta como limitación existente, sin afirmar que F2 lo haya corregido.
