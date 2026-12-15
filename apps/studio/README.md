# AFORO Studio — Design Lab / Codex

Prototipo independiente de gestión de eventos. React 19, TypeScript, Vite y CSS nativo; iconos Lucide React. Sin backend ni autenticación. No modifica AFORO Web, AFORO Access ni propuestas de otros agentes.

## Ejecutar

Desde esta carpeta:

```powershell
npm ci
npm run dev
```

Puerto reservado: **5175**, con `strictPort` para evitar ocupar otro por accidente.

- Inicio: http://127.0.0.1:5175/#inicio
- Gestión: http://127.0.0.1:5175/#eventos
- Detalle: http://127.0.0.1:5175/#eventos/vertice

```powershell
npm run build
npm run preview
```

Detener el servidor activo antes de usar `preview`, ya que ambos usan el mismo puerto.

## Dirección artística

Un espacio de producción que recuerda al backstage: negro cálido, verdes profundos y lima como señal operativa. Carteles editoriales propios con geometría, montañas, órbitas y frecuencias distinguen los cuatro eventos. DM Sans en la interfaz y Barlow Condensed en los carteles. Bordes discretos, radios pequeños y microinteracciones breves.

Los carteles son SVG originales integrados en React; todas las fuentes se sirven localmente mediante Fontsource. No hay fotografías de terceros ni dependencias de imágenes o fuentes remotas. Las familias tipográficas usan SIL Open Font License; sus licencias están incluidas en los respectivos paquetes de `node_modules/@fontsource`.

## Pantallas e interacciones

- **Dashboard:** métricas agregadas, selector por mes del evento, evento destacado, acceso al borrador y agenda.
- **Mis eventos:** búsqueda por nombre o ubicación, filtros por estado, cuadrícula/listado, menús contextuales y estado vacío.
- **Detalle:** resumen, sectores, ventas y asistencia; navegación contextual y exportación de CSV del evento seleccionado.
- **Crear evento:** formulario validado que crea un borrador local.
- **Duplicar:** crea una copia sin ventas ni ingresos.
- **Publicar demo:** revisión en un diálogo y cambio de estado local, sin publicación real.
- **Ayuda, notificaciones y espacio de trabajo:** paneles de demostración funcionales.
- **Restaurar datos:** desde el perfil o espacio de trabajo, permite volver a los cuatro eventos originales.

Los cambios persisten en `localStorage` por origen. `localhost` y `127.0.0.1` mantienen estados independientes. Atajo **Ctrl/Cmd + K** para buscar eventos. Diálogos nativos con Escape y gestión de foco, controles etiquetados y foco visible. Se respeta `prefers-reduced-motion`.

## Organización y componentes

```text
src/
  App.tsx                 Estado, navegación hash y diálogos
  pages/Dashboard.tsx     Inicio
  pages/Events.tsx        Exploración y administración
  pages/EventDetail.tsx   Detalle y pestañas
  components.tsx          Componentes reutilizables
  models.ts               Modelo EventData
  data.ts                 Eventos comunes y formatos peruanos
  styles.css              Variables, estilos y breakpoints
capturas/                 Capturas reales de navegador
dist/                     Build de producción
```

Componentes compartidos: `Poster`, `EventCard`, `Status`, `Progress`, `SectorTable`, `Info`, `Empty` y `CheckItem`.

## Validación

- Build de producción con `tsc -b && vite build`: correcto.
- Comprobación adicional `tsc --noEmit --noUnusedLocals`: correcta.
- Navegación, búsqueda sin resultados, limpieza de filtros, filtro de borradores, listado y cuadrícula: comprobados en navegador.
- Las cuatro pestañas del detalle: comprobadas.
- Creación, publicación de demo, duplicación y restauración de los datos originales: comprobadas.
- CSV descargado y contenido verificado: solo incluye el evento seleccionado al exportar desde el detalle.
- Consola del navegador: sin errores ni advertencias durante las revisiones.
- Revisiones visuales a 1440×900, 1920×1080, 1366×768, 768×1024 y 390×844. Sin desbordamiento horizontal de página en los tamaños inspeccionados. Las tablas tienen desplazamiento interno si es necesario.

## Capturas

- `capturas/01-dashboard.jpg`
- `capturas/02-eventos.jpg`
- `capturas/03-detalle.jpg`
- `capturas/04-movil.jpg`
- `capturas/05-dashboard-1920.jpg`

Las tres capturas principales son de página completa con viewport de escritorio de 1440×900.

## Alcance y límites

Todos los datos son simulados. La distribución entre sectores y la curva de ventas son ilustraciones que concuerdan con los totales comunes; no representan registros transaccionales. El selector de métricas agrupa por mes del evento, no por fecha de compra. El progreso de los borradores es una demostración del 75 %, no un editor completo de configuración. Las identidades del formulario reutilizan los cuatro carteles de demostración.

No se implementan pagos, control real de sobreventas, concurrencia, escáner QR, validación de entradas ni servicios externos. La asistencia muestra el estado previo al evento. La captura de referencia de Ticket Fairy no estaba incluida en el adjunto disponible; la dirección visual sigue las indicaciones escritas del brief.

El navegador integrado presentó problemas de conexión y una sesión expirada durante la revisión. Se recuperó la sesión y se completó la inspección con un servidor local en `127.0.0.1`.

## AFORO Studio 1.0 RC1

Usa npm run dev y abre http://127.0.0.1:5175/. Para la entrega actual, consulta [registro RC1](RELEASE-1.0-RC1.md), [configuración de IA](AI-SETUP.md) y [preparación para integración](INTEGRATION-READINESS.md). Las secciones anteriores describen el historial del laboratorio.

La biblioteca y el selector geográfico se documentan en [Recintos y ubicación geográfica](VENUE-GEOGRAPHY.md).
