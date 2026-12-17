# Informe de Reorganización — Fase 044

**Fecha**: 16 de diciembre de 2026  
**Repositorio**: `CARDBELL96/AFORO` (`v1.1.1`, base `ecf87d8`)

---

## 1. Árbol inicial y tamaños (auditoría previa)

| Directorio | Archivos | Tamaño (MB) | Estado inicial en Git |
|---|---:|---:|---|
| `ENTREGA_FINAL_AFORO/` | 1.038 | 3.010,73 | 199 staged (`A`, incluidos MP4 4K/FHD) + 462 untracked |
| `test-results/` | 7.488 | 940,72 | Ignorado (`.gitignore`) |
| `lab/` | 1.360 | 376,40 | 199 rastreados; `lab/test-results/` (241,79 MB) y `node_modules/` ignorados |
| `apps/` | 11.143 | 325,22 | Rastreado (código fuente); `node_modules/` y `dist/` ignorados |
| `specs/` | 2.646 | 295,48 | `001`–`040` rastreados; `041`–`042` untracked; `043` staged (6 archivos) |
| `backend/` | 9.086 | 122,38 | Rastreado (código fuente); `node_modules/` y `dist/` ignorados |
| `node_modules/` | 196 | 18,19 | Ignorado (`.gitignore`) |
| `docs/` | 58 | 9,06 | Rastreado |
| `audios/` *(raíz)* | 9 | 4,28 | Untracked (`1.m4a`–`9.m4a`) |
| `.agents/` | 25 | 0,19 | Rastreado |
| `scripts/` | 29 | 0,14 | Rastreado |
| `.specify/` | 21 | 0,10 | Rastreado |
| `tests/` | 1 | <0,01 | Rastreado |
| `.github/` | 1 | <0,01 | Rastreado (`workflows/sprint2.yml`) |

Estructura inicial de `ENTREGA_FINAL_AFORO/`: `01_INFORME/`, `02_FIGURAS/`, `02_VIDEO/`, `03_EVIDENCIAS/`, `03_PRODUCT_SHOWCASE/`, `04_FUENTES_EDITABLES/`, `05_CONTROL_CALIDAD/`, `README.md`.

---

## 2. Árbol definitivo

- **Raíz del repositorio**: se eliminó la dispersión de `audios/` en la raíz (reubicada dentro de `ENTREGA_FINAL_AFORO/02_VIDEO/Narracion/Originales/`). Todas las rutas de producto, CI, Docker, Playwright y documentación oficial permanecen intactas.
- **Estructura local definitiva de `ENTREGA_FINAL_AFORO/`** *(excluida del repositorio público)*:
  - `01_INFORME/`: `AFORO_Informe_Final.docx`, `AFORO_Informe_Final.pdf`, `Figuras/`, `Fuentes_Editables/`, `Control_Calidad/`.
  - `02_VIDEO/`: `AFORO_Video_Final.mp4`, `AFORO_Video_Final.srt`, `AFORO_Prevision.mp4`, `AFORO_Prevision.srt`, `Narracion/AFORO_Voz.wav`, `Narracion/Originales/1.m4a..9.m4a`, `Proyecto/`, `Originales/`, `Recursos/`, `Control/`, guías y lanzador.
  - `03_PRODUCT_SHOWCASE/`: `AFORO_The_Experience_4K.mp4`, `AFORO_The_Experience_FHD.mp4`, `Proyecto/`, `Originales/`, `Recursos/`, `Sonido/`, `Control/`, guías.
  - `05_EVIDENCIAS/`: manifiesto, matrices CSV, `rafagas.csv` e `integridad.sql`.
  - `README.md`: índice local actualizado.
  - *(Nota: no se creó `04_PRESENTACION/` al no existir archivo independiente de diapositivas).*

---

## 3. Archivos movidos y referencias corregidas

### Movimientos realizados
| Origen | Destino |
|---|---|
| `audios/` (`1.m4a`–`9.m4a`) | `ENTREGA_FINAL_AFORO/02_VIDEO/Narracion/Originales/` |
| `ENTREGA_FINAL_AFORO/02_FIGURAS/` | `ENTREGA_FINAL_AFORO/01_INFORME/Figuras/` |
| `ENTREGA_FINAL_AFORO/04_FUENTES_EDITABLES/` | `ENTREGA_FINAL_AFORO/01_INFORME/Fuentes_Editables/` |
| `ENTREGA_FINAL_AFORO/05_CONTROL_CALIDAD/` | `ENTREGA_FINAL_AFORO/01_INFORME/Control_Calidad/` |
| `ENTREGA_FINAL_AFORO/03_EVIDENCIAS/` | `ENTREGA_FINAL_AFORO/05_EVIDENCIAS/` |

