# Web Móvil de Intercambio de Regalos (Secret Santa)

*   **Author:** Luis Y.
*   **Status:** Draft
*   **Date:** 2026-12-08

--------------------------------------------------------------------------------

## Overview

Aplicación web móvil en React respaldada por Supabase para organizar sorteos de intercambio de regalos (tipo Secret Santa / papelitos) con cuentas individuales sin jerarquías globales. Cualquier usuario autenticado (con Correo/Contraseña o Google OAuth) puede crear eventos propios definiendo presupuesto, fecha/hora de vigencia, si participa o no en el sorteo y una lista de al menos 3 participantes. Al crear el evento, el servidor ejecuta el sorteo aleatorio automáticamente y genera un enlace único por invitado para compartir por WhatsApp o copiar. Cada participante inicia sesión para reclamar su enlace, ver a quién le tocó y registrar una única vez lo que quiere de regalo. Una vez superada la fecha/hora de vigencia, el evento se cierra por completo.

## The Problem

Organizar un intercambio de regalos entre amigos, familia o trabajo con papelitos físicos requiere juntar a todos en persona y no permite actualizar qué quiere cada quién; por otro lado, usar páginas existentes como `quientetoco.com` no da control sobre el flujo propio ni garantiza privacidad si el organizador concentra todos los enlaces sin autenticación de invitados.

Además, un sorteo por enlaces presenta tres fallos frecuentes:
1. **Exposición del secreto:** Si el sorteo se calcula en el navegador o no existe vinculación por cuenta, el organizador o cualquiera con el enlace puede espiar asignaciones ajenas.
2. **Cambios tardíos en la lista de deseos:** Si un participante modifica lo que quiere después de que su regalador ya compró el regalo, el regalador pierde tiempo y dinero.
3. **Bajas o errores de nombre:** Si el organizador escribe mal un nombre o alguien cancela su participación, rehacer todo el sorteo desde cero arruina las asignaciones que ya se entregaron.

Esta aplicación resuelve el problema mediante un sorteo ejecutado en servidor al crear el evento, enlaces individuales que se vinculan a cuentas autenticadas (pasando de `pendiente` a `aceptado`), una lista de deseos de un solo guardado con confirmación explícita, acciones diferenciadas para renombrar o reemplazar participantes antes de la fecha límite, y cierre automático del evento al vencer su vigencia.

## Goals

*   Permitir a cualquier usuario autenticado (Correo/Contraseña o Google OAuth) crear y administrar sus propios eventos de intercambio desde un teléfono, sin afectar ni interferir con eventos donde participa como invitado.
*   Garantizar sorteos aleatorios válidos en el servidor con un mínimo de 3 participantes, sin autoasignaciones y con opción explícita de incluir o excluir al organizador.
*   Proteger la privacidad de cada asignación vinculando cada enlace único a una sola cuenta autenticada (`pendiente` → `aceptado`), impidiendo que una misma cuenta reclame dos lugares del mismo evento o vea asignaciones de terceros.
*   Evitar cambios tardíos en la lista de deseos permitiendo un único guardado por participante con confirmación previa.
*   Permitir al organizador corregir nombres (conservando datos y rotando el enlace) o reemplazar a una persona que canceló (borrando sus datos, regresando el espacio a `pendiente` y rotando el enlace) sin repetir el sorteo completo.
*   Bloquear el acceso total al evento (tanto en el panel web como mediante enlaces) una vez superada la fecha/hora de vigencia definida.

## Non-Goals

*   Aplicación nativa en React Native o distribución en App Store / Play Store.
*   Backend independiente separado (por ejemplo Node.js + MongoDB Atlas).
*   Acceso anónimo de participantes sin inicio de sesión.
*   Límite máximo configurable de participantes o registro abierto previo al sorteo.
*   Reglas de exclusión de parejas o restricciones personalizadas entre participantes.
*   Ediciones múltiples de la lista de deseos, frases motivadoras, chat anónimo o envío automático de mensajes mediante APIs externas de WhatsApp o correo.
*   Agregar o eliminar participantes después de creado el evento (solo se permite renombrar o reemplazar un lugar existente).

## Open Questions

