# Configuración de Supabase

## 1. Aplicar las migraciones SQL

En el panel de tu proyecto de Supabase (**SQL Editor**), ejecuta los archivos en este orden:

1. `supabase/migrations/20261208000001_initial_schema.sql`
2. `supabase/migrations/20261208000002_rpc_functions.sql`

*(Opcional)* Para verificar las reglas en base de datos sin dejar datos de prueba, ejecuta `supabase/tests/rpc_verification.sql` (termina en `ROLLBACK`).

## 2. Configurar Google OAuth y Correo/Contraseña

1. En **Authentication → Providers**:
   - Verifica que **Email** esté activado (si quieres pruebas rápidas en local sin confirmar correo, puedes desactivar temporalmente *Confirm email*).
   - Activa **Google** y pega tu `Client ID` y `Client Secret` creados en Google Cloud Console.
2. En Google Cloud Console (**Credentials → OAuth 2.0 Client ID → Authorized redirect URIs**), agrega la Callback URL que muestra Supabase:
   `https://<TU-PROYECTO>.supabase.co/auth/v1/callback`
3. En Supabase (**Authentication → URL Configuration**):
   - **Site URL**: `http://localhost:5173` (o tu dominio en producción).
   - **Redirect URLs**: agrega `http://localhost:5173/**` y `https://<tu-dominio>/**`.

## 3. Variables de entorno del frontend

Copia `.env.example` a `.env` y completa:

```env
VITE_SUPABASE_URL=https://<TU-PROYECTO>.supabase.co
VITE_SUPABASE_ANON_KEY=<tu-anon-key>
```
