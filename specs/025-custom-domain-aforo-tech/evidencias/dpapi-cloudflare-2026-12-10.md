# Validación puntual de credenciales · 2026-12-10

Se confirmó que el script local admite CLOUDFLARE_API_TOKEN en ValidateSet y en el selector gráfico y que el almacenamiento protegido acepta esa clave por la interfaz DPAPI existente, que recibe el nombre validado por el invocador. El soporte ya estaba presente en los cambios locales revisados.

Se ejecutó scripts/cloud/Set-AforoCloudSecret.ps1 -Name CLOUDFLARE_API_TOKEN -SelfTest en PowerShell 7.6.9. Resultado PASSED para la prueba ficticia de Cloudflare, Redis, Resend y remitente. La prueba usó un almacén temporal. Se preservó el código y el almacén existente. La ejecución no solicitó ni mostró valores de credenciales de una cuenta.