### Referencias corregidas
- `ENTREGA_FINAL_AFORO/02_VIDEO/Proyecto/Final/sesion.py`: `../../audios/{i}.m4a` ➔ `Narracion/Originales/{i}.m4a`.
- `ENTREGA_FINAL_AFORO/02_VIDEO/Proyecto/fuentes.py`: `../04_FUENTES_EDITABLES/unsch.png` ➔ `../01_INFORME/Fuentes_Editables/unsch.png`; `../02_FIGURAS/Capturas` ➔ `../01_INFORME/Figuras/Capturas`.
- `ENTREGA_FINAL_AFORO/02_VIDEO/LEEME.md` y `Creditos.md`: rutas actualizadas a `Narracion/Originales/`, `01_INFORME/Fuentes_Editables/unsch.png` y `01_INFORME/Figuras/Capturas/`.
- `ENTREGA_FINAL_AFORO/01_INFORME/Fuentes_Editables/evidencia.py`: `D=S.parent.parent`, `F=D/'01_INFORME/Figuras'`, `E=D/'05_EVIDENCIAS'`, `QA=D/'01_INFORME/Control_Calidad'`.
- `ENTREGA_FINAL_AFORO/01_INFORME/Fuentes_Editables/render.cjs`: ruta relativa a `sharp` (`../../../backend/node_modules/sharp`) y carpeta `ENTREGA_FINAL_AFORO/01_INFORME/Figuras`.
- `ENTREGA_FINAL_AFORO/01_INFORME/Fuentes_Editables/parte6.py` y `parte7.py`: referencias a `01_INFORME/Control_Calidad/rubrica.csv` y `05_EVIDENCIAS/...`.
- `specs/041-academic-report/`, `specs/042-video-academico/`, `specs/043-product-showcase/`: enlaces Markdown a archivos locales excluidos de GitHub convertidos en referencias locales actualizadas (código inline) para evitar enlaces rotos 404 en el repositorio público.

---

## 4. Duplicados identificados, archivos eliminados, preservados y espacio recuperado

- **Duplicados >1 MB en `ENTREGA_FINAL_AFORO/` (por SHA-256)**: único duplicado detectado `unsch.png` (`3288B23414DB`) presente en `01_INFORME/Fuentes_Editables/unsch.png` y copiado en `02_VIDEO/Recursos/unsch.png`. **Preservado** en ambas rutas para mantener la autonomía del proyecto de video.
- **Archivos eliminados**: únicamente 4 directorios de bytecode temporal `__pycache__` dentro de `ENTREGA_FINAL_AFORO/` (8 archivos `.pyc`, **127.221 bytes / 124,24 KB** recuperados), cuya inutilidad está comprobada por ser regenerables por Python.
- **Archivos preservados**:
  - `node_modules/` (raíz, `apps/`, `backend/`, `lab/`).
  - `test-results/` y `lab/test-results/` (preservados localmente por contener evidencias visuales históricas citadas en `Creditos.md`, ignorados por Git y ocultados en `.vscode/settings.json` local).
  - Todos los entregables audiovisuales y académicos (`AFORO_Informe_Final.docx/.pdf`, `AFORO_Video_Final.mp4`, `AFORO_Prevision.mp4`, `AFORO_The_Experience_4K.mp4`, `AFORO_The_Experience_FHD.mp4`, `1.m4a`–`9.m4a`, `AFORO_Voz.wav`, proyectos editables y controles de calidad).
  - Toda la arquitectura y código funcional de `v1.1.1`.

---

## 5. Política de publicación y limitaciones

- **Exclusiones en `.gitignore`**: se añadieron `ENTREGA_FINAL_AFORO/`, `audios/`, `~$*.docx`, `~$*.xlsx`, `~$*.pptx`.
- **`.dockerignore`**: auditado sin cambios; opera bajo denegación por defecto (`**`) con lista blanca estricta para `Dockerfile`, `backend/` y activos mínimos de `apps/web/`.
- **Preferencias locales VS Code**: creado `.vscode/settings.json` (ignorado por Git) ocultando `node_modules`, `dist`, `__pycache__`, `.cache`, `.turbo`, `coverage`, `test-results`, `lab/test-results` y `~$*`.
- **Limitación observada**: durante la auditoría local, `ENTREGA_FINAL_AFORO/01_INFORME/AFORO_Informe_Final.docx` se encontraba abierto en otro proceso local (con archivo de bloqueo `~$ORO_Informe_Final.docx`), por lo que no se movió ni alteró el archivo `.docx` ni su bloqueo temporal; su ubicación ya correspondía a `01_INFORME/`.