*   **Título del evento y formato del presupuesto:** Confirmar en el Technical Plan si cada evento lleva un campo `title` obligatorio (ej. "Intercambio Navidad 2026") para distinguir eventos en el panel y si `budget` se guarda como texto libre (ej. "$500 MXN").
*   **Pares recíprocos (`A ↔ B`):** Definir en el Technical Plan si el algoritmo de sorteo en Postgres usará ciclo único (Sattolo, sin pares mutuos cuando hay 4+ personas) o cualquier *derangement* aleatorio válido.

## Critical User Journeys (CUJs)

### CUJ 1: El organizador crea un evento y reparte enlaces

*   **Given:** Un usuario autenticado en la web móvil.
*   **When:** Crea un nuevo evento con presupuesto, fecha/hora de vigencia futura, indica si participa o no en el sorteo e ingresa los nombres de los participantes (total ≥ 3).
*   **Then:** El servidor ejecuta el sorteo en una transacción sin autoasignaciones, crea el evento, marca al organizador como `aceptado` si participa y muestra la lista de participantes con estado `pendiente` y botones para copiar o compartir el enlace único de cada uno por WhatsApp (sin mostrar a quién le tocó cada persona).

### CUJ 2: Un invitado reclama su enlace, ve su asignación y guarda su lista de deseos

*   **Given:** Un evento vigente (`now() < expires_at`) y un invitado que recibe su enlace único por WhatsApp.
*   **When:** El invitado abre el enlace, inicia sesión (con Google o Correo/Contraseña), confirma su participación, toca para revelar a quién le tocó y guarda su lista de deseos tras aceptar la confirmación de guardado único.
*   **Then:** Su espacio pasa de `pendiente` a `aceptado` vinculado a su cuenta, el evento aparece en su panel de eventos activos, su lista de deseos queda bloqueada permanentemente contra ediciones y puede consultar qué pidió su persona asignada (o ver un aviso claro si aún no la ha llenado).

### CUJ 3: El organizador corrige un nombre vs. reemplaza a alguien que canceló

*   **Given:** Un evento vigente en el panel del organizador.
*   **When:**
    *   *Caso Renombrar:* El organizador corrige el nombre de un participante por un error de escritura.
    *   *Caso Reemplazar:* El organizador reemplaza a un participante que canceló por una persona nueva.
*   **Then:**
    *   En *Renombrar*, el enlace anterior queda invalidado, se genera un enlace nuevo para compartir, y se conservan la cuenta vinculada y la lista de deseos actual.
    *   En *Reemplazar*, se borran la cuenta vinculada y la lista de deseos de la persona anterior, el espacio vuelve a `pendiente` y se genera un enlace nuevo para que la persona sustituta lo reclame y registre sus propios deseos.

### CUJ 4: Acceso tras vencer la fecha/hora límite del evento

*   **Given:** Un evento cuya fecha/hora de vigencia ya pasó (`now() >= expires_at`).
*   **When:** El organizador o cualquier participante (en estado `pendiente` o `aceptado`) intenta abrir el evento desde su panel o desde un enlace directo.
*   **Then:** El servidor rechaza el acceso y la interfaz informa que el evento ya finalizó, sin mostrar asignaciones ni permitir reclamar enlaces, editar nombres ni guardar listas de deseos.

--------------------------------------------------------------------------------

## Technical Plan (Architecture)

### Arquitectura general

La aplicación sigue una arquitectura **SPA móvil (React + Vite + TypeScript) + Supabase (Auth + Postgres)**. Para impedir que el navegador del organizador o de cualquier invitado consulte asignaciones ajenas desde las DevTools, el cliente nunca consulta ni escribe directamente sobre la tabla `participants`; toda la lógica sensible (sorteo, reclamación de enlaces, lectura de asignación, guardado único de deseos y expiración) se ejecuta dentro de funciones RPC en Postgres (`SECURITY DEFINER`).

```mermaid
flowchart TD
    User["Usuario móvil (React + Vite)"] -->|"Email/Pass o Google OAuth"| Auth["Supabase Auth"]
    User -->|"Llamadas RPC autenticadas (JWT)"| RPC["Postgres RPCs (SECURITY DEFINER)"]
    Auth -->|"auth.uid()"| RPC
    RPC -->|"Transacciones + validación now() < expires_at"| DB[("Postgres: events, participants")]
    User -->|"wa.me/?text=... (cliente)"| WA["WhatsApp (compartir enlace)"]
```

### Esquema de base de datos (Supabase / Postgres)

Se crean dos tablas en `public`, usando `uuid` como llave primaria, `timestamptz` en UTC para todas las fechas y `text` con restricciones `CHECK` en lugar de `varchar(n)`.

