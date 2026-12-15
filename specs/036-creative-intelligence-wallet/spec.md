# 036 · Creative Intelligence & Digital Wallet Experience · 14 de diciembre de 2026

## 1. Objetivo

Elevar la calidad visual, funcional e interactiva de **AFORO Intelligence** en **AFORO Studio** y de **Digital Wallet Experience** en **AFORO Web**, continuando desde Spec Kit 032–035 y **API Core `v1.1.0`** publicado en Azure Container Apps, sin repetir implementaciones aprobadas, sin alterar firmas Ed25519 ni contratos backend, y preservando el monolito modular (ADR-001) y la arquitectura hexagonal (ADR-002).

## 2. Alcance y criterios de aceptación

### A. AFORO Intelligence — Creative Workspace (`studio/`)
- **CA-01 (Flujo creativo estructurado)**: Flujo visual paso a paso (`01 Concepto > 02 Identidad > 03 Refinamiento > 04 Aprobación`) que reemplaza la lista extensa de casillas por un espacio creativo protagonista con vista comercial principal y panel contextual de propiedades agrupadas (`Identidad`, `Visual y Color`, `Comercial`, `Historial`).
- **CA-02 (Reutilización y control humano)**: Reutiliza las 4 capacidades generativas existentes (`/api/v1/studio/ai/*`), contratos v1, cuotas y adaptadores sin eliminar la creación manual ni el editor de 8 etapas. Soporta comparación entre propuesta generada, propuesta editada y borrador actual; refinamiento conversacional de campos individuales sin alterar los demás; aplicación completa, parcial y reversible (`Deshacer`); historial de propuestas con restauración dentro del borrador; estados reales de generación (`busy`, `cancelled`, `error`, `ready`) y skeletons coherentes con Motion Studio 033.

### B. Identidad artística generativa (`studio/`)
- **CA-03 (Sistema declarativo de 8 familias artísticas)**: Elimina la dependencia del patrón geométrico genérico único implementando composiciones declarativas diferenciadas por concepto/género (`urbana`, `electronica`, `alternativa`, `andina`, `tropical`, `acustica`, `cultural`, `festival`), con variantes diferenciadas de portada y banner, paletas accesibles, tratamientos fotográficos y controles de recorte/posición, contraste y superposición sobre fotografías autorizadas.
- **CA-04 (Multi-formato y transparencia)**: Previsualización en 5 formatos (`Escritorio`, `Móvil`, `Tarjeta`, `Boleto`, `Open Graph`). Distingue explícitamente dirección artística generada mediante IA de fotografías autorizadas/cargadas (confirmando que `gemini-3.1-flash-lite` es modelo de texto/JSON y no simula generación de imágenes ni habilita facturación adicional). Prohíbe HTML/CSS/JS/SVG arbitrario generado por el modelo.

### C. AFORO Web — Digital Wallet Experience (`frontend/`)
- **CA-05 (Boleto digital premium y separación comercial/validación)**: Rediseño visual del boleto con portada real, identidad asociada, marca `aforo`, estado real sin datos inventados, nombre del evento, fecha y hora, recinto y ciudad, sector, acceso/puerta únicamente cuando esté definido, titular, identificador del boleto, separador troquelado y sección inferior dedicada al QR con acciones de ampliar, descargar e imprimir (`@media print`).
- **CA-06 (Navegación multi-boleto y estados)**: Carrusel/selector accesible para múltiples entradas de una misma compra (`Entrada X de N`, controles anterior/siguiente, indicadores y teclado) manteniendo cada boleto su QR e identificador Ed25519 independientes; skeletons de carga ajustados a dimensiones finales y soporte honesto de estados (`Entrada válida`, `Utilizada`, `Fecha pasada`, `Pase histórico`, `Cancelada`/`Inválida` según contrato).

### D. Seguridad e integridad del QR
- **CA-07 (QR inmutable y escaneable)**: Preserva payloads Ed25519 sin regenerar firmas por cambios visuales; negro puro `#000000` sobre blanco puro `#ffffff`, zona de silencio mínima de 4 módulos, sin logos, animaciones, degradados ni decoraciones encima; descarga SVG coherente con la nueva identidad y verificada escaneable con `jsQR`. Cero envío de boletos/QR/PII a Gemini; aislamiento entre compradores y sin exposición de QR reales en evidencias públicas.

### E. Rendimiento, validación y publicación
- **CA-08 (Movimiento, métricas y producción)**: Reutiliza Motion Studio 033 y tokens existentes respetando `prefers-reduced-motion`, accesibilidad y teclado; mide antes/después (bundle, LCP, CLS); pruebas unitarias, de QR descargado, Playwright en 6 resoluciones (360, 390, 768, 1024, 1440, 1920), despliegue en `https://studio.aforo.tech` y `https://aforo.tech` (sin tocar backend ni `access.aforo.tech` si no hay cambios requeridos) y verificación autenticada en vivo. Sin `commit`, `push` ni `merge`.
