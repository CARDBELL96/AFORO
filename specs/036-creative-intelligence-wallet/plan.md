# Plan Técnico · Spec Kit 036 · Creative Intelligence & Digital Wallet Experience

## 1. Decisiones técnicas clave
- **Cero cambios en API Core Backend**: Las 4 capacidades generativas (`/api/v1/studio/ai/*`), contratos v1, cuotas, Wallet (`/api/v1/tickets/mine`) y firmas Ed25519 en `aforo-api-core:v1.1.0` ya satisfacen todos los requisitos de Spec Kit 036. No se requieren migraciones de base de datos ni republicación de Azure Container Apps ni de `access.aforo.tech`.
- **Transparencia de capacidades de Gemini**: `gemini-3.1-flash-lite` genera dirección artística estructurada en JSON (no genera archivos de imagen). El espacio creativo lo declara explícitamente y aplica un sistema declarativo de 8 familias visuales + fotografías autorizadas/cargadas por el organizador, dejando preparado un punto de extensión tipado (`VisualGenerationCapability`) para un futuro adaptador generativo de imágenes.
- **Compatibilidad y no regresión**:
  - En Studio: preservar contratos de `eventProposal.ts`, `aiContracts.ts`, `data-ai-state`, `.rc-confirm`, creación manual, editor de 8 etapas y las 46 pruebas existentes de Studio + `verify-prod.cjs` de 034.
  - En Web: preservar `base.css`, `editorial.css`, `explore.css` y secciones inferiores de `home.css` intactos (regresión US1); aislar los nuevos estilos del boleto premium en `frontend/src/styles/wallet-experience.css` importado en `index.css`.

## 2. Módulos a implementar / actualizar

### Studio (`studio/`)
1. `studio/src/lib/artistic-identity.ts`:
   - Catálogo declarativo de las **8 familias artísticas** (`urbana`, `electronica`, `alternativa`, `andina`, `tropical`, `acustica`, `cultural`, `festival`) con detección automática por categoría/concepto, paletas accesibles WCAG, geometría SVG declarativa diferenciada para `cover` y `banner`, y ajustes seguros de foto (`focalX`, `focalY`, `contrast`, `overlayOpacity`).
2. `studio/src/media.tsx`:
   - Reemplaza los 2 patrones geométricos genéricos por las composiciones declarativas de las 8 familias de `artistic-identity.ts`, soportando ajustes de posición, contraste y superposición en fotos cargadas/autorizadas.
3. `studio/src/pages/EventIdentity.tsx`:
   - Renueva `CommercialIdentity` con selector multi-formato (`Escritorio | Móvil | Tarjeta | Boleto | Open Graph`), paleta en círculos interactivos, indicador tipográfico y de familia artística, controles de ajuste fotográfico y nota transparente de dirección artística IA vs fotografía autorizada.
4. `studio/src/pages/EventIntelligence.tsx` + `studio/src/styles/creative-workspace.css`:
   - Rediseño integral a **Creative Workspace**:
     - Stepper visual `01 Concepto > 02 Identidad > 03 Refinamiento > 04 Aprobación`.
     - Vista previa comercial protagonista a la izquierda + panel contextual agrupado a la derecha (`Identidad`, `Visual y Color`, `Comercial`, `Historial`).
     - Comparación tripartita (`Propuesta generada` / `Propuesta editada` / `Borrador actual`).
     - Refinamiento conversacional dirigido por campo (`/api/ai/events/refine`) y alternativas rápidas (nombre, eslogan, paleta, composición).
     - Aplicación completa, parcial y **reversible (`Deshacer`)** + historial de propuestas con restauración dentro del borrador.
     - Skeletons ajustados durante `ai.busy`, cancelación en vuelo y estados coherentes con Motion Studio 033.

### Web (`frontend/`)
1. `frontend/src/lib/commerce/qr.ts`:
   - Mantiene `qrGeometry` (4 módulos de quiet zone, `#000000` sobre `#ffffff`) intacto.
   - Renueva `ticketSvg` como boleto descargable premium oscuro coherente con la marca `aforo` (isotipo 5 ondas, portada real embebida, grilla Fecha/Hora/Sector/Acceso opcional/Titular/ID, separador troquelado y bloque QR `380×380` 100 % escaneable con `jsQR`).
2. `frontend/src/components/DigitalTicket.tsx` + `frontend/src/components/TicketsModal.tsx` + `frontend/src/styles/wallet-experience.css`:
   - Boleto digital premium con separación clara entre zona comercial y zona de validación (sin transformaciones 3D ni reflejos sobre el QR).
   - Carrusel/selector accesible integrado para múltiples boletos de la misma compra (`Entrada X de N`, botones Anterior/Siguiente, indicadores y soporte teclado).
   - Vista ampliada de QR con transición suave, botón **Imprimir** con `@media print` legible, skeletons de carga ajustados y soporte de estados reales (`Entrada válida`, `Utilizada`, `Fecha pasada`, `Pase histórico`, `Cancelada`/`Inválida`).

## 3. Verificación y publicación
- Unitarias y regresión: `npm --prefix studio test`, `npm --prefix studio run build`, `npm run check` (Web, incluyendo nueva prueba de escaneo real con `jsQR` del SVG descargado por `ticketSvg` y verificación de las 8 familias en Studio!).
- Playwright en 6 resoluciones (`360, 390, 768, 1024, 1440, 1920`) con medición de LCP/CLS y capturas comparativas sin exponer QR reales ni PII.
- Publicación en Vercel (`studio.aforo.tech` y `aforo.tech`) y verificación autenticada en producción de ambos dominios + regresión de 200 eventos y `access.aforo.tech`.
