# 010 · AFORO Access conectado

- AC-01. El personal autenticado con Identity ve sus eventos, puertas y sectores asignados.
- AC-02. PWA mobile-first con cámara y código manual. Reutiliza firma y admisión de Core.
- AC-03. La decisión refleja válida, usada, inválida, anulada, evento ajeno o puerta/sector denegados. El resultado confirmado solo procede de Core.
- AC-04. Historial y contadores del ámbito, recuperación de conectividad y reintento idempotente del mismo intento.
- AC-05. Fuera de alcance de esta entrega: modo desconectado y reconciliación del ADR-006.


## Evolución de Studio y Access (2026-12-02)

Diseñar el puesto mobile-first con selector de evento y puesto autorizado, cámara, validación manual, historial real, perfil y señalización de red. Una caída de red impide confirmar el ingreso.

## Recuperación de acceso

Access permite solicitar recuperación a través de Identity. El cambio de contraseña se completa en el enlace de AFORO Web. La prueba real de envío depende del remitente verificado en Resend.

## Identidad y operación de equipos

Una membresía suspendida deja de ver y usar sus puestos. El perfil acepta fotografía JPEG persistente de hasta 48 KB. El resultado de lectura se sitúa por encima del visor para permanecer visible en móviles.

## Rediseño visual del puesto

La pantalla de Access prioriza el escáner y la validación manual. El puesto muestra el evento, la portada publicada cuando existe, la puerta, el sector y los conteos del historial de API Core. El indicador de conexión refleja la última respuesta observada de API Core. El perfil y la autenticación comparten el lenguaje visual Carbon, Coral, Lime y Cream.
