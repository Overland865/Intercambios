# Web Móvil de Intercambio de Regalos (Secret Santa)

* **Author:** Luis Y.
* **Date:** 2026-12-08

## Overview

Una aplicación web móvil en React (proyecto personal inspirado en `quientetoco.com`) para organizar sorteos de intercambio de regalos sin papelitos. Todos los usuarios (organizadores y participantes) inician sesión mediante correo/contraseña o Google OAuth en **Supabase**, sin jerarquías globales: cualquier cuenta puede crear sus propios eventos y ver los eventos activos en los que participa. Al crear un evento se define presupuesto, fecha/hora de vigencia del evento, si el organizador participa o no en el sorteo y la lista de participantes (mínimo 3 personas en total). Al crearse el evento, el sorteo aleatorio corre automáticamente en el servidor sin autoasignación ni exclusiones de parejas, y se genera un enlace único por participante (copiable o compartible por WhatsApp). Cada invitado inicia sesión, reclama su enlace (pasando de `pendiente` a `aceptado`), consulta a quién le tocó y registra su lista de deseos una sola vez (sin ediciones posteriores). Pasada la fecha/hora límite del evento, este expira y ya no se puede acceder ni desde el panel ni desde los enlaces.

## Analysis

### Arquitectura y seguridad con Supabase

1. **Sorteo y acceso encapsulados en servidor (Postgres RPCs):**
   - El frontend en React nunca ejecuta el sorteo ni lee directamente la columna `assigned_to_id` de otros participantes.
   - Al crear el evento, una función RPC de Postgres (`SECURITY DEFINER`) inserta el evento, los participantes y las asignaciones aleatorias en una sola transacción (garantizando `CHECK (assigned_to_id <> id)`, `UNIQUE (event_id, assigned_to_id)` y `UNIQUE (event_id, lower(trim(name)))`).
   - Si el organizador elige participar en el sorteo, su registro se crea ya vinculado a su `user_id` y en estado `aceptado`.
2. **Reclamación de enlace con login obligatorio:**
   - Todos los participantes inician sesión (Correo + Contraseña o Google OAuth en Supabase Auth).
   - Al abrir su enlace único (`/p/:token`) estando autenticados y confirmar su participación, el RPC vincula su `user_id` al espacio del sorteo y cambia el estado de `pendiente` a `aceptado`.
   - Invariantes en servidor: una misma cuenta no puede reclamar dos lugares del mismo evento (`UNIQUE (event_id, claimed_by_user_id)`), y una vez reclamado el lugar, ningún otro usuario (incluido el organizador) puede abrir esa asignación.
   - Los enlaces usan tokens de alta entropía (mínimo 128 bits) y nunca mutan estado con una petición `GET`, evitando que los bots de vista previa de WhatsApp (Open Graph) reclamen lugares o filtren nombres.
3. **Lista de deseos de un solo guardado (Opción B):**
   - Cada participante registra lo que quiere de regalo una única vez; tras guardar, el servidor bloquea nuevas escrituras sobre esa lista de deseos (`WHERE wishlist_submitted_at IS NULL`).
   - La interfaz debe mostrar una confirmación explícita antes de guardar ("Una vez guardada no podrás modificarla") y deshabilitar el botón durante el envío para evitar errores por doble toque en móvil.
4. **Ciclo de vida y vigencia por fecha/hora límite:**
   - La fecha/hora límite se guarda en UTC (`timestamptz`) y se valida siempre contra el reloj del servidor (`now() < event.expires_at`).
   - Mientras el evento esté vigente, los usuarios ven sus eventos activos en su panel y pueden entrar a reclamar su enlace, guardar su lista de deseos (si aún no lo hicieron) y consultar a quién les tocó y qué pidió esa persona.
   - Una vez superada la fecha/hora límite, el evento queda cerrado e inaccesible tanto desde el listado de eventos como desde los enlaces directos.
5. **Renombrar vs. Reemplazar un participante (solo organizador, antes de la fecha límite):**
   - **Renombrar (corrección de nombre):** actualiza el nombre y rota el token del enlace (invalidando el anterior), pero conserva la cuenta vinculada y la lista de deseos existente.
   - **Reemplazar (cuando una persona cancela):** borra todos los datos de la persona eliminada (desvincula su `user_id`, limpia su lista de deseos y marca de guardado, regresa el estado a `pendiente`) y genera un nuevo enlace para la persona sustituta, manteniendo intacto el resto del sorteo.
6. **UX móvil y riesgo operativo asumido:**
   - El botón de compartir por WhatsApp usa `wa.me/?text=...` con el nombre del destinatario prellenado para evitar enviar el enlace equivocado, y la vista del participante usa un toque explícito ("Toca para revelar") para evitar spoilers accidentales.
   - *Riesgo asumido:* si un invitado queda en estado `pendiente` hasta el final, nadie ocupó su lugar (el organizador puede detectar quién sigue `pendiente` en su panel y recordarle o reemplazarlo antes de la fecha límite). Además, el plan gratuito de Supabase pausa proyectos inactivos tras 7 días sin tráfico y se reactivan manualmente en un clic.