#### 1. `public.events`

| Columna | Tipo | Restricciones | Propósito |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador del evento |
| `creator_id` | `uuid` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` | Usuario creador/organizador |
| `title` | `text` | `NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 80)` | Nombre del evento (ej. "Navidad 2026") |
| `budget` | `text` | `NOT NULL CHECK (char_length(trim(budget)) BETWEEN 1 AND 60)` | Presupuesto en texto libre (ej. "$500 MXN") |
| `expires_at` | `timestamptz` | `NOT NULL CHECK (expires_at > created_at)` | Fecha y hora límite de vigencia (UTC) |
| `creator_participates` | `boolean` | `NOT NULL DEFAULT true` | Indica si el organizador entra al sorteo |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Fecha de creación |

*   **Índice:** `idx_events_creator_expires` en `(creator_id, expires_at)` para listar rápido los eventos activos creados por el usuario.

#### 2. `public.participants`

| Columna | Tipo | Restricciones | Propósito |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador del espacio en el sorteo |
| `event_id` | `uuid` | `NOT NULL REFERENCES public.events(id) ON DELETE CASCADE` | Evento al que pertenece |
| `display_name` | `text` | `NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 1 AND 60)` | Nombre visible del participante |
| `invite_token` | `text` | `NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(24), 'base64url')` | Token URL-safe de 192 bits para el enlace |
| `status` | `text` | `NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'aceptado'))` | Estado de la invitación |
| `claimed_by_user_id` | `uuid` | `REFERENCES auth.users(id) ON DELETE SET NULL` | Cuenta que reclamó este lugar |
| `claimed_at` | `timestamptz` | `NULL` | Momento en que aceptó la invitación |
| `assigned_to_id` | `uuid` | `REFERENCES public.participants(id)` | Persona asignada a recibir regalo |
| `wishlist` | `text` | `NULL CHECK (wishlist IS NULL OR char_length(trim(wishlist)) BETWEEN 1 AND 500)` | Descripción de lo que quiere de regalo |
| `wishlist_submitted_at` | `timestamptz` | `NULL` | Si no es `NULL`, la lista queda bloqueada |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Fecha de creación |

*   **Restricciones e índices de integridad:**
    *   `CHECK (assigned_to_id IS NULL OR assigned_to_id <> id)`: impide autoasignaciones en BD.
    *   `UNIQUE (event_id, assigned_to_id)`: garantiza biyección estricta (nadie recibe dos regalos).
    *   Índice único `uq_participants_event_name` en `(event_id, lower(trim(display_name)))`: impide nombres duplicados en un mismo evento.
    *   Índice único parcial `uq_participants_event_claimed_user` en `(event_id, claimed_by_user_id) WHERE claimed_by_user_id IS NOT NULL`: impide que una misma cuenta reclame dos lugares del mismo evento.
    *   Índices de consulta: `idx_participants_event_id` en `(event_id)` y `idx_participants_claimed_user` en `(claimed_by_user_id) WHERE claimed_by_user_id IS NOT NULL`.

### Modelo de seguridad (RLS y funciones RPC)

*   **RLS activado en `events` y `participants` sin políticas de acceso directo para `anon` ni para `authenticated` sobre `participants`.** Como RLS opera a nivel de fila y no de columna, bloquear la lectura directa de `participants` garantiza que el organizador jamás pueda consultar `assigned_to_id` ni la lista de deseos de terceros.
*   Todas las funciones RPC se declaran `SECURITY DEFINER`, fijan `SET search_path = ''`, revocan permisos a `PUBLIC`/`anon` y solo otorgan `EXECUTE` a `authenticated`. Cada RPC valida `(select auth.uid()) IS NOT NULL` y `now() < e.expires_at`.

#### Contrato de funciones RPC

1.  **`create_event_with_draw(p_title, p_budget, p_expires_at, p_creator_participates, p_creator_name, p_participant_names)`**
    *   Valida `p_expires_at > now()` y al menos 3 participantes únicos tras `trim`.
    *   En una sola transacción: inserta el evento, inserta los participantes (si `p_creator_participates = true`, el lugar del organizador nace como `aceptado` con `claimed_by_user_id = auth.uid()`), y ejecuta un **ciclo aleatorio único (Sattolo)** sobre los IDs generados (`ids[i] -> ids[(i % n) + 1]`). Esto garantiza sin reintentos que nadie se toque a sí mismo y evita pares mutuos `A ↔ B` en grupos de 3 o más personas.
    *   Devuelve `{ event_id }` (nunca devuelve `assigned_to_id`).
2.  **`list_my_active_events()`**
    *   Devuelve los eventos vigentes (`now() < expires_at`) donde el usuario es creador o tiene un lugar reclamado (`claimed_by_user_id = auth.uid()`), junto con indicadores de rol (`is_creator`, `my_participant_id`, `accepted_count`, `total_count`).
3.  **`get_organizer_event_detail(p_event_id)`**
    *   Verifica `creator_id = auth.uid()` y `now() < expires_at`.
    *   Devuelve metadatos del evento y la lista de participantes (`id`, `display_name`, `status`, `invite_token`, `is_creator_slot`), omitiendo explícitamente `assigned_to_id` y `wishlist`.
4.  **`get_invite_preview(p_token)`**
    *   Lectura sin efectos secundarios (segura frente a recargas o bots de previsualización de WhatsApp).
    *   Valida existencia del token y vigencia (`now() < expires_at`). Informa si el lugar está `pendiente`, ya fue `aceptado` por el usuario actual, o ya pertenece a otra cuenta (`ALREADY_CLAIMED`), junto con `event_title`, `budget`, `expires_at` y `display_name`.
5.  **`claim_invite(p_token)`**
    *   Mutación explícita al pulsar "Aceptar invitación".
    *   Actualiza atómicamente `WHERE invite_token = p_token AND status = 'pendiente' AND claimed_by_user_id IS NULL` verificando que el evento siga vigente y que el usuario no tenga otro lugar en el mismo evento.
6.  **`get_my_participation(p_event_id)`**
    *   Verifica `now() < expires_at` y `claimed_by_user_id = auth.uid()`.
    *   Devuelve datos del evento, el registro propio (`display_name`, `wishlist`, `wishlist_submitted_at`) y los datos del destinatario asignado (`assigned_name`, `assigned_wishlist`, `assigned_wishlist_submitted_at`) mediante un `JOIN` interno por `assigned_to_id`.
7.  **`submit_wishlist(p_event_id, p_wishlist)`**
    *   Valida `now() < expires_at` y longitud de texto (1–500 caracteres).
    *   Actualiza atómicamente `WHERE event_id = p_event_id AND claimed_by_user_id = auth.uid() AND wishlist_submitted_at IS NULL`. Si ya existe `wishlist_submitted_at`, devuelve error `WISHLIST_ALREADY_LOCKED` (protege contra doble toque en móvil).
8.  **`rename_participant(p_participant_id, p_new_name)`**
    *   Verifica `creator_id = auth.uid()` y `now() < expires_at`.
    *   Actualiza `display_name` y rota `invite_token` (invalidando el enlace previo), **conservando** `claimed_by_user_id`, `status`, `wishlist` y `wishlist_submitted_at`.
9.  **`replace_participant(p_participant_id, p_new_name)`**
    *   Verifica `creator_id = auth.uid()`, `now() < expires_at` y que el lugar no sea el del propio organizador.
    *   Actualiza `display_name`, borra `claimed_by_user_id`, `claimed_at`, `wishlist` y `wishlist_submitted_at`, regresa `status` a `'pendiente'` y rota `invite_token`. Mantiene intactas las referencias de `assigned_to_id` para no alterar el resto del sorteo.

### Arquitectura del frontend (React + Vite + TypeScript)

| Ruta | Acceso | Responsabilidad |
| :--- | :--- | :--- |
| `/login` | Pública | Login/registro con Correo + Contraseña y botón de Google OAuth. Conserva `?redirect=/p/:token` tras autenticarse (incluyendo redirección OAuth). |
| `/` | Autenticada | Panel "Mis Intercambios": muestra únicamente eventos vigentes (creados y aceptados) y botón para crear nuevo evento. |
| `/eventos/nuevo` | Autenticada | Formulario de creación: título, presupuesto, fecha/hora límite (convertida a UTC), toggle "¿Participas en el sorteo?" y lista dinámica de participantes (mínimo 3). |
| `/eventos/:eventId/admin` | Creador | Panel del organizador: lista de participantes con estado `pendiente`/`aceptado`, botón de WhatsApp (`wa.me/?text=...` con el nombre prellenado), botón de copiar enlace, y acciones **Renombrar** y **Reemplazar** (con diálogo de confirmación). Si el organizador participa, enlace directo a su vista de sorteo. |
| `/p/:token` | Autenticada | Vista de invitación: redirige a `/login?redirect=/p/:token` si no hay sesión. Llama a `get_invite_preview` y muestra botón explícito "Aceptar invitación" (`claim_invite`). Si ya está reclamado por el usuario actual, redirige a `/eventos/:eventId/participar`. |
| `/eventos/:eventId/participar` | Participante | Vista individual: muestra presupuesto y fecha límite, tarjeta con botón "Toca para revelar" (nombre de la persona asignada y su lista de deseos o estado vacío), y formulario de lista de deseos propia con modal de confirmación antes del guardado único permanente. |

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Seguridad y privacidad:** Tokens de invitación de 192 bits generados en Postgres (`gen_random_bytes(24)`); sin exposición de `assigned_to_id` al cliente del organizador; `<meta og:title>` y `<meta og:description>` genéricos en `index.html` para que las previsualizaciones de WhatsApp no filtren nombres; expiración validada estrictamente contra el reloj del servidor (`now()`).
*   **Experiencia móvil:** Diseño *mobile-first* de una sola columna (360px–430px), máximo una llamada RPC por pantalla y botones bloqueados durante envío para evitar dobles pulsaciones.
*   **Operación (Supabase Free Tier):** El plan gratuito pausa la base de datos tras 7 días consecutivos sin tráfico y requiere reactivación manual en un clic desde el panel de Supabase; es un compromiso aceptado para este proyecto personal.

--------------------------------------------------------------------------------

## Alternatives Considered

### Alternativa A: Aplicación móvil nativa con React Native (o Expo)

*   **Pros:** Acceso directo a APIs nativas del teléfono (hoja de compartir nativa, notificaciones push) e ícono instalado en la pantalla de inicio.
*   **Cons:** Obliga a cada invitado a descargar una app solo para participar en un intercambio ocasional; suma complejidad de compilación, publicación en App Store / Play Store y configuración de *deep links* para abrir enlaces de WhatsApp.
*   **Reason for Rejection:** Rechazado por el autor: el flujo central consiste en compartir un enlace para abrirlo de inmediato desde el navegador del teléfono, por lo que una web móvil en React elimina la fricción de instalación y mantenimiento.

### Alternativa B: MongoDB Atlas con API backend propia (Node.js / Express)

*   **Pros:** Control total sobre el servidor, sin pausa automática tras 7 días de inactividad (la capa M0 de Atlas pausa tras 60 días sin conexiones) y práctica directa con stack MERN.
*   **Cons:** MongoDB Atlas es únicamente base de datos; obliga a desarrollar, configurar y desplegar un servidor backend separado para gestionar sesiones/JWT, Google OAuth, validación de contraseñas, transacciones del sorteo y control de acceso.
*   **Reason for Rejection:** Rechazado por el autor: se eligió Supabase para evitar construir y mantener un backend aparte cuando Auth + Postgres + RPCs resuelven todo en un solo servicio.

### Alternativa C: Firebase (Auth + Firestore)

*   **Pros:** Autenticación con Google y correo sencilla, capa gratuita sin pausa semanal para Firestore y ecosistema conocido en frontend.
*   **Cons:** Ejecutar el sorteo oculto al organizador, cruzar la lectura de la lista de deseos de la persona asignada y validar la expiración con reloj de servidor requiere Cloud Functions, lo cual exige activar el plan de pago Blaze con tarjeta de crédito. Sin Cloud Functions, las reglas de seguridad de Firestore no protegen adecuadamente las asignaciones sin filtrar datos.
*   **Reason for Rejection:** Descartado por requerir plan Blaze con tarjeta para ejecutar lógica segura en servidor, mientras que las RPCs de Postgres en Supabase están incluidas sin costo en la capa gratuita.

### Alternativa D: Lista de deseos con 1 registro inicial + 1 edición posterior (Opción A)

*   **Pros:** Permite corregir errores de dedo o tallas después del primer guardado antes de bloquear la lista.
*   **Cons:** Abre la posibilidad de que un participante cambie su petición después de que su regalador ya vio la primera versión y compró el regalo.
*   **Reason for Rejection:** Rechazado por el autor: se eligió un único guardado sin ediciones posteriores (Opción B) acompañado de una confirmación explícita en pantalla para garantizar estabilidad al regalador.

### Alternativa E: Límite máximo configurable de participantes / inscripción abierta antes del sorteo

*   **Pros:** Permite crear un evento sin conocer de antemano a todos los invitados y cerrarlo al llenar el cupo.
*   **Cons:** Contradice el sorteo automático al crear el evento y obliga a un flujo en dos fases (primero inscripción, luego disparo manual o programado del sorteo), complicando el MVP.
*   **Reason for Rejection:** Rechazado por el autor: el organizador ingresa los participantes al crear el evento (con opción de incluirse o no) y el sorteo ocurre automáticamente en ese momento.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

### Target Files to Create/Modify

#### Configuración del proyecto y entorno

1.  **`./package.json`** (Create)
    *   **Type / Scope:** Configuración de dependencias y scripts npm.
    *   **Proposed Changes:** Declarar dependencias de ejecución (`react`, `react-dom`, `react-router-dom`, `@supabase/supabase-js`, `lucide-react`) y de desarrollo (`vite`, `@vitejs/plugin-react`, `typescript`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@testing-library/react`, `jsdom`, `eslint`), con scripts `dev`, `build`, `lint` y `test`.
