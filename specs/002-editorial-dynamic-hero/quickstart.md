# Validación manual y automatizada F1

1. Desde la raíz ejecutar npm --prefix frontend run dev -- --host 127.0.0.1 --port 4180.
2. Abrir / a 360×800, 768×1024, 1024×768 y 1440×900. Esperar catálogo y fotografía.
3. Verificar Pulso Pacífico con el reloj DEMO del store; ficha y entradas deben abrir /eventos/pulso-pacifico y /eventos/pulso-pacifico#entradas.
4. En prueba aislada, vaciar featured o vencerlo: mensaje institucional. Reordenar datos: mismo TOP. Fechas inválidas: excluir candidato.
5. Bloquear imagen remota: respaldo local sin cambio de datos. Probar título largo y movimiento reducido en un contexto de navegador de prueba, sin editar catálogo productivo.
6. Tab debe mostrar foco en CTA; sin solapamiento con cabecera ni desbordamiento; comparar dimensiones internas de secciones inferiores y hashes de CSS protegidos con línea base F1.
7. Ejecutar npm run check. Las pruebas nuevas quedan incluidas por el glob existente.
8. Mantener cambios locales en dev: no commit, push o merge.

Para herramientas Spec Kit: definir SPECIFY_FEATURE_DIRECTORY con la ruta absoluta de esta carpeta. El contexto anterior 001 y sus evidencias se conservan.
