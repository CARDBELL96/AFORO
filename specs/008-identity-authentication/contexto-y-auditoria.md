# AFORO · Contexto de traspaso y auditoría

**Fecha de consolidación:** 1 de diciembre de 2026

**Rama prevista y observada:** `dev`
**Propósito:** dar a otra cuenta de Codex el contexto suficiente para continuar el trabajo sin reiniciar sprints, repetir implementaciones ni atribuir resultados sin evidencia.

## Instrucción para quien retome

Antes de tocar archivos, lee el `AGENTS.md` de la raíz y este documento. Después inspecciona `git status --short`, la rama y las diferencias locales. No limpies ni sobrescribas los cambios existentes. La tarea más reciente es el refinamiento visual y funcional de Identity descrito en `spec.md`, especialmente el diagnóstico del 404 de registro. Continúa esa fase 008 existente. Mantén los cambios sin commit, merge ni push hasta autorización explícita.

## Identidad y arquitectura de AFORO

AFORO es el proyecto académico del curso IS-488 Arquitectura de Software de la Universidad Nacional de San Cristóbal de Huamanga. Es una plataforma peruana de descubrimiento y demostración de compra y validación de entradas. La interfaz trabaja con propuestas y operaciones simuladas; no es un servicio de venta real.

Decisiones vigentes que gobiernan el trabajo:

- Estilo: **monolito modular**. No convertir el backend en microservicios.
- Organización interna: **arquitectura hexagonal** con dominio independiente de frameworks, casos de uso y puertos en aplicación, adaptadores en infraestructura.
- Seis módulos de negocio: `Catalog`, `Identity`, `Reservations`, `Payments`, `Tickets` y `Access`. Las interacciones internas pasan por fachadas/contratos públicos en memoria, no por acceso cruzado a tablas o adaptadores.
- PostgreSQL es fuente autoritativa. Redis es auxiliar y no autoriza inventario, reservas ni pagos.
- Reservas: TTL de 600 segundos, máximo de cuatro entradas e invariantes contra sobreventa. El flujo aprobado incluye idempotencia y Transactional Outbox donde corresponde.
- Las vistas C4 y los documentos académicos son entregables y evidencia. Distinguir arquitectura propuesta de código implementado y metas de calidad de métricas medidas.
- Español para documentación, nombres/contratos del código en inglés.

La identidad AFORO Web es editorial y fotográfica. Se ha solicitado conservar estilos ya aprobados, evitar cambios funcionales fuera de alcance y marcar claramente simulaciones. No presentar artistas, conciertos, precios ni venta oficial como confirmados.

## Historial de trabajo relevante

Esta conversación fue evolucionando por fases. Las especificaciones versionadas son la fuente precisa; el resumen no las reemplaza.

| Fase | Alcance y decisiones conservadas |
|---|---|
| Arquitectura y C4 | Adaptar las referencias metodológicas de la docente al dominio AFORO. Se reiteró que las imágenes proporcionadas por el usuario debían respetarse y que los diagramas de módulos no debían mostrar `OutboxProcessor` como módulo de negocio. Los frontends son clientes de módulos concretos; no cambian los seis límites del backend. |
| F1 | Auditoría visual de AFORO Web e implementación de Hero editorial dinámico. La selección existente del Hero debe conservarse. |
| F2 / F2.1 | Catálogo DEMO de exactamente 20 eventos, The 1975 como protagonista TOP, datos identificados como ficticios y recursos gráficos con derechos adecuados. No sustituir la matriz aprobada ni presentar material no autorizado como oficial. |
| F3 / F3.1 | Selección de entradas, mapas y taquilla DEMO. |
| F4 / F4.1 | Compra simulada y Wallet. Se pidió conservar los boletos ya emitidos, limpiar textos visibles DEMO sin quitar salvaguardas, mantener créditos fotográficos y refinar la Wallet. |
| Sprint 2 / Spec 006 | Persistencia, concurrencia, caché, SOLID, patrones y rendimiento; después, auditoría REST/OpenAPI y trazabilidad. Las métricas y resultados publicados deben mantenerse ligados a sus artefactos de evidencia. |
| Fase 007 | Preparación de despliegue Railway con PostgreSQL y Redis privados, variables/secretos externos, migración aditiva, health check y frontend independiente. **No equivale a despliegue remoto realizado**. Se prohibieron pruebas de carga remotas sin autorización y commits/push. |
| Fase 008 | Identity: cuentas persistentes, sesiones, OTP y recuperación, correo por puerto, continuidad del contexto de compra y conexión con Wallet/checkout. Este es el foco reciente. |