2.  **`./tsconfig.json`, `./tsconfig.app.json`, `./tsconfig.node.json`** (Create)
    *   **Type / Scope:** Configuración de TypeScript.
    *   **Proposed Changes:** Activar modo estricto (`strict: true`, `noUnusedLocals`, `noUnusedParameters`) para el código de React y la configuración de Vite.
3.  **`./vite.config.ts`** (Create)
    *   **Type / Scope:** Configuración de build y pruebas.
    *   **Proposed Changes:** Registrar plugins de React y Tailwind CSS v4, y configurar el entorno `jsdom` de Vitest.
4.  **`./index.html`** (Create)
    *   **Type / Scope:** Documento HTML raíz.
    *   **Proposed Changes:** Configurar viewport móvil, idioma `es`, título genérico y etiquetas `<meta property="og:title">` / `<meta property="og:description">` neutras para que las vistas previas de WhatsApp no expongan datos de eventos ni participantes.
5.  **`./.env.example` y `./.gitignore`** (Create)
    *   **Type / Scope:** Variables de entorno y control de versiones.
    *   **Proposed Changes:** Documentar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `.env.example`; excluir `.env`, `node_modules` y `dist` en `.gitignore`.

#### Base de datos y migraciones de Supabase

6.  **`./supabase/migrations/20261208000001_initial_schema.sql`** (Create)
    *   **Type / Scope:** Migración SQL (tablas, índices y RLS).
    *   **Proposed Changes:** Habilitar `pgcrypto`, crear `public.events` y `public.participants` con todas las restricciones `CHECK` y `UNIQUE` definidas en el Technical Plan, crear los índices de búsqueda y activar RLS en ambas tablas sin políticas de acceso directo para `anon` ni lectura/escritura directa en `participants` para `authenticated`.
