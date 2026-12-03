# Recintos y ubicación geográfica

Abre [Recintos](http://127.0.0.1:5175/#recintos) con npm run dev. Crea un recinto, registra y confirma sus datos geográficos, agrega capacidad referencial, accesos, salidas, servicios, referencia, notas y fotografías. Si ya existe un evento con plano guardado, copia su geometría a la ficha y consulta la vista SVG. Los eventos asociados aparecen después de guardar el evento con ese recinto.

En Fecha y ubicación puedes confirmar un registro manual o seleccionar un recinto de la biblioteca. Cada evento guarda su identificador y una copia de la ubicación confirmada, de forma que editar la ficha permanente no cambia ubicaciones ya anunciadas. El plano se copia por separado y requiere confirmación. Se reasignan los IDs de sectores, con capacidad inicial 1 y precio 0 para revisión. La operación bloquea compromisos explícitos e implícitos. Las fotografías propias usan IndexedDB. La vista comercial ofrece indicaciones de Google Maps por enlace, incluso si el servicio de mapas de Studio está desactivado.

## Proveedor geográfico opcional

La interfaz GeographyProvider aísla la integración en src/geography.ts. Para habilitarla, configura VITE_GOOGLE_MAPS_KEY y VITE_GOOGLE_MAPS_MAP_ID en .env.local y reinicia Vite. Emplea un proyecto autorizado con Maps JavaScript API y Places API (New), y un Map ID para marcadores avanzados. La clave de navegador será visible por diseño. Restringe su uso a los sitios autorizados, por ejemplo http://127.0.0.1:5175/* para desarrollo, y a las dos API necesarias. Usa una clave independiente de Gemini. Cualquier futura credencial privada debe mantenerse en servidor, fuera de VITE_*. Revisa cuotas y condiciones antes de habilitar el proveedor. Este trabajo no habilitó facturación.

El mapa se carga únicamente al abrirlo desde el asistente o la biblioteca. El widget muestra establecimientos reales cuando la cuenta lo permite. El marcador puede moverse con clic o arrastre para revisar el entorno. La consulta externa y sus coordenadas se mantienen en memoria. El formulario almacena solamente datos recopilados independientemente por la organización y el Place ID que el organizador vincule expresamente. No copies direcciones, fichas, coordenadas, fotos ni contenido cartográfico de Google al catálogo. Conserva las atribuciones del mapa y widget. El estado «Google Places vinculado» indica un identificador seleccionado del proveedor y no acredita la dirección propia, el aforo o la seguridad del lugar.

- [Widget de autocompletado oficial](https://developers.google.com/maps/documentation/javascript/place-autocomplete-new)
- [Políticas de almacenamiento y atribución](https://developers.google.com/maps/documentation/javascript/policies)
- [Restricciones de claves](https://developers.google.com/maps/api-security-best-practices)

## Contexto para AFORO Intelligence

El asistente del recinto agrega datos confirmados de la ficha al contexto de sugerencias. La capacidad se etiqueta como referencial y los accesos como anotaciones sin certificación. No envía la ficha de Google, coordenadas ni Place IDs. Las salidas siguen siendo propuestas revisables. No cambian la ubicación registrada, los compromisos ni el aforo autorizado.

## Prueba reproducible

1. Registra un recinto ficticio de QA con coordenadas válidas introducidas manualmente. Guarda, recarga y vuelve a abrir su ficha.
2. Selecciona el recinto desde Fecha y ubicación, confirma y guarda el evento. Revisa la ficha, los eventos asociados y el enlace Cómo llegar.
3. Guarda en la biblioteca la geometría de un evento sin cruces incompatibles. Reutilízala en un borrador y comprueba nuevos IDs, precios 0 y capacidades 1. Repite en un evento con compromisos y verifica el bloqueo.
4. Con el proveedor autorizado, comprueba autocompletado, selección, posición, ajuste del marcador, atribución y fallo de configuración. Confirma la ficha propia, recarga y comprueba que únicamente se conservó el Place ID del resultado consultado.

## Evidencia de esta entrega

Pasaron 29 pruebas, TypeScript estricto y compilación de producción. Las pruebas nuevas verifican límites de coordenadas, serialización de la ubicación y asociación, URL sin clave, geometría independiente, bloqueo por reservas y minimización de datos para Gemini. No había clave de Google Maps autorizada en el entorno. Quedan por comprobar en vivo el buscador, el mapa, el marcador y el recorrido interactivo con el almacenamiento real del navegador.