## Estado de fase 008

La especificación, arquitectura, plan, quickstart, tareas y reportes están en [`specs/008-identity-authentication/`](.). La fase 008 ya existía; el refinamiento es una extensión documentada, no una nueva especificación.

### Corrección del error al registrar

La causa documentada fue un desfase de procesos locales: Vite (`127.0.0.1:4182`) reenviaba `/api/v1` al proceso antiguo de API Core en `4310`, iniciado el 25 de noviembre. Ese proceso no publicaba `POST /api/v1/identity/register`, aunque la versión compilada en el workspace sí lo incluía. El mismo intento vacío produjo 404 `NOT_FOUND` directamente y a través del proxy.

La corrección de desarrollo incorpora `AFORO_DEV_API_TARGET` para configurar el destino del proxy. La API actual se arrancó en `4311`; la petición vacía fue verificada con respuesta 400 `INVALID_INPUT` directa y por proxy. Identity deshabilitado en una API nueva responde 503 `IDENTITY_UNAVAILABLE`, y `AFORO_IDENTITY_ENABLED=1` falla al arrancar si falta configuración obligatoria. Esto distingue un payload inválido de una API antigua o de una función deliberadamente desactivada, en vez de simular un alta.

El artefacto [`refinement/evidence/http-before.md`](refinement/evidence/http-before.md) preserva la reproducción inicial; [`http-after.txt`](refinement/evidence/http-after.txt) registra la comprobación posterior. El script reutilizable es [`backend/scripts/check-identity.cjs`](../../backend/scripts/check-identity.cjs).

### Refinamiento de interfaz registrado

- Se añadió composición `AuthLayout` para login, registro, verificación, recuperación y restablecimiento. La cabecera de esas pantallas conserva logotipo y retorno contextual, sin ticker ni navegación comercial. Las páginas comerciales y el perfil mantienen su navegación.
- Se conservaron fotografía monocromática, frase «Nos vemos en la música» y atribuciones existentes. Se reutilizaron recursos acreditados del catálogo.
- Se añadieron visibilidad de contraseña, requisitos progresivos, estados accesibles de carga/error/éxito y estilo oscuro para autocompletado.
- Se ajustaron estructura responsive, legibilidad, overflow horizontal y jerarquía de formulario/foto. La evidencia de navegador comprobó 1440, 768 y 390 px.
- Se mantuvo la selección contextual de compra y se comprobó que vuelve al mismo evento, sector y cantidad.

Ver cambios y capturas en [`refinement/report.md`](refinement/report.md). El estado de tareas Spec Kit está en [`tasks.md`](tasks.md).

### Evidencia de verificación guardada

| Comprobación documentada | Resultado conservado | Artefacto |
|---|---:|---|
| Jest backend | 5 suites, 22/22 pruebas; 89,08 % líneas y 77,5 % ramas | [`refinement/evidence/jest.txt`](refinement/evidence/jest.txt), [`coverage.lcov`](refinement/evidence/coverage.lcov) |
| Web | 71/71 pruebas; TypeScript y build Vite completados | [`refinement/evidence/web.txt`](refinement/evidence/web.txt) |
| Navegador y flujo Identity | Registro, verificación, login, recuperación/restablecimiento, retorno contextual, reserva simulada, emisión y comprobación de cuenta en PostgreSQL | [`refinement/evidence/browser.json`](refinement/evidence/browser.json) |
| Regresión de API/compra | Migración repetible, catálogo, fallback Redis, emisión idempotente y rechazo del segundo ingreso | [`refinement/evidence/flow.json`](refinement/evidence/flow.json) |
| OpenAPI | Contrato servido guardado | [`refinement/evidence/openapi.json`](refinement/evidence/openapi.json) |
| Pantallas | 20 capturas, diez pantallas/estados, escritorio y móvil | [`refinement/evidence/`](refinement/evidence/) |

Son resultados guardados de las ejecuciones documentadas. **No se reejecutaron como parte de la creación de este traspaso.** En la verificación puntual de esta consolidación, la solicitud del comprobador HTTP falló con `fetch failed` y no se encontraron listeners en los puertos `4182`, `4310`, `4311`, `55432` y `56379`. Por ello, los resultados de prueba en vivo de hoy quedan **sin confirmar**; si se reanuda el trabajo, levantar el laboratorio según [`quickstart.md`](quickstart.md) antes de afirmar que la corrección sigue sirviéndose.

### Limitación conocida

