# Continuidad · 7 de diciembre de 2026

## Entorno local

- Web en http://127.0.0.1:5173, catálogo en /eventos, perfil en /cuenta/perfil.
- API Core en http://127.0.0.1:4323. Postgres y Redis aislados en 127.0.0.1:57623 y 127.0.0.1:57624.
- La base de demostración es aforo_national_demo. La suite Jest usa aforo_test. El buzón de códigos se escribe en test-results/023-mail.jsonl y contiene exclusivamente solicitudes locales de prueba.
- La URL permite registrarse con una cuenta de prueba. El modo académico local habilita las compras simuladas de compradores sin verificación previa. El cambio de correo sí exige verificar la dirección nueva.

## Reproducción

1. Configurar PostgreSQL y Redis locales aislados. Crear aforo_national_demo o aforo_national_test para el seed. El comando rechaza destinos fuera de loopback y nombres de bases no contemplados.
2. Configurar DATABASE_URL y REDIS_URL para esa base y ejecutar npm --prefix backend run db:seed:national. Repetir el comando para confirmar idempotencia.
3. Construir API Core. Iniciarlo con Identity habilitado, secretos locales distintos, AFORO_WEB_ORIGIN con el origen exacto y AFORO_MAIL_OUTBOX apuntando al buzón de archivo. Configurar el puerto 4323 y AFORO_ALLOW_UNVERIFIED_BUYERS=1 para reproducir la demo.
4. Desde frontend, iniciar Vite con host 127.0.0.1 y puerto 5173. Configurar AFORO_DEV_API_TARGET=http://127.0.0.1:4323 y VITE_AFORO_CORE, VITE_AFORO_PUBLISHED_CATALOG y VITE_AFORO_UNVERIFIED_BUYER_MODE en 1.
5. Ejecutar npm run check. Para Jest, usar una base exclusiva terminada en _test, un Redis de loopback y AFORO_REQUIRE_INTEGRATION=1. Ejecutar node specs/023-buyer-profile-national-catalog/browser.cjs para el recorrido Web.

## Evidencia

- npm run check. 86 pruebas aprobadas, cero fallos, TypeScript, compilación y metadatos verificados.
- npm --prefix backend test. 62 pruebas aprobadas en 10 suites, cero fallos. Incluye los recorridos de Studio, Web y Access mediante API Core.
- npm run check:access. 5 pruebas aprobadas, cero fallos y compilación verificada. npm --prefix studio run build compiló correctamente.
- Playwright. Perfil a 1440 y 390 px sin desbordamiento, acceso por teclado a preferencias, modo de movimiento reducido y persistencia de avatar y datos en otra sesión. Búsqueda, Escena Local, reserva, pago simulado, Wallet con QR e historial. Aislamiento entre cuentas, rechazo de sesiones revocadas, verificación del correo nuevo y cambio de contraseña.
- Seed. Inserción inicial de 200 filas de catálogo publicado. Ejecuciones posteriores con cero inserciones. La comparación antes y después conservó la proyección y los sectores, incluidas las existencias tras compras de prueba. El distribuidor suma 26 unidades. Las categorías Carnaval y Cultura y Festivales se suman para el objetivo de 20 de cultura y festivales.
- Inspección visual. El perfil usa la navegación lateral en escritorio y una rejilla de enlaces compacta en móvil. Se restauró el encuadre del encabezado regional con los estilos de Escena Local. Las capturas se tomaron con cuentas ficticias.

## Límites y punto de continuación

Revisión visual del Product Owner pendiente. La revisión defensiva funcional se realizó en loopback. Carbon puede repetir el control de autorización y revisar de forma independiente el cambio de correo y las sesiones. La validación cartográfica local usó el mapa disponible sin una clave externa. El envío de códigos se verificó en el buzón local. Las publicaciones nacionales solo se cargaron en el entorno DEMO aislado. Guardados conserva el almacenamiento del navegador. El control de sesiones distingue la sesión en uso y las demás, sin inventario por dispositivo. No se efectuaron commits, pushes, merges ni despliegues.
