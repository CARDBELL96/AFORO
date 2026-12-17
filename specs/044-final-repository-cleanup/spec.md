# Fase 044 — Reorganización definitiva, depuración organizativa y sincronización con `main`

**Fecha**: 16 de diciembre de 2026  
**Versión funcional preservada**: `v1.1.1` (`d3c3753` / corte documental `ecf87d8`)  
**Rama de trabajo**: `dev` ➔ Pull Request ➔ `main`

---

## 1. Propósito y Alcance

Consolidar la estructura definitiva del repositorio **AFORO**, ordenar los entregables locales académicos y audiovisuales en `ENTREGA_FINAL_AFORO/`, depurar archivos temporales comprobados, reforzar la política de seguridad y publicación pública en GitHub, actualizar la documentación principal y sincronizar `dev` con `main` mediante Pull Request verificado por CI, **sin alterar el producto funcional ni el tag/release `v1.1.1`**.

## 2. Requisitos Funcionales y Operativos

- **RF-044-01 (Consolidación local)**: Reorganizar `ENTREGA_FINAL_AFORO/` en `01_INFORME/` (Word, PDF, `Figuras/`, `Fuentes_Editables/`, `Control_Calidad/`), `02_VIDEO/` (incluyendo `Narracion/Originales/` reubicado desde la raíz `audios/`), `03_PRODUCT_SHOWCASE/` y `05_EVIDENCIAS/`, sin crear carpetas vacías ficticias (`04_PRESENTACION/` no aplica al no existir archivo independiente de diapositivas).
- **RF-044-02 (Actualización de referencias)**: Actualizar todas las rutas relativas dependientes en los scripts de video (`Proyecto/Final/sesion.py`, `Proyecto/fuentes.py`), informe (`Fuentes_Editables/evidencia.py`, `render.cjs`, `parte6.py`, `parte7.py`), guías locales y expedientes `specs/041`–`043`.
- **RF-044-03 (Protección de arquitectura y producto)**: Conservar intactos `apps/web/`, `apps/studio/`, `apps/access/`, `backend/`, `docs/01..04`, `scripts/`, `tests/`, `Dockerfile`, `.dockerignore`, `package.json` y `playwright.config.cjs`.
- **RF-044-04 (Seguridad y política pública)**: Actualizar `.gitignore` para excluir `ENTREGA_FINAL_AFORO/`, `audios/` y bloqueos temporales de Office (`~$*.docx/xlsx/pptx`) del repositorio público de GitHub, des-escenificando los archivos binarios previamente agregados al índice de Git (`03_PRODUCT_SHOWCASE/*.mp4`, etc.).
- **RF-044-05 (Documentación y Spec Kit)**: Actualizar `README.md`, `docs/README.md`, crear `ENTREGA_FINAL_AFORO/README.md` local y registrar la fase `044` completa en GitHub Spec Kit.
- **RF-044-06 (Validación y sincronización GitHub)**: Verificar integridad SHA-256 de videos y audios, reproducción FFmpeg, resolución de rutas, enlaces Markdown, `npm run check:all`, `npm run demo:unit`, CI en GitHub Actions, merge seguro a `main` y estado de los endpoints públicos.

## 3. Criterios de Aceptación

- **CA-01**: Integridad SHA-256 100 % idéntica antes y después del movimiento para los 4 videos MP4 y los 9 archivos `.m4a`.
- **CA-02**: `git diff -- apps/ backend/ scripts/ tests/ Dockerfile .dockerignore package.json playwright.config.cjs` vacío (cero cambios funcionales).
- **CA-03**: Cero archivos privados, binarios MP4/WAV/M4A o secretos en el staging area y commits publicados en GitHub.
- **CA-04**: `npm run check:all` y `npm run demo:unit` en verde, cero enlaces Markdown rotos en documentación pública y CI de GitHub Actions aprobado antes del merge a `main`.
- **CA-05**: `dev` y `main` sincronizados con sus referencias remotas, `main` como rama predeterminada, tag `v1.1.1` intacto y aplicaciones públicas operativas.