El correo se comprobó con el adaptador/outbox local de pruebas, no con entrega real Resend. No están acreditados dominio, remitente ni credenciales autorizadas. No afirmar entrega real ni despliegue de Railway. La guía de [`quickstart.md`](quickstart.md) contiene pasos locales y configuración remota sin valores secretos.

## Estado del repositorio y cautelas de Git

- La rama comprobada es `dev`.
- El árbol de trabajo ya estaba muy modificado antes de este documento: la última inspección mostró 27 archivos rastreados modificados y numerosos archivos nuevos, entre ellos backend de Identity, migración, contratos OpenAPI, frontend, especificaciones 006/008 y evidencias. El `git diff --stat` solo cuenta los cambios rastreados, no todo lo nuevo.
- Estos cambios incluyen trabajo local de fases anteriores y no deben atribuirse todos al refinamiento Identity ni descartarse. Inspecciona `git status --short` y `git diff` antes de cambiar cualquier cosa.
- No se hizo commit, merge ni push. La política explícita del proyecto indica no subir cambios hasta una autorización posterior.
- No copiar secretos, archivos `.env`, buzones locales ni datos personales a documentación o Git. Las variables de laboratorio deben tener secretos locales aleatorios.
- No crear ramas nuevas. No usar `git reset --hard`, `git clean -fd` ni otros comandos destructivos.

## Archivos de referencia para la siguiente sesión

1. [`AGENTS.md`](../../AGENTS.md) — gobernanza, arquitectura, idioma, Git y verificación.
2. [`spec.md`](spec.md), [`plan.md`](plan.md), [`tasks.md`](tasks.md) — fuente activa Spec Kit de Identity.
3. [`architecture.md`](architecture.md), [`quickstart.md`](quickstart.md) — contratos, arquitectura y arranque local/variables.
4. [`report.md`](report.md) y [`refinement/report.md`](refinement/report.md) — entregas y límites.
5. `backend/src/modules/identity/`, `backend/src/modules/identity/infrastructure/http.ts`, `backend/src/config.ts` — implementación y configuración.
6. `frontend/src/components/AuthLayout.tsx`, `frontend/src/components/PasswordField.tsx`, `frontend/src/pages/Account.tsx`, `frontend/src/styles/account.css` — experiencia de autenticación.
7. [`backend/tests/identity.test.cjs`](../../backend/tests/identity.test.cjs), [`frontend/src/lib/identity/`](../../frontend/src/lib/identity/) y `specs/008-identity-authentication/refinement/evidence/` — regresiones y evidencias.
8. [`specs/006-api-core-sprint2/api-rest/report.md`](../006-api-core-sprint2/api-rest/report.md) y [`specs/007-railway-cloud/railway.md`](../007-railway-cloud/railway.md) — API y preparación de despliegue previas.

## Próximos pasos sugeridos

1. Abrir una sesión en la misma copia del repositorio, leer este contexto y verificar rama/estado antes de editar.
2. Si se requiere revalidar el error, seguir el laboratorio de `quickstart.md`, confirmar PostgreSQL, arrancar API y Vite y correr `node backend/scripts/check-identity.cjs http://127.0.0.1:4311 http://127.0.0.1:4182` desde la raíz.
3. Revisar capturas e informes; si hay una regresión visual, corregir el componente compartido y volver a capturar las pantallas afectadas.
4. Para una verificación funcional completa, ejecutar las instrucciones de navegador con una base de pruebas aislada. Eso crea una cuenta, una reserva y un boleto DEMO; no usar datos reales.
5. Antes de cerrar cambios de código, cumplir `npm run check` según `AGENTS.md`, registrar resultados observados en la especificación 008 y dejar cualquier bloqueo/limitación explícito.
6. Mantener pendiente la conexión autorizada a Resend y cualquier verificación Railway hasta disponer de credenciales/origen y autorización correspondientes.

## Mensaje breve para pegar en la otra cuenta

> Continúa AFORO en `dev` desde el archivo `specs/008-identity-authentication/contexto-y-auditoria.md`. Lee primero `AGENTS.md` y revisa el árbol de Git sin descartar cambios. La fase activa es el refinamiento de Identity; la causa raíz histórica del 404 fue un proceso API antiguo detrás del proxy Vite. Sus correcciones y pruebas están documentadas en `specs/008-identity-authentication/refinement/`. Los puertos locales no estaban activos en la última auditoría, por tanto vuelve a levantar el entorno antes de afirmar que la corrección sirve ahora. Preserva F1–F4 y las fases 006/007, no cambies módulos ajenos, no inventes resultados y no hagas commit, merge ni push.
