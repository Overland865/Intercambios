-- 20261208000001_initial_schema.sql
-- Esquema base para Intercambio de Regalos (Secret Santa) en Supabase.

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 80),
  budget text NOT NULL CHECK (char_length(trim(budget)) BETWEEN 1 AND 60),
  expires_at timestamptz NOT NULL,
  creator_participates boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT events_expires_after_creation CHECK (expires_at > created_at)
);

CREATE INDEX idx_events_creator_expires
  ON public.events (creator_id, expires_at);

CREATE TABLE public.participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 1 AND 60),
  invite_token text NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(24), 'hex'),
  status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'aceptado')),
  claimed_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  claimed_at timestamptz,
  assigned_to_id uuid REFERENCES public.participants(id),
  wishlist text CHECK (wishlist IS NULL OR char_length(trim(wishlist)) BETWEEN 1 AND 500),
  wishlist_submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT participants_no_self_assignment CHECK (assigned_to_id IS NULL OR assigned_to_id <> id),
  CONSTRAINT participants_unique_assignment_per_event UNIQUE (event_id, assigned_to_id)
);

CREATE UNIQUE INDEX uq_participants_event_name
  ON public.participants (event_id, lower(trim(display_name)));

CREATE UNIQUE INDEX uq_participants_event_claimed_user
  ON public.participants (event_id, claimed_by_user_id)
  WHERE claimed_by_user_id IS NOT NULL;

CREATE INDEX idx_participants_event_id
  ON public.participants (event_id);

CREATE INDEX idx_participants_claimed_user
  ON public.participants (claimed_by_user_id)
  WHERE claimed_by_user_id IS NOT NULL;

-- Bloquear acceso directo a tablas: toda lectura/escritura pasa por RPCs SECURITY DEFINER
-- para impedir que el organizador lea assigned_to_id o wishlists ajenas via PostgREST.
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
