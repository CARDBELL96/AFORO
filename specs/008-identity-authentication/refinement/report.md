# Refinamiento de Identity · Fase 008

Rama `dev` · [Especificación](../spec.md) · [Tareas](../tasks.md)

## Causa raíz y recuperación local

Vite servía en `127.0.0.1:4182` y reenviaba `/api/v1` al proceso de API Core en el puerto 4310, iniciado el 25 de noviembre. El proceso anterior devolvía 404 `NOT_FOUND` para `POST /api/v1/identity/register` y su OpenAPI carecía de esa operación. El artefacto compilado en el workspace ya publicaba el registro. El error se reprodujo con la misma solicitud directamente a la API y a través del proxy. [Diagnóstico inicial](evidence/http-before.md).

Durante la reactivación, PostgreSQL local rechazó conexiones nuevas por archivos de programa ausentes. Se restauraron desde el paquete portátil y se verificó una nueva conexión. Se preservó el directorio de datos. A continuación se aplicaron las migraciones aditivas y se arrancó la API actualizada en 4311. Vite se reinició en 4182 con ese destino. La API anterior de 4310 quedó disponible para sus consumidores existentes.

La solicitud vacía devuelve ahora 400 `INVALID_INPUT` en ambas rutas. El registro válido devuelve 202 y la verificación de navegador confirmó la cuenta en PostgreSQL. `AFORO_DEV_API_TARGET` define el destino de Vite. `AFORO_IDENTITY_ENABLED=1` exige configurar Identity al arrancar. En una API actual con Identity deshabilitado, las rutas de cuenta devuelven 503 `IDENTITY_UNAVAILABLE`. [Validación directa y por proxy](evidence/http-after.txt) · [Guía de arranque](../quickstart.md).

## Cambios en la experiencia

- `AuthLayout` da a las cinco pantallas de credenciales una cabecera en el flujo del documento con logotipo y retorno contextual. Home, catálogo, checkout y perfil conservan el encabezado comercial.
- El formulario precede a la fotografía en el orden de lectura. En escritorio la foto ocupa una columna y en móvil queda debajo del formulario. Se conservaron el monocromo y la frase «Nos vemos en la música». Para evaluar el refinamiento se usó la captura previa de la fase 008.
- Se reutilizaron fotos de The 1975, RÜFÜS DU SOL y Cigarettes After Sex. Se escogieron encuadres por pantalla y cada foto enlaza a sus créditos existentes.
- Los campos mantienen el tema oscuro con autocompletado. El control de contraseña incluye etiqueta, visibilidad y validación progresiva del mínimo y del máximo en UTF-8. Los mensajes operativos usan regiones de estado y alerta, y el indicador de actividad respeta la preferencia de movimiento reducido.

## Evidencia visual

El ensayo verificó escritorio de 1440 px, tablet de 768 px y móvil de 390 px. Comprobó que la cabecera dejara el título visible, que no hubiera desbordamiento horizontal y que el ticker solo apareciera en la navegación comercial.

| Pantalla o estado | Escritorio | Móvil |
|---|---|---|
| Inicio de sesión | [Ver](evidence/login-escritorio.png) | [Ver](evidence/login-movil.png) |
| Credenciales incorrectas | [Ver](evidence/login-error-escritorio.png) | [Ver](evidence/login-error-movil.png) |
| Registro | [Ver](evidence/registro-escritorio.png) | [Ver](evidence/registro-movil.png) |
| Registro aceptado | [Ver](evidence/registro-confirmado-escritorio.png) | [Ver](evidence/registro-confirmado-movil.png) |
| Verificación | [Ver](evidence/verificacion-escritorio.png) | [Ver](evidence/verificacion-movil.png) |
| Código incorrecto | [Ver](evidence/verificacion-error-escritorio.png) | [Ver](evidence/verificacion-error-movil.png) |
| Recuperación | [Ver](evidence/recuperacion-escritorio.png) | [Ver](evidence/recuperacion-movil.png) |
| Recuperación aceptada | [Ver](evidence/recuperacion-confirmada-escritorio.png) | [Ver](evidence/recuperacion-confirmada-movil.png) |
| Restablecimiento | [Ver](evidence/restablecer-escritorio.png) | [Ver](evidence/restablecer-movil.png) |
| Perfil | [Ver](evidence/perfil-escritorio.png) | [Ver](evidence/perfil-movil.png) |

## Verificación

- 22 de 22 pruebas Jest, 5 suites y 89,08 % de cobertura de líneas del backend. Se probó el 503 cuando Identity está deshabilitado y el arranque que exige configuración. [Jest](evidence/jest.txt) · [Cobertura](evidence/coverage.lcov).
- 71 de 71 pruebas Web, TypeScript y compilación Vite. Se añadieron pruebas de consistencia entre los límites de contraseña del navegador y de la API. [Salida Web](evidence/web.txt).
- Chrome verificó registro 202, código incorrecto 400, credenciales incorrectas 401, verificación, login con la contraseña restablecida y retorno a la misma selección de compra. Se comprobó la cuenta en PostgreSQL y se emitió un boleto simulado visible en Wallet. El ensayo observó una sola solicitud de reserva, posterior a la verificación y confirmación. [Evidencia del flujo](evidence/browser.json).
- El flujo académico confirmó migración repetida, catálogo y fallback de Redis, emisión idempotente y rechazo del segundo ingreso. [Regresión REST](evidence/flow.json) · [Contrato OpenAPI](evidence/openapi.json).

## Límite

El correo se validó exclusivamente con el buzón local de pruebas y una base aislada para la compra de ensayo. Quedan pendientes el dominio, el remitente y las credenciales autorizadas para verificar entrega real con Resend. La corrección quedó activa localmente en los puertos indicados.
