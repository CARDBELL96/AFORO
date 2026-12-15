# Procedimiento de Respaldo y Reversión · Migración `017-identity-staff-profile.sql`

> [!IMPORTANT]
> **No ejecutar en producción** hasta completar la verificación local contra PostgreSQL 16 + Redis 7.4 (Docker Desktop activo) y obtener autorización explícita de promoción de API Core.

## 1. Respaldo previo obligatorio en Neon (`production`)
1. Ejecutar respaldo lógico completo (`pg_dump --format=custom`) en `%LOCALAPPDATA%\AforoBackups\neon-production-017-<timestamp>\production.dump` utilizando la conexión directa TLS (`sslmode=verify-full`) del almacén protegido DPAPI.
2. Calcular y registrar SHA-256 del `.dump` y validar su integridad con `pg_restore --list`.
3. Verificar conteo previo de tablas y usuarios (`SELECT count(*) FROM identity_users;`).
4. Restaurar el archivo completo con `pg_restore --exit-on-error --no-owner --no-privileges` en una base local nueva y aislada con versión compatible. Comparar los recuentos de usuarios, eventos, inventario, reservas, pagos y entradas, y ejecutar las invariantes SQL del repositorio. Registrar únicamente huella, recuentos y resultado. La verificación de la lista del archivo es preliminar.

## 2. Aplicación controlada de migración aditiva
- Archivo: `backend/migrations/017-identity-staff-profile.sql`
- Naturaleza: **100 % aditiva** (`ADD COLUMN IF NOT EXISTS` con valores `NULL` por defecto). No bloquea lecturas prolongadas ni modifica filas existentes.

## 3. Procedimiento de reversión (Rollback SQL)
La reversión operativa consiste en reactivar la revisión previa del API y conservar la migración aditiva. El SQL histórico de abajo queda descartado como procedimiento: elimina datos de perfil y usa una tabla de control distinta de `aforo_schema_migrations`. Verificar la compatibilidad de la revisión previa con el esquema ampliado. Una restauración requiere conciliar las escrituras posteriores al respaldo en un entorno aislado.

```sql
BEGIN;
ALTER TABLE identity_users DROP CONSTRAINT IF EXISTS identity_users_document_pair_check;
ALTER TABLE identity_users
  DROP COLUMN IF EXISTS job_title,
  DROP COLUMN IF EXISTS document_number,
  DROP COLUMN IF EXISTS document_type,
  DROP COLUMN IF EXISTS last_name,
  DROP COLUMN IF EXISTS first_name;
DELETE FROM schema_migrations WHERE name = '017-identity-staff-profile.sql';
COMMIT;
```

- **Rollback de API Core (Azure Container Apps)**: Reactivar revisión anterior `v1.0.7` (`ghcr.io/cardbell96/aforo-api-core@sha256:1d3d368cf0789fd501d41f19d120b09487618c2cb56bfb6ff1370bd56bdc2f4b`), frente a la activa `v1.0.8` (`ghcr.io/cardbell96/aforo-api-core@sha256:95fad53e27360a5764c250a548b6d8a8d3e87eb4a89da3426f29674501c7b03b`).
- **Rollback de AFORO Web (Vercel)**: Promover deployment `dpl_6iF5nWdE7aJH9Tix8DoJThS7TWXo` (frente al activo `dpl_9DHADoJjZF2RuaSYVFZtzYBubDge`).
- **Rollback de AFORO Studio (Vercel)**: Promover deployment `dpl_8oKUuizCze71aBs4j821aBdnS6c6` (o `dpl_EdVzdMLyVPJNgtENHLteAK1EWhva`, frente al activo `dpl_BwTZ3tzFXkkb4P7KNGQdZjNxdw2c`).

## 4. Evidencia de Respaldo y Restauración Aislada Ejecutada (2026-12-12)
- **Archivo privado**: `%LOCALAPPDATA%\AforoBackups\neon-production-017-20261212-231434\production.dump`
- **Tamaño**: `18 267 254 bytes` (`176` entradas TOC validadas con `pg_restore --list`)
- **SHA-256**: `FD6ACD1DD068E43D23FE8F175B2154B17E6C748137CBBC914F12AE5350051419`
- **Restauración aislada (`postgres:18-alpine`, `--network none`)**: `pg_restore --exit-on-error --no-owner --no-privileges` completado sin errores, con coincidencia 1:1 frente a Neon (`32` tablas, `16` migraciones hasta `016-buyer-profile`, `26` usuarios, `4` organizaciones, `200` eventos publicados, `200` eventos Studio, `380` filas de inventario, `19` reservas, `15` pagos, `16` boletos, `5` admisiones, `0` violaciones de invariantes SQL) y ensayo previo (`PASSED`) de `017-identity-staff-profile.sql`.
