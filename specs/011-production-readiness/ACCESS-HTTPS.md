# Prueba de AFORO Access desde un celular

La cámara necesita un contexto seguro. El loopback de Chrome sirve para el ensayo del equipo. Desde un celular, usa el dominio HTTPS autorizado o un servidor local HTTPS con certificado válido y de confianza para ese dispositivo. No deshabilites la verificación TLS.

## Perfil de ensayo

1. Compila Access con npm run build:access. Sirve access/dist sobre HTTPS. En el mismo host reenvía /api/v1 a Core y confirma que no haya caché de sesiones o mutaciones. Si usas la plantilla Vercel, valida en el despliegue autorizado los headers, métodos, salud y cookie.
2. En LAN de laboratorio, un proxy TLS ya instalado como Caddy puede servir access/dist y reenviar /api/v1 a 127.0.0.1:4311. Usa certificado válido para el nombre o IP que abra el celular. Si se emplea una CA local, instálala solo en el dispositivo de ensayo bajo control del propietario y retírala al terminar. Autoriza únicamente HTTPS en la red de confianza y no expongas PostgreSQL ni Redis.
3. Configura el origen HTTPS exacto de Access en AFORO_CORS_ORIGINS. Si ejecutas el lanzador local, indícalo en AFORO_LOCAL_ACCESS_ORIGIN. Respeta camera=(self). Abre el sitio en el navegador del celular, sin iframe. Usa cuentas ficticias y una puerta asignada a su sector.
4. Activa cámara y elige Permitir. Si hay más de un dispositivo disponible, el selector aparece tras el permiso. Cambia a otra cámara y vuelve a la trasera. Confirmar que al cerrar se apaga el indicador. Mantén el código QR del boleto solo en pantalla para la prueba.
5. Prueba ingreso válido, segundo intento, boleto de otro sector y QR inválido. Deniega permiso desde configuración y repite: verás la explicación y podrás pegar el código manualmente. En modo avión, no debe aparecer confirmación. Si desaparece la respuesta tras enviar un intento, recupera conexión y reintenta el mismo código/puerta para recuperar su resultado.
6. Anota dispositivo, navegador, origen seguro, resultado, tiempo, estado del historial y revocación de permisos. Mantén tus tokens y datos fuera de las capturas.

El laboratorio automatizado distingue decodificación con fotogramas QR y entrada manual. La selección de dispositivos y denegación física deben verificarse en el celular antes de dar la cámara por aprobada.

Ejemplo de configuración Caddy en un laboratorio propio. Sustituye la IP de ejemplo por la IP local del equipo y ejecuta desde la raíz.

```caddy
https://192.168.1.50 {
  tls internal
  header Permissions-Policy "camera=(self), microphone=(), geolocation=()"
  header X-Robots-Tag "noindex, nofollow"
  handle /api/v1/* {
    reverse_proxy 127.0.0.1:4311
  }
  handle {
    root * ./access/dist
    file_server
  }
}
```
