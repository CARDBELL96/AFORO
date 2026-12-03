# Fase 007 · Preparación cloud de AFORO

26 de noviembre de 2026 · Rama dev · Continúa la [característica 006](../006-api-core-sprint2/spec.md).

- C01. La API admite PORT dinámico y bind público en producción. La salud comprueba PostgreSQL y tolera Redis caído.
- C02. PostgreSQL y Redis se configuran por URL privada. El navegador usa un origen HTTPS público y CORS explícito.
- C03. Una migración versionada es repetible, se serializa y verifica su huella. La carga DEMO es explícita y preserva los registros existentes.
- C04. JWT y operador se configuran con secretos externos. El material Ed25519 existente conserva su persistencia por evento.
- C05. El frontend puede publicarse estáticamente con fallback SPA. El perfil local conserva proxy, arranque y seed.
- C06. Se valida en laboratorio con los mismos comandos de ejecución. El resultado remoto se deja pendiente hasta disponer de infraestructura autorizada.
