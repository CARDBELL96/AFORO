# AFORO Intelligence — Configuración local

Requisitos: Node.js 22 y npm. Desde la raíz del laboratorio:

```powershell
npm ci
Copy-Item .env.example .env.local
```

Crea o selecciona una clave de Gemini autorizada en Google AI Studio y guarda su valor en **GEMINI_API_KEY** dentro de .env.local. Define **AI_MODEL** con el identificador de un modelo habilitado para esa clave que admita salida estructurada por JSON. Consulta el catálogo y las condiciones de tu cuenta en [Modelos Gemini](https://ai.google.dev/gemini-api/docs/models) y [Salidas estructuradas](https://ai.google.dev/gemini-api/docs/structured-output). El laboratorio carece de modelo predeterminado y no verifica disponibilidad ni costos al arrancar. Mantén la clave fuera de VITE_* y del historial de comandos. Reinicia el proceso después de cambiar variables.

```powershell
npm run dev
curl.exe --fail-with-body http://127.0.0.1:5175/api/ai/status
```

El mismo proceso sirve navegador y API en el origen local. AI_PORT configura ambos. Si 5175 está ocupado, consulta el proceso con Get-NetTCPConnection y Get-Process o asigna otro puerto con AI_PORT. Cambiar el origen crea un almacenamiento de navegador separado. Para revisar la compilación, detén tu servidor de desarrollo y ejecuta npm run build y npm run preview. Un servidor estático por sí solo no ejecuta el backend.

El estado generative indica presencia de configuración. La disponibilidad real se confirma enviando un brief ficticio desde el asistente, esperando una propuesta válida y verificando que contenga los campos editoriales. Comprueba que el borrador conserva los valores anteriores hasta aplicar la selección. Misma prueba disponible por PowerShell:

```powershell
$body = @{ version = 1; data = @{ concept = "Festival ficticio de jazz para una demostración local" } } | ConvertTo-Json -Depth 4
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5175/api/ai/events/proposal -ContentType application/json -Body $body
```

Esta solicitud usa cuota de la cuenta configurada. El estado not_configured indica falta de clave, modelo o proveedor compatible. provider_auth indica rechazo de credencial, provider_model indica incompatibilidad o modelo ausente, provider_quota indica cuota externa y local_limit indica el límite del proceso. Para errores transitorios, revisa estado y reintenta mediante el botón. La generación no se reintenta automáticamente. AI_TIMEOUT_MS, AI_REQUESTS_PER_MINUTE, AI_CONCURRENT y AI_MAX_BODY_BYTES controlan límites locales.

## Pruebas y recorrido reproducible

```powershell
npm test
node --test tests/beta3.test.mjs
npx tsc --strict --noEmit --noUnusedLocals --noUnusedParameters
npm run build
```

Con DevTools abierto, repite a 1920×1080, 1440×900, 1366×768, 768×1024 y 390×844:

1. Abre Resumen, Eventos, detalle y Ventas. Revisa consola, solicitudes fallidas y ancho de la página. Identifica el desplazamiento interno intencional de tablas.
2. En Crear, abre AFORO Intelligence. Sin credenciales debe indicar configuración pendiente. Con Gemini configurado, genera, cancela una segunda solicitud, regenera un campo, rechaza otro y aplica solo el eslogan. Recarga la ruta y verifica que el borrador retiene la selección.
3. En Identidad visual cambia los tres colores, tipografía, composición y tratamientos. Revisa contraste y vista previa. Guarda el evento, recarga y verifica que otro evento conserva su aspecto.
4. En Recinto genera una distribución para un borrador sin compromisos. Revisa sectores, importes y mapa. Aplica, deshaz y rehace. Guarda el plano y recarga. Repite en Vértice y comprueba que ventas o reservas bloquean el reemplazo.
5. En Ventas prueba filtros combinados, CSV y análisis local. Ejecuta manualmente la generación y revisa en Red que el cuerpo contiene agregados exclusivamente. Al modificar filtros, verifica que el resultado anterior desaparezca y que el cambio por sí solo no genera POST.
6. Captura Inicio, Eventos, asistente con comparación de campos, vista comercial, recinto y ventas en al menos escritorio y móvil. Registra dimensiones y resultados junto a las capturas.

## Beta 3.1 — Demostración en el puerto 5175

Abre http://127.0.0.1:5175/#crear y despliega Creación asistida. Selecciona Festival alternativo para cargar el escenario de Ayacucho. Puedes añadir detalles opcionales, generar, revisar la vista previa y desplegar la comparación de campos. Edita y selecciona los valores que quieras conservar. Aplica la selección, recarga para comprobar el borrador y guarda el evento para ver el eslogan y la identidad en su tarjeta.

Con la instancia configurada en 5175, ejecuta desde esta carpeta:

```powershell
node tests/smoke-gemini.mjs
```

El comando realiza hasta cuatro solicitudes con el escenario ficticio y agregados DEMO. Usa cuota de Gemini y escribe únicamente un resumen sanitizado. Comprueba propuesta, regeneración, aplicación parcial y persistencia mediante un ciclo JSON, materialización SVG con protección de compromisos, rechazo de un origen ajeno y análisis de ventas. El recorrido en navegador sigue siendo necesario para comprobar la persistencia efectiva en localStorage y el diseño en las cinco resoluciones.

## Aceptación RC1

Con el servidor configurado en el puerto 5175, ejecuta node tests/smoke-gemini.mjs --rc1. La prueba utiliza el escenario ficticio Qallariy y valida la respuesta, los 15 campos, la persistencia JSON, el recinto y la separación de compromisos. Consume hasta cuatro solicitudes. En navegador, abre Crear evento, selecciona Intelligence y el ejemplo Qallariy. Genera, aplica la propuesta completa, confirma, revisa el estudio visual, crea el plano con el asistente, completa entradas, guarda y vuelve a abrir el evento. Repite con aplicación parcial y creación manual. Verifica las cinco resoluciones indicadas.