### Contradicciones resueltas

* **Privacidad del sorteo vs. Enlaces compartidos por el organizador:** Se resuelve exigiendo login a todos los participantes y vinculando cada lugar a una única cuenta (`claimed_by_user_id`), impidiendo que el organizador reclame otros lugares o vea `assigned_to_id`.
* **Estabilidad de la lista de deseos vs. Fecha límite única:** Al bloquear la lista de deseos tras su único guardado (Opción B), la fecha/hora del evento actúa de forma limpia como fecha de vigencia total del evento sin requerir dos fechas distintas.
* **Control de backend vs. Simplicidad de desarrollo:** Se opta por Supabase (Auth + Postgres + RPCs) en lugar de mantener una API Node + MongoDB Atlas aparte.

### Resultado Final Ideal

El organizador inicia sesión con Google o correo, crea su evento en menos de un minuto indicando presupuesto, fecha/hora límite y si participa o no, y envía cada enlace por WhatsApp viendo qué invitados están en `pendiente` o `aceptado`. Cada invitado entra con su cuenta, reclama su lugar, guarda su lista de deseos tras confirmar y consulta desde su panel de eventos activos a quién le tocó y qué pidió hasta que expire el evento.

## Goals vs. Non-Goals

* **In-Scope Goals:**
  * Aplicación web React + Vite + TypeScript optimizada para móvil.
  * Backend en **Supabase** (Postgres, Auth con Correo/Contraseña y Google OAuth, y funciones RPC en servidor).
  * Login obligatorio para todos los usuarios sin jerarquías globales, con panel de eventos activos (creados y aceptados).
  * Creación de eventos con presupuesto, fecha/hora de vigencia, opción de incluir o excluir al organizador y mínimo 3 participantes en total.
  * Sorteo automático en servidor garantizando que nadie se toque a sí mismo.
  * Enlace único por participante (copiable y compartible por WhatsApp) con estados `pendiente` / `aceptado`.
  * Lista de deseos de un solo guardado (Opción B) con confirmación previa.
  * Acciones del organizador mientras el evento siga vigente: **renombrar** (conserva datos y rota enlace) y **reemplazar** a un participante que canceló (borra todos sus datos, vuelve a `pendiente` y genera enlace nuevo).
  * Cierre total de acceso (panel y enlaces) al vencer la fecha/hora límite del evento.
* **Out-of-Scope Non-Goals:**
  * Aplicación nativa en React Native / tiendas móviles.
  * Backend propio separado (Node.js + MongoDB Atlas).
  * Acceso anónimo sin cuenta.
  * Límite máximo configurable de participantes / inscripción abierta previa al sorteo.
  * Exclusiones de parejas o restricciones personalizadas entre participantes.
  * Ediciones múltiples de la lista de deseos, frases motivadoras, chat anónimo o envío automático por API de WhatsApp/correo.

## Alternatives Weighed

* **React Native (app nativa / Expo):** *Rechazado por el autor.* Introduce fricción innecesaria frente a abrir enlaces desde el navegador móvil.
* **MongoDB Atlas + API Node.js propia:** *Rechazado por el autor.* Al ser solo base de datos, obligaba a construir y alojar un backend aparte para Auth, OAuth y reglas del sorteo.
* **Firebase (Auth + Firestore):** *Descartado.* Requería Cloud Functions en plan Blaze (tarjeta de crédito) para ejecutar el sorteo y las validaciones de forma segura en servidor.
* **Lista de deseos con 1 registro + 1 edición (Opción A):** *Rechazado por el autor.* Se eligió un único guardado sin ediciones posteriores (Opción B) para evitar cambios una vez que el regalador compra.
* **Límite opcional de participantes:** *Rechazado por el autor.* No encaja con el sorteo automático al momento de crear el evento.

## Key Decisions & Staging for Next Steps

* **Stack definido:** React + Vite + TypeScript (web móvil) + **Supabase** (Auth con Email/Contraseña y Google OAuth + Postgres con tablas protegidas por RLS y 4–5 RPCs `SECURITY DEFINER`).
* **Reglas de negocio cerradas para `/egm-draft`:**
  * Mínimo 3 participantes por evento; el organizador decide al crear el evento si participa o no.
  * Sorteo en servidor dentro de una transacción al crear el evento (sin autoasignación; sin exclusiones de parejas).
  * Login obligatorio para todos; reclamación explícita por enlace (`pendiente` → `aceptado`), máximo 1 lugar por cuenta en cada evento.
  * Lista de deseos: 1 solo guardado (Opción B) con confirmación en UI y validación atómica en BD.
  * Dos acciones diferenciadas para el organizador: **Renombrar** (conserva datos, rota enlace) y **Reemplazar** (limpia todos los datos de la persona cancelada, vuelve a `pendiente` y genera enlace nuevo).
  * Vigencia estricta: pasada la fecha/hora límite (`now() >= expires_at`), el evento deja de ser accesible tanto desde la web como desde el enlace.