7.  **`./supabase/migrations/20261208000002_rpc_functions.sql`** (Create)
    *   **Type / Scope:** Migración SQL (funciones RPC de negocio).
    *   **Proposed Changes:** Definir las 9 funciones `SECURITY DEFINER` con `SET search_path = ''` y permisos exclusivos para `authenticated`: `create_event_with_draw` (sorteo en ciclo Sattolo dentro de una transacción), `list_my_active_events`, `get_organizer_event_detail`, `get_invite_preview`, `claim_invite`, `get_my_participation`, `submit_wishlist`, `rename_participant` y `replace_participant`.
8.  **`./supabase/README.md`** (Create)
    *   **Type / Scope:** Guía operativa de configuración.
    *   **Proposed Changes:** Documentar paso a paso cómo aplicar las migraciones en Supabase, configurar Google OAuth (Client ID/Secret en Google Cloud Console y Callback URL en Supabase Auth) y registrar las URLs de redirección permitidas para local y producción.

#### Infraestructura de frontend (`src/`)

9.  **`./src/main.tsx` y `./src/index.css`** (Create)
    *   **Type / Scope:** Arranque de la app y estilos base.
    *   **Proposed Changes:** Montar la app envuelta en `BrowserRouter` y `AuthProvider`; importar Tailwind y definir estilos base *mobile-first*.
