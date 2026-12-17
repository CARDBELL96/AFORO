# Evidencias de Validación — Fase 044

**Fecha**: 16 de diciembre de 2026

## 1. Integridad SHA-256 de videos y grabaciones (pre-movimiento vs. post-movimiento)

| Archivo | Ubicación definitiva local | SHA-256 (pre y post idéntico) | Estado |
|---|---|---|---|
| `AFORO_Video_Final.mp4` | `ENTREGA_FINAL_AFORO/02_VIDEO/AFORO_Video_Final.mp4` | `F1ED479DCC719872EC7E68C55B9F06E334A92C9D9574832740A712C16636F105` | **MATCH** |
| `AFORO_Prevision.mp4` | `ENTREGA_FINAL_AFORO/02_VIDEO/AFORO_Prevision.mp4` | `B290093513ABF21130C8837017FC472A5327FF8FBC3AB5EE2903F4EFEBCB6830` | **MATCH** |
| `AFORO_The_Experience_4K.mp4` | `ENTREGA_FINAL_AFORO/03_PRODUCT_SHOWCASE/AFORO_The_Experience_4K.mp4` | `EB80E028162E4B14E122FB0FD03F1D86D4F29E3B503D6E5D74DC0B9F028C9978` | **MATCH** |
| `AFORO_The_Experience_FHD.mp4` | `ENTREGA_FINAL_AFORO/03_PRODUCT_SHOWCASE/AFORO_The_Experience_FHD.mp4` | `B8B3E52FB21E8AF3E69F2FAE18BC0BF2991DA9DE3B47735777B5C4234C3C82BE` | **MATCH** |
| `1.m4a` | `ENTREGA_FINAL_AFORO/02_VIDEO/Narracion/Originales/1.m4a` | `7BFDD8BF71B9C337FD34DD82785791716B8BCF5E1CDDC5E13402C8AE718EAFC8` | **MATCH** |
| `2.m4a` | `ENTREGA_FINAL_AFORO/02_VIDEO/Narracion/Originales/2.m4a` | `02453EFBB8414A492DBF966880EC4FE1093DB66B99B172D95A339BFF2C9434E2` | **MATCH** |
| `3.m4a` | `ENTREGA_FINAL_AFORO/02_VIDEO/Narracion/Originales/3.m4a` | `7A83DE8EA7BECD11467687EABD8A2B0AF48AE007BB6F51504C2F205C7D59A2CC` | **MATCH** |
| `4.m4a` | `ENTREGA_FINAL_AFORO/02_VIDEO/Narracion/Originales/4.m4a` | `FCA59F0F4F86338FD086FD24F6FFBEE06D255C6CB1FE49A8577A4EE799A9E421` | **MATCH** |
| `5.m4a` | `ENTREGA_FINAL_AFORO/02_VIDEO/Narracion/Originales/5.m4a` | `4C3874561CFD03483D1B7A0C20120306E4733329920B151A7A1704A0DF76C3B2` | **MATCH** |
| `6.m4a` | `ENTREGA_FINAL_AFORO/02_VIDEO/Narracion/Originales/6.m4a` | `9295463B1C5273C736F50D40FAF73478D62FD8B5B8E3287B0A2A1BBBD107645A` | **MATCH** |
| `7.m4a` | `ENTREGA_FINAL_AFORO/02_VIDEO/Narracion/Originales/7.m4a` | `1B7662FA2273F243B89585012B23ECDC692777856B897E3AF4D5C59967053FBB` | **MATCH** |
| `8.m4a` | `ENTREGA_FINAL_AFORO/02_VIDEO/Narracion/Originales/8.m4a` | `EC3915DC4F1F8FDEE55184AEF24BE751AEAE5B052BC11EBBB340EF2E2A54ABFC` | **MATCH** |
| `9.m4a` | `ENTREGA_FINAL_AFORO/02_VIDEO/Narracion/Originales/9.m4a` | `6885246AEF46BF470B786F6E9C3A3FAA868CA9264D0BA9135AA51A0CF0C5362E` | **MATCH** |

## 2. Verificación de decodificación FFmpeg 7.1 (sin re-renderizar)

- `AFORO_Video_Final.mp4`: `RC=0`, `ERR=NONE`, `00:04:33.97`, H.264 1920×1080 @ 30 fps, AAC 48 kHz stereo.
- `AFORO_The_Experience_FHD.mp4`: `RC=0`, `ERR=NONE`, `00:01:48.00`, H.264 1920×1080 @ 60 fps, AAC 48 kHz stereo.
- `AFORO_The_Experience_4K.mp4`: `RC=0`, `ERR=NONE`, `00:01:48.00`, H.264 3840×2160 @ 60 fps, AAC 48 kHz stereo.

## 3. Resolución de rutas y sintaxis de scripts audiovisuales e informe

- `py_compile`: `sesion.py`, `fuentes.py`, `evidencia.py`, `parte6.py`, `parte7.py` — **5/5 OK**.
- `node --check ENTREGA_FINAL_AFORO/01_INFORME/Fuentes_Editables/render.cjs` — **OK**.
- Resolución de `Narracion/Originales/1.m4a..9.m4a` desde `02_VIDEO/`: **9/9 OK**.
- Resolución de `../01_INFORME/Fuentes_Editables/unsch.png` y `../01_INFORME/Figuras/Capturas` desde `02_VIDEO/`: **OK**.
- Resolución de rutas en `03_PRODUCT_SHOWCASE/Proyecto/AFORO_The_Experience.xml`: **2/2 rutas únicas válidas, 0 faltantes**.

## 4. Pruebas automatizadas y compilación local

| Suite / Comando | Ejecutadas | Aprobadas | Omitidas | Fallidas | Código |
|---|---:|---:|---:|---:|---:|
| `node --test scripts/governance/checkpoint.test.cjs` | 5 | 5 | 0 | 0 | `0` |
| `npm run check:web` (`tsc`, tests, Vite build, metadata) | 97 | 97 | 0 | 0 | `0` |
| `npm run check:studio` (tests, `tsc -b`, Vite build) | 51 | 51 | 0 | 0 | `0` |
| `npm run check:access` (`tsc`, tests, Vite build) | 5 | 5 | 0 | 0 | `0` |
| `npm --prefix backend run build` (`tsc`) | — | Build OK | — | 0 | `0` |
| `npm run demo:unit` (clientes + API Core sin servicios) | 77 (API) | 60 | 17 | 0 | `0` |

## 5. Seguridad, secretos e integridad del código funcional

- Escaneo regex de secretos sobre todos los archivos rastreados por Git: **0 secretos reales expuestos** (solo fixtures locales `127.0.0.1` en CI y laboratorios 026/027).
- `git diff -- apps/ backend/ scripts/ tests/ Dockerfile .dockerignore package.json playwright.config.cjs`: **vacío** (0 modificaciones al producto funcional `v1.1.1`).
- Verificación de archivos preparados para Git: 0 binarios MP4/WAV/M4A/DOCX/PDF, 0 archivos `.env` reales, 0 `.vscode/settings.json`.
