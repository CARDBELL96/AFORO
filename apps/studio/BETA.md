# AFORO Studio — Beta 2.1

## Arranque y rutas

Ejecuta `npm ci` y `npm run dev` desde la raíz del laboratorio. El servidor usa el puerto 5175. Para reproducir la versión compilada, ejecuta `npm run build` y `npm run preview` con el puerto libre.

- [Diseñador de Vértice](http://127.0.0.1:5175/#editar/vertice/recinto)
- [Ventas](http://127.0.0.1:5175/#operaciones/ventas)

## Diseñador de recintos

El plano usa SVG interactivo. Arena organiza un campo y tribunas perimetrales. Auditorio distribuye platea, niveles y palcos. Festival distingue explanadas y servicios. Club separa pista, VIP y zonas auxiliares. El cambio de plantilla reorganiza la geometría y conserva los identificadores de los sectores vendibles. Las áreas sin inventario asignado se muestran como zonas informativas.

El lienzo tiene cuadrícula, zoom, desplazamiento y ajuste a la vista. Se crean rectángulos y sectores curvos con un clic o polígonos indicando sus vértices. Se puede seleccionar, mover, redimensionar, girar, duplicar y eliminar. Los cambios se pueden deshacer y rehacer. Los campos numéricos y las flechas del teclado ofrecen alternativas al arrastre.

La geometría serializable de `venuePlan` y las propiedades comerciales de `sectors` comparten IDs estables. Los eventos anteriores reciben IDs deterministas. Al guardar se conservan los compromisos por sector para que editar un aforo no desplace sus ventas ni reservas. La baja y el aforo insuficiente se bloquean si hay compromisos. Los cruces intencionales se distinguen de las superposiciones que requieren confirmación. «Guardar plano local» recupera el borrador con el mismo navegador y «Guardar evento» aplica la edición. La vista comercial reutiliza la misma geometría y permite consultar precio y disponibilidad.

## Análisis de ventas

El módulo combina cuatro indicadores adaptables, evolución temporal, anillo por método de pago, ranking fotográfico, comparativa por sectores y tabla paginada. La evolución es mensual en todo el rango y acumulada por día al elegir un mes. Si hay ingresos comparables, la leyenda permite mostrar u ocultar el mes anterior. Las series diarias terminan en el último día válido de cada mes. Los importes de los tooltips se calculan al céntimo y los porcentajes mostrados en el anillo suman 100,0 % cuando hay ingresos.

Evento, periodo, sector, estado de pago, búsqueda y método activo del anillo se aplican a un mismo conjunto de órdenes para las transacciones y el CSV. La ocupación comercial usa emitidas y capacidad del evento o sector seleccionado. Esa proporción describe inventario y es independiente del periodo y del método de pago. La asistencia física se consulta en Accesos. Los registros y métodos se identifican como DEMO.

## Decisiones y límites

Se evaluaron React Konva y Apache ECharts frente a SVG. Los elementos son geometría vectorial sencilla, y los gráficos requieren pocas series. SVG permite compartir las formas entre edición y compra, conservar teclado y tooltips y reutilizar el entorno React actual sin dependencias nuevas. Los contornos curvos se aproximan para detectar colisiones. El editor modela sectores y áreas informativas sin asientos numerados. El historial de edición se mantiene en memoria y el plano confirmado se recupera desde localStorage. No hay colaboración en tiempo real ni validación de concurrencia de servidor.

El adjunto disponible contenía el brief escrito. Para comparar el antes y después se usaron las capturas locales de Beta 2 del [constructor anterior](capturas/beta2/constructor.jpg) y las [ventas anteriores](capturas/beta2/ventas.jpg).

## Capturas de Beta 2.1

## Copiloto de ventas (DEMO)

El panel «Lectura del rendimiento» resume el conjunto filtrado con reglas locales: ingresos y órdenes pagadas, reservas pendientes, ocupación comercial y promedio por orden. Se actualiza con los filtros actuales y no transmite datos. Es una ayuda heurística, no un modelo generativo ni una integración de IA real; sus datos son DEMO y deben verificarse antes de decidir.

- [Arena](capturas/beta21/arena.jpg) · [Auditorio](capturas/beta21/auditorio.jpg) · [Festival](capturas/beta21/festival.jpg) · [Club](capturas/beta21/club.jpg)
- [Editor completo](capturas/beta21/editor.jpg) · [Vista comercial](capturas/beta21/vista-comercial.jpg)
- [Ventas](capturas/beta21/ventas.jpg) · [Comparación filtrada](capturas/beta21/ventas-comparacion.jpg)

## Validación

Ejecuta `npm test`, `npx tsc --strict --noEmit --noUnusedLocals --noUnusedParameters` y `npm run build`. La suite cubre las plantillas, las operaciones del editor, la serialización, capacidad y reservas, colisiones, conciliación del libro DEMO, series y exportación filtrada. En navegador se verificaron las cuatro plantillas, la creación de las tres figuras, selección, arrastre, redimensión y giro con tiradores, duplicación, eliminación, deshacer y rehacer, persistencia y coincidencia de la vista comercial. Se comprobó la paginación, los filtros combinados y el contenido de un CSV de 60 órdenes. En Beta 2.1 pasaron 12 pruebas automatizadas, TypeScript estricto y el build de producción. Los dos módulos se comprobaron a 1920×1080, 1440×900, 1366×768, 768×1024 y 390×844 sin desbordamiento global. La vista final no registró errores de aplicación en la consola.

---


# AFORO Studio — Beta 2

La Beta 2 se ejecuta dentro del laboratorio independiente. Conserva React 19, TypeScript, Vite, Lucide, las rutas por hash y los eventos DEMO de la entrega anterior.

## Arranque local

Desde la raíz de este proyecto:

```powershell
npm ci
npm run dev
```

Abre [AFORO Studio](http://127.0.0.1:5175/). Para validar el build, ejecuta `npm run build` y luego `npm run preview`. Desarrollo y vista previa usan el mismo puerto, por lo que solo uno de los servidores puede estar activo a la vez.

## Cambios frente a la Beta anterior

| Pantalla | Beta 2 |
| --- | --- |
| Resumen | Navegación más compacta, cabecera fotográfica, agenda visual, disponibilidad con reservas descontadas, actividad del libro de órdenes DEMO y tabla de rendimiento |
| Eventos | Portadas diferenciadas, búsqueda, ordenamiento, estados y vistas de cuadrícula y tabla |
| Centro del evento | Banner, portada, estado, edición, vista previa, reporte y pestañas de resumen, recinto, ventas, entradas, accesos y configuración |
| Recinto | SVG con Arena, Auditorio y Espacio abierto, selección con teclado o puntero, leyenda y zoom. Alta, edición y baja de sectores, con límite de ventas más reservas e ingresos potenciales |
| Asistente | Seis pasos, avance guardado en el navegador, validación de recinto y vista previa. Cuatro roles fotográficos reemplazables de forma independiente |
| Ventas | Métricas, filtros, evolución por mes, desglose por evento, sector y método, transacciones y exportación del resultado filtrado |
| Entradas | Inventario agregado con disponibilidad y reservas, boletos individuales con filtro por estado y ficha de detalle |
| Audiencia | Perfiles ficticios con compras de hasta cuatro entradas por orden, historial y segmentos de primera compra o clientes recurrentes |
| Accesos | Escenarios antes, durante y después. Asistencia física, validaciones, puertas, operadores y actividad identificada como DEMO |
| Equipo y configuración | Miembros con avatares, roles y asignación de eventos, invitaciones simuladas, organización, marca, preferencias, seguridad e integraciones pendientes |

Los fondos Carbon, acciones Coral, indicadores Lime y texto Cream siguen la identidad AFORO. Manrope e Inter se sirven localmente. La iluminación sutil se concentra en cabeceras y fondos. Las pantallas comerciales, el mapa y los perfiles tienen composiciones propias.

## Imágenes y persistencia

Las seis imágenes de `public/media` se generaron con OpenAI ImageGen para este laboratorio. Se extrajeron de una lámina de seis escenas ficticias. Cuatro son portadas diferenciadas, una es el banner de Vértice y otra es una fotografía ilustrativa del recinto. Los demás eventos reutilizan su propia portada como recorte panorámico y miniatura hasta que el organizador cargue variantes. Las imágenes no representan recintos reales, una actuación oficial ni un anuncio de venta.

El asistente admite JPG, PNG y WebP de hasta 5 MB y al menos 160 × 160 px. Valida que el archivo se pueda decodificar, lo previsualiza, permite restaurar la imagen DEMO y guarda el archivo en IndexedDB. La selección queda vinculada al guardar el progreso o el evento. Los demás datos se guardan en localStorage.

## Capturas comparativas

| Interfaz | Antes | Beta 2 |
| --- | --- | --- |
| Resumen | [Beta](capturas/beta/resumen.jpg) | [Beta 2](capturas/beta2/resumen.jpg) |
| Biblioteca | [Beta](capturas/beta/eventos.jpg) | [Cuadrícula](capturas/beta2/eventos.jpg) · [Tabla](capturas/beta2/eventos-tabla.jpg) |
| Centro del evento | [Beta](capturas/beta/detalle.jpg) | [Resumen](capturas/beta2/detalle.jpg) · [Móvil](capturas/beta2/movil.jpg) |
| Recinto | [Beta](capturas/beta/recinto.jpg) | [Consulta](capturas/beta2/recinto.jpg) · [Constructor](capturas/beta2/constructor.jpg) |
| Creación | [Beta](capturas/beta/asistente.jpg) | [Asistente](capturas/beta2/asistente.jpg) · [Imágenes](capturas/beta2/imagenes.jpg) · [Vista previa](capturas/beta2/asistente-previa.jpg) |
| Ventas | [Beta](capturas/beta/ventas.jpg) | [Ventas](capturas/beta2/ventas.jpg) · [Filtradas](capturas/beta2/ventas-filtradas.jpg) |
| Entradas | [Beta](capturas/beta/entradas.jpg) | [Inventario](capturas/beta2/entradas.jpg) · [Boleto](capturas/beta2/boleto.jpg) |
| Audiencia | [Beta](capturas/beta/audiencia.jpg) | [Lista](capturas/beta2/audiencia.jpg) · [Perfil](capturas/beta2/perfil.jpg) |
| Accesos | [Beta](capturas/beta/accesos.jpg) | [Durante el evento](capturas/beta2/accesos.jpg) |
| Equipo | [Beta](capturas/beta/equipo.jpg) | [Beta 2](capturas/beta2/equipo.jpg) |
| Configuración | [Beta](capturas/beta/configuracion.jpg) | [Organización](capturas/beta2/configuracion.jpg) · [Integraciones](capturas/beta2/integraciones.jpg) |

## Validación

- `npm run build` y `npx tsc --noEmit --noUnusedLocals` terminaron correctamente.
- Se conciliaron los cuatro eventos con comprobaciones de ingresos al céntimo, ventas, reservas, aforo, disponibilidad sin negativos, órdenes de hasta cuatro entradas y asistencia dentro de las emitidas.
- Se verificaron nueve rutas principales a 1920×1080, 1440×900, 1366×768, 768×1024 y 390×844. La página no se desbordó horizontalmente y las tablas anchas usan desplazamiento interno.
- Se probaron carga y recuperación de una imagen tras recargar, adición y eliminación de un sector temporal, zoom, selección por teclado, filtro de reservas, detalle de boleto, segmentación, perfil y filtro temporal. Se comprobó que el guardado rechaza un aforo que cubre exactamente las ventas y deja fuera las reservas.
- Una recarga durante la edición falló en el servidor de desarrollo. Se volvió a verificar con el build de producción en el mismo puerto. La revisión de la consola del build no registró errores ni advertencias de la aplicación.

## Límites

La captura de Ticket Fairy no estaba adjunta. La comparación usa las capturas de la Beta anterior y la dirección escrita del brief. Se mantuvo el catálogo ficticio del laboratorio porque el brief no incluía un catálogo verificable de AFORO Web.

El libro analítico deriva de los totales DEMO y reparte el inventario comercial conforme a la capacidad de los sectores. El plano es esquemático y no usa asientos numerados. Los accesos, pagos, seguridad, notificaciones e invitaciones se presentan como simulaciones o pendientes según corresponda. Los archivos reemplazados en IndexedDB pueden permanecer allí hasta que se limpie el almacenamiento del sitio.

Para una integración posterior, conviene acordar identificadores estables de sectores, fechas, estados y contratos de venta, inventario y accesos. Las reglas de disponibilidad, precios y permisos por organización deberán verificarse en el servidor.

## Auditoría y preparación para AFORO AI

La auditoría confirmó la implementación de Beta 2.1, corrigió los casos de CSV de eventos e inventario sin capacidad y añadió un contrato editorial para propuestas revisadas. Consulta [AUDIT-AI-READINESS.md](AUDIT-AI-READINESS.md) para resultados, evidencias históricas y pendientes.

## Beta 3.0 — AFORO Intelligence

Creación asistida con revisión por campo, identidad comercial por evento, sugerencias de recintos y análisis de ventas filtradas sobre agregados DEMO. El adaptador Gemini se ejecuta en el backend local. Sigue disponible el análisis de ventas mediante reglas.

Documentación: [Arquitectura](AI-ARCHITECTURE.md) · [Configuración y recorrido reproducible](AI-SETUP.md).

### Verificación de Beta 3.0

- Build de producción y TypeScript estricto con comprobación de símbolos sin uso: correctos.
- npm test: 22/22, incluidas las 14 pruebas de la versión anterior. Cobertura nueva de contratos, timeouts, cancelación, errores del proveedor, límite local, inventario, persistencia JSON y agregación privada.
- Prueba HTTP de Vite en loopback 5184: página inicial HTTP 200, estado HTTP 200 con not_configured y propuesta válida HTTP 503 sin configuración. La primera ejecución necesitó permiso de socket local.
- El adaptador Gemini se verificó con respuestas HTTP de prueba. Sin clave y modelo autorizados en el entorno no hubo solicitud a Google.
- El navegador integrado no estuvo disponible. El recorrido visual de Beta 2.1 y Beta 3.0, consola, red en navegador, cinco resoluciones y capturas nuevas quedan pendientes. AI-SETUP.md contiene pasos para reproducirlos.

## Beta 3.1 — Asistente compacto y validación con Gemini

La descripción libre inicia el flujo. Los ejemplos y los detalles plegables aceleran el trabajo. La propuesta tiene vista previa aislada, edición, comparación y selección explícita. La paleta, el eslogan, la tipografía y los tratamientos visuales se reflejan en la vista comercial y elementos del evento. El formato de las imágenes sigue dependiendo de los recursos disponibles.

Gemini configurado: gemini-2.5-flash. El puerto de demostración es 5175. Reproducción y guía: [AI-SETUP.md](AI-SETUP.md). Arquitectura: [AI-ARCHITECTURE.md](AI-ARCHITECTURE.md).

### Evidencia de Beta 3.1

La prueba en la instancia de 5175 devolvió HTTP 200 en las cuatro operaciones reales de Gemini. La propuesta del escenario de Ayacucho incluyó 15 campos y sugirió el nombre «Nox Ayacucho». La regeneración devolvió únicamente el eslogan. El escenario editó el eslogan, aplicó exclusivamente ese valor y el color de acento y conservó los demás datos tras serializar y recuperar el resultado. El recinto propuso General (1200), Preferencial (500) y VIP (300) con precios referenciales de S/ 80, S/ 150 y S/ 250. El plano pasó la validación de geometría y el inventario comprometido bloqueó su aplicación. Ventas devolvió el contrato de análisis con tres observaciones sobre agregados DEMO. El estado directo sin Origin respondió HTTP 200. Un origen ajeno recibió HTTP 403.

Pruebas automatizadas: 23/23. TypeScript estricto con comprobación de símbolos sin uso y build de producción exitosos. La suite cubre cancelación, timeout, errores y cuotas del proveedor con respuestas controladas. El navegador integrado informó que el acceso local no estaba disponible. Quedan pendientes las capturas, consola, red en navegador, persistencia real en localStorage y recorrido visual en las cinco resoluciones.

## Beta 3.2 — Creación de eventos y revisión creativa

Crear evento abre con dos alternativas visibles. Manual empieza en los campos del evento e Intelligence abre un espacio centrado en la descripción libre. Las dos opciones conservan las seis etapas, las validaciones y la misma clave de borrador. Cambiar de modalidad guarda el evento, la etapa y la preferencia de creación. El brief y las propuestas pendientes permanecen en memoria mientras el asistente esté abierto.

Intelligence presenta el encabezado y la descripción en columnas en escritorio. En pantallas estrechas, el contenido se apila. Cuatro ejemplos cubren experiencias alternativas, acústicas, electrónicas y tropicales. Los detalles se expanden a petición. La generación, cancelación, fallos y reintentos comparten el cliente existente.

La revisión coloca la vista comercial junto a la selección de campos. El nombre, eslogan, tipografía, composición, colores y tratamiento de portada y banner se aplican a la vista previa con los recursos del evento. La paleta tiene muestras y códigos de color. La dirección artística y la descripción se leen junto a la composición. Un editor por campo permite comparar con el borrador o con versiones anteriores de la sesión, editar, regenerar y rechazar. Solo se guardan los campos seleccionados y validados. Después se puede continuar con fecha y ubicación desde los controles habituales del asistente.

### Archivos de Beta 3.2

- src/pages/Builder.tsx y src/pages/EventIntelligence.tsx: entrada, persistencia, composición y revisión.
- src/intelligence.tsx: estado de error para distinguir la acción de reintento.
- src/beta32.css y src/main.tsx: estilos específicos y carga.
- tests/beta32.test.mjs: renderizado de ambas modalidades y lectura de un borrador común con aplicación parcial.

### Verificación de Beta 3.2

npm test aprobó 25 de 25 pruebas. La comprobación estricta de TypeScript con símbolos sin uso y el build de producción terminaron correctamente. Las pruebas nuevas verifican el selector inicial y renderizan el mismo borrador en manual e Intelligence mediante almacenamiento simulado. Las pruebas de dominio comprueban que la aceptación parcial conserva campos no seleccionados. El navegador integrado informó que el acceso local no estaba disponible. No se generaron capturas ni se ejecutaron interacciones de navegador o recorridos visuales a 1920×1080, 1440×900, 1366×768, 768×1024 y 390×844.

Para revisar la entrega, abre http://127.0.0.1:5175/#crear con npm run dev. Crea un borrador manual, escribe nombre y descripción, cambia a Intelligence, selecciona un ejemplo y genera dos propuestas. Compara ambas, edita y aplica solo el eslogan. Vuelve a Manual, verifica nombre y descripción, continúa a Fecha y ubicación y guarda progreso. Recarga y comprueba el borrador. Repite la revisión de diseño y foco en las cinco resoluciones indicadas.

## AFORO Studio 1.0 RC1

El cierre del laboratorio se registra en [RELEASE-1.0-RC1.md](RELEASE-1.0-RC1.md), con evidencia técnica, limitaciones de la aceptación y cambios del estudio visual.