10. **`./src/lib/supabase.ts`** (Create)
    *   **Type / Scope:** Cliente Supabase.
    *   **Proposed Changes:** Inicializar el cliente único de `@supabase/supabase-js` validando que existan `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
11. **`./src/lib/types.ts`** (Create)
    *   **Type / Scope:** Tipos TypeScript de dominio.
    *   **Proposed Changes:** Definir interfaces para eventos activos, detalle de organizador, vista previa de invitación, vista de participante y códigos de error esperados (`EVENT_EXPIRED`, `ALREADY_CLAIMED`, `ALREADY_IN_EVENT`, `WISHLIST_ALREADY_LOCKED`, `DUPLICATE_NAME`).
12. **`./src/lib/api.ts`** (Create)
    *   **Type / Scope:** Capa de acceso a RPCs.
    *   **Proposed Changes:** Encapsular las 9 llamadas a `supabase.rpc(...)` con tipado estricto y traducción de códigos de error de Postgres a mensajes claros en español para la interfaz.
13. **`./src/lib/whatsapp.ts`** (Create)
    *   **Type / Scope:** Utilidad de enlaces compartibles.
    *   **Proposed Changes:** Construir la URL absoluta del participante (`/p/:token`) y el enlace `https://wa.me/?text=...` con un mensaje prellenado que incluya el nombre del destinatario y el título del evento.
14. **`./src/context/AuthContext.tsx`** (Create)
    *   **Type / Scope:** Estado global de autenticación.
    *   **Proposed Changes:** Suscribirse a `supabase.auth.onAuthStateChange`, exponer `user`, `loading`, `signInWithEmail`, `signUpWithEmail`, `signInWithGoogle(redirectPath)` y `signOut`, preservando la ruta de destino en `sessionStorage` para sobrevivir al regreso desde Google OAuth.
15. **`./src/components/ProtectedRoute.tsx`** (Create)
    *   **Type / Scope:** Guardia de rutas autenticadas.
    *   **Proposed Changes:** Mostrar indicador de carga mientras se resuelve la sesión y redirigir a `/login?redirect=<ruta_codificada>` si no hay usuario autenticado.
16. **`./src/components/Layout.tsx` y `./src/components/ConfirmDialog.tsx`** (Create)
    *   **Type / Scope:** Componentes compartidos de UI móvil.
    *   **Proposed Changes:** `Layout` provee barra superior con acceso al inicio y cierre de sesión dentro de un contenedor centrado de una columna (`max-w-md`). `ConfirmDialog` provee un modal reutilizable para confirmar acciones irreversibles (guardado único de lista de deseos y reemplazo de participante).

#### Páginas y enrutamiento (`src/pages/` y `src/App.tsx`)

17. **`./src/pages/LoginPage.tsx`** (Create)
    *   **Type / Scope:** Pantalla de autenticación (`/login`).
    *   **Proposed Changes:** Formulario con cambio entre Iniciar Sesión / Registrarse (Correo y Contraseña), botón de Google OAuth, manejo de errores legibles y redirección automática al destino guardado (`?redirect` o `/`).
18. **`./src/pages/DashboardPage.tsx`** (Create)
    *   **Type / Scope:** Panel principal (`/`).
    *   **Proposed Changes:** Llamar a `list_my_active_events()`, mostrar únicamente eventos vigentes con etiquetas de rol ("Organizador" / "Participante") y contador de aceptados, estado vacío cuando no hay eventos activos y botón principal para ir a `/eventos/nuevo`.
19. **`./src/pages/CreateEventPage.tsx`** (Create)
    *   **Type / Scope:** Creación de evento (`/eventos/nuevo`).
    *   **Proposed Changes:** Formulario con título, presupuesto, selector local de fecha/hora límite (validado en futuro y convertido a UTC ISO), interruptor "¿Participas en el sorteo?" (con campo para el nombre del organizador cuando está activo) y lista dinámica de participantes (mínimo 3 en total, validación de nombres vacíos o repetidos). Al enviar llama a `create_event_with_draw` y navega a `/eventos/:eventId/admin`.
20. **`./src/pages/OrganizerEventPage.tsx`** (Create)
    *   **Type / Scope:** Gestión del evento (`/eventos/:eventId/admin`).
    *   **Proposed Changes:** Llamar a `get_organizer_event_detail`, mostrar datos del evento y lista de participantes con estado `pendiente`/`aceptado`, botones de copiar enlace y compartir por WhatsApp (con marca visual local "Compartido"), controles para **Renombrar** y **Reemplazar** (este último protegido por `ConfirmDialog` advirtiendo el borrado de datos del usuario cancelado), y acceso directo a `/eventos/:eventId/participar` si el organizador participa.
21. **`./src/pages/InviteClaimPage.tsx`** (Create)
    *   **Type / Scope:** Reclamación de invitación (`/p/:token`).
    *   **Proposed Changes:** Llamar a `get_invite_preview` sin mutar estado; redirigir si el usuario ya reclamó ese lugar; mostrar mensaje claro si el evento expiró o si el enlace ya fue reclamado por otra cuenta; y mostrar botón explícito "Aceptar invitación" que invoca `claim_invite` y redirige a `/eventos/:eventId/participar`.
22. **`./src/pages/ParticipantEventPage.tsx`** (Create)
    *   **Type / Scope:** Vista individual del sorteo (`/eventos/:eventId/participar`).
    *   **Proposed Changes:** Llamar a `get_my_participation`, mostrar presupuesto y fecha límite, tarjeta con botón "Toca para revelar" para mostrar el nombre y la lista de deseos de la persona asignada (o aviso si aún no la registra), y formulario de lista de deseos propia con confirmación previa mediante `ConfirmDialog` (pasando a modo solo lectura bloqueado tras guardar).
23. **`./src/App.tsx`** (Create)
    *   **Type / Scope:** Definición de rutas.
    *   **Proposed Changes:** Configurar las 6 rutas con `ProtectedRoute` en todas excepto `/login` y redirección por defecto a `/`.

#### Pruebas automatizadas y verificación SQL

24. **`./src/lib/__tests__/whatsapp.test.ts`** (Create)
    *   **Type / Scope:** Pruebas unitarias.
    *   **Proposed Changes:** Validar la construcción de URLs `/p/:token` y el correcto codificado de caracteres especiales (acentos, espacios) en enlaces `wa.me`.
25. **`./src/pages/__tests__/CreateEventPage.test.tsx`** (Create)
    *   **Type / Scope:** Pruebas de componente.
    *   **Proposed Changes:** Verificar validación de mínimo 3 participantes (con y sin organizador incluido), rechazo de nombres duplicados y validación de fecha límite futura.
26. **`./src/pages/__tests__/ParticipantEventPage.test.tsx`** (Create)
    *   **Type / Scope:** Pruebas de componente.
    *   **Proposed Changes:** Verificar que la persona asignada inicia oculta hasta pulsar "Toca para revelar", que guardar la lista de deseos exige confirmación en modal y que el formulario queda bloqueado tras el único guardado.
27. **`./supabase/tests/rpc_verification.sql`** (Create)
    *   **Type / Scope:** Script de verificación de BD y seguridad.
    *   **Proposed Changes:** Validar en Postgres que el sorteo nunca produce autoasignaciones ni destinos repetidos, que un usuario no puede reclamar dos lugares del mismo evento, que `submit_wishlist` rechaza un segundo envío, que `rename_participant` conserva la lista mientras `replace_participant` la borra y regresa a `pendiente`, y que todas las RPCs rechazan acceso cuando `now() >= expires_at`.

### Verification Plan

*   **Compilation / Build:** `npm run build` (TypeScript `tsc -b` + bundle de producción Vite sin errores).
*   **Unit & Component Tests:** `npm test` (Vitest ejecutando pruebas de `whatsapp.test.ts`, `CreateEventPage.test.tsx` y `ParticipantEventPage.test.tsx`).
*   **Static Analysis & Linting:** `npm run lint` (ESLint con reglas de React Hooks y TypeScript sin errores).
*   **Database & Security Verification:** Ejecutar `./supabase/tests/rpc_verification.sql` en el proyecto Supabase y verificar mediante DevTools (pestaña Network) que una consulta directa `SELECT` a `public.participants` con el JWT del organizador devuelve 0 filas / permiso denegado.
*   **Manual E2E (Mobile Viewport):** Probar en viewport móvil (390px) el flujo completo con 3 cuentas reales (incluyendo al menos una con Google OAuth): creación de evento, redirección de `/p/:token` pasando por login, reclamación `pendiente` → `aceptado`, guardado único de wishlist, renombrado vs. reemplazo y bloqueo total al expirar `expires_at`.

--------------------------------------------------------------------------------

*Drafted with EGM*
