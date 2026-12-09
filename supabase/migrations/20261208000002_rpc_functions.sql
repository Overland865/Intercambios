-- 20261208000002_rpc_functions.sql
-- Funciones RPC SECURITY DEFINER con validación estricta de sesión, vigencia y privacidad.

-- 1. Crear evento y ejecutar sorteo aleatorio (ciclo único Sattolo) en una sola transacción.
CREATE OR REPLACE FUNCTION public.create_event_with_draw(
  p_title text,
  p_budget text,
  p_expires_at timestamptz,
  p_creator_participates boolean,
  p_creator_name text,
  p_participant_names text[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_event_id uuid;
  v_all_names text[] := ARRAY[]::text[];
  v_name text;
  v_clean text;
  v_ids uuid[] := ARRAY[]::uuid[];
  v_shuffled uuid[];
  v_new_id uuid;
  v_count int;
  v_i int;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  IF p_expires_at IS NULL OR p_expires_at <= now() THEN
    RAISE EXCEPTION 'INVALID_EXPIRES_AT';
  END IF;

  IF trim(coalesce(p_title, '')) = '' THEN
    RAISE EXCEPTION 'INVALID_TITLE';
  END IF;

  IF trim(coalesce(p_budget, '')) = '' THEN
    RAISE EXCEPTION 'INVALID_BUDGET';
  END IF;

  IF p_creator_participates THEN
    v_clean := trim(coalesce(p_creator_name, ''));
    IF v_clean = '' THEN
      RAISE EXCEPTION 'CREATOR_NAME_REQUIRED';
    END IF;
    v_all_names := array_append(v_all_names, v_clean);
  END IF;

  IF p_participant_names IS NOT NULL THEN
    FOREACH v_name IN ARRAY p_participant_names LOOP
      v_clean := trim(coalesce(v_name, ''));
      IF v_clean <> '' THEN
        v_all_names := array_append(v_all_names, v_clean);
      END IF;
    END LOOP;
  END IF;

  v_count := coalesce(array_length(v_all_names, 1), 0);
  IF v_count < 3 THEN
    RAISE EXCEPTION 'MIN_PARTICIPANTS';
  END IF;

  IF (SELECT count(DISTINCT lower(n)) FROM unnest(v_all_names) AS n) <> v_count THEN
    RAISE EXCEPTION 'DUPLICATE_NAME';
  END IF;

  INSERT INTO public.events (creator_id, title, budget, expires_at, creator_participates)
  VALUES (v_uid, trim(p_title), trim(p_budget), p_expires_at, p_creator_participates)
  RETURNING id INTO v_event_id;

  FOR v_i IN 1..v_count LOOP
    IF v_i = 1 AND p_creator_participates THEN
      INSERT INTO public.participants (event_id, display_name, status, claimed_by_user_id, claimed_at)
      VALUES (v_event_id, v_all_names[v_i], 'aceptado', v_uid, now())
      RETURNING id INTO v_new_id;
    ELSE
      INSERT INTO public.participants (event_id, display_name)
      VALUES (v_event_id, v_all_names[v_i])
      RETURNING id INTO v_new_id;
    END IF;
    v_ids := array_append(v_ids, v_new_id);
  END LOOP;

  -- Ciclo aleatorio único: garantiza cero autoasignaciones y cero pares mutuos A <-> B.
  SELECT array_agg(id ORDER BY random())
  INTO v_shuffled
  FROM unnest(v_ids) AS id;

  FOR v_i IN 1..v_count LOOP
    UPDATE public.participants
    SET assigned_to_id = v_shuffled[(v_i % v_count) + 1]
    WHERE id = v_shuffled[v_i];
  END LOOP;

  RETURN v_event_id;
END;
$$;

-- 2. Listar eventos vigentes del usuario (creados o aceptados).
CREATE OR REPLACE FUNCTION public.list_my_active_events()
RETURNS TABLE (
  id uuid,
  title text,
  budget text,
  expires_at timestamptz,
  is_creator boolean,
  is_participant boolean,
  has_submitted_wishlist boolean,
  accepted_count bigint,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  RETURN QUERY
  SELECT
    e.id,
    e.title,
    e.budget,
    e.expires_at,
    (e.creator_id = v_uid) AS is_creator,
    (my_p.id IS NOT NULL) AS is_participant,
    (my_p.wishlist_submitted_at IS NOT NULL) AS has_submitted_wishlist,
    count(p.id) FILTER (WHERE p.status = 'aceptado') AS accepted_count,
    count(p.id) AS total_count
  FROM public.events e
  JOIN public.participants p ON p.event_id = e.id
  LEFT JOIN public.participants my_p
    ON my_p.event_id = e.id AND my_p.claimed_by_user_id = v_uid
  WHERE e.expires_at > now()
    AND (e.creator_id = v_uid OR my_p.id IS NOT NULL)
  GROUP BY e.id, my_p.id, my_p.wishlist_submitted_at
  ORDER BY e.expires_at ASC;
END;
$$;

-- 3. Detalle del evento para el organizador (sin assigned_to_id ni wishlists).
CREATE OR REPLACE FUNCTION public.get_organizer_event_detail(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_event public.events%ROWTYPE;
  v_participants jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  SELECT * INTO v_event
  FROM public.events
  WHERE id = p_event_id AND creator_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND';
  END IF;

  IF v_event.expires_at <= now() THEN
    RAISE EXCEPTION 'EVENT_EXPIRED';
  END IF;

  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'display_name', p.display_name,
      'status', p.status,
      'invite_token', p.invite_token,
      'is_creator_slot', (p.claimed_by_user_id = v_uid)
    )
    ORDER BY p.created_at ASC, p.display_name ASC
  ), '[]'::jsonb)
  INTO v_participants
  FROM public.participants p
  WHERE p.event_id = v_event.id;

  RETURN jsonb_build_object(
    'id', v_event.id,
    'title', v_event.title,
    'budget', v_event.budget,
    'expires_at', v_event.expires_at,
    'creator_participates', v_event.creator_participates,
    'participants', v_participants
  );
END;
$$;

-- 4. Vista previa de invitación (solo lectura, segura contra bots de WhatsApp).
CREATE OR REPLACE FUNCTION public.get_invite_preview(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_p public.participants%ROWTYPE;
  v_event public.events%ROWTYPE;
  v_already_in_event boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  SELECT * INTO v_p
  FROM public.participants
  WHERE invite_token = p_token;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_TOKEN';
  END IF;

  SELECT * INTO v_event
  FROM public.events
  WHERE id = v_p.event_id;

  IF v_event.expires_at <= now() THEN
    RAISE EXCEPTION 'EVENT_EXPIRED';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.participants
    WHERE event_id = v_event.id AND claimed_by_user_id = v_uid
  ) INTO v_already_in_event;

  RETURN jsonb_build_object(
    'event_id', v_event.id,
    'event_title', v_event.title,
    'budget', v_event.budget,
    'expires_at', v_event.expires_at,
    'display_name', v_p.display_name,
    'status', v_p.status,
    'is_claimed_by_me', (v_p.claimed_by_user_id = v_uid),
    'is_claimed_by_other', (v_p.claimed_by_user_id IS NOT NULL AND v_p.claimed_by_user_id <> v_uid),
    'already_in_event', v_already_in_event
  );
END;
$$;

-- 5. Reclamar invitación explícitamente (pendiente -> aceptado).
CREATE OR REPLACE FUNCTION public.claim_invite(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_p public.participants%ROWTYPE;
  v_event public.events%ROWTYPE;
  v_updated uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  SELECT * INTO v_p
  FROM public.participants
  WHERE invite_token = p_token;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_TOKEN';
  END IF;

  SELECT * INTO v_event
  FROM public.events
  WHERE id = v_p.event_id;

  IF v_event.expires_at <= now() THEN
    RAISE EXCEPTION 'EVENT_EXPIRED';
  END IF;

  IF v_p.claimed_by_user_id = v_uid THEN
    RETURN v_event.id;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.participants
    WHERE event_id = v_event.id AND claimed_by_user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'ALREADY_IN_EVENT';
  END IF;

  UPDATE public.participants
  SET status = 'aceptado',
      claimed_by_user_id = v_uid,
      claimed_at = now()
  WHERE id = v_p.id
    AND status = 'pendiente'
    AND claimed_by_user_id IS NULL
  RETURNING event_id INTO v_updated;

  IF v_updated IS NULL THEN
    RAISE EXCEPTION 'ALREADY_CLAIMED';
  END IF;

  RETURN v_updated;
END;
$$;

-- 6. Consultar mi participación y a quién me tocó regalar.
CREATE OR REPLACE FUNCTION public.get_my_participation(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_event public.events%ROWTYPE;
  v_me public.participants%ROWTYPE;
  v_target public.participants%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  SELECT * INTO v_event
  FROM public.events
  WHERE id = p_event_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND';
  END IF;

  IF v_event.expires_at <= now() THEN
    RAISE EXCEPTION 'EVENT_EXPIRED';
  END IF;

  SELECT * INTO v_me
  FROM public.participants
  WHERE event_id = p_event_id AND claimed_by_user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_A_PARTICIPANT';
  END IF;

  SELECT * INTO v_target
  FROM public.participants
  WHERE id = v_me.assigned_to_id;

  RETURN jsonb_build_object(
    'event_id', v_event.id,
    'title', v_event.title,
    'budget', v_event.budget,
    'expires_at', v_event.expires_at,
    'is_creator', (v_event.creator_id = v_uid),
    'my_name', v_me.display_name,
    'my_wishlist', v_me.wishlist,
    'my_wishlist_submitted_at', v_me.wishlist_submitted_at,
    'assigned_name', v_target.display_name,
    'assigned_wishlist', v_target.wishlist,
    'assigned_wishlist_submitted_at', v_target.wishlist_submitted_at
  );
END;
$$;

-- 7. Guardar lista de deseos una sola vez (atómico, sin ediciones posteriores).
CREATE OR REPLACE FUNCTION public.submit_wishlist(p_event_id uuid, p_wishlist text)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_clean text := trim(coalesce(p_wishlist, ''));
  v_expires_at timestamptz;
  v_submitted_at timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  IF char_length(v_clean) < 1 OR char_length(v_clean) > 500 THEN
    RAISE EXCEPTION 'INVALID_WISHLIST';
  END IF;

  SELECT expires_at INTO v_expires_at
  FROM public.events
  WHERE id = p_event_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND';
  END IF;

  IF v_expires_at <= now() THEN
    RAISE EXCEPTION 'EVENT_EXPIRED';
  END IF;

  UPDATE public.participants
  SET wishlist = v_clean,
      wishlist_submitted_at = now()
  WHERE event_id = p_event_id
    AND claimed_by_user_id = v_uid
    AND wishlist_submitted_at IS NULL
  RETURNING wishlist_submitted_at INTO v_submitted_at;

  IF v_submitted_at IS NULL THEN
    RAISE EXCEPTION 'WISHLIST_ALREADY_LOCKED';
  END IF;

  RETURN v_submitted_at;
END;
$$;

-- 8. Renombrar participante (conserva cuenta y lista de deseos, rota el enlace).
CREATE OR REPLACE FUNCTION public.rename_participant(p_participant_id uuid, p_new_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_clean text := trim(coalesce(p_new_name, ''));
  v_event public.events%ROWTYPE;
  v_new_token text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  IF char_length(v_clean) < 1 OR char_length(v_clean) > 60 THEN
    RAISE EXCEPTION 'INVALID_NAME';
  END IF;

  SELECT e.* INTO v_event
  FROM public.participants p
  JOIN public.events e ON e.id = p.event_id
  WHERE p.id = p_participant_id AND e.creator_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND';
  END IF;

  IF v_event.expires_at <= now() THEN
    RAISE EXCEPTION 'EVENT_EXPIRED';
  END IF;

  BEGIN
    UPDATE public.participants
    SET display_name = v_clean,
        invite_token = encode(extensions.gen_random_bytes(24), 'hex')
    WHERE id = p_participant_id
    RETURNING invite_token INTO v_new_token;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'DUPLICATE_NAME';
  END;

  RETURN v_new_token;
END;
$$;

-- 9. Reemplazar participante que canceló (borra datos previos, vuelve a pendiente, rota enlace).
CREATE OR REPLACE FUNCTION public.replace_participant(p_participant_id uuid, p_new_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_clean text := trim(coalesce(p_new_name, ''));
  v_expires_at timestamptz;
  v_claimed uuid;
  v_new_token text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  IF char_length(v_clean) < 1 OR char_length(v_clean) > 60 THEN
    RAISE EXCEPTION 'INVALID_NAME';
  END IF;

  SELECT e.expires_at, p.claimed_by_user_id INTO v_expires_at, v_claimed
  FROM public.participants p
  JOIN public.events e ON e.id = p.event_id
  WHERE p.id = p_participant_id AND e.creator_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND';
  END IF;

  IF v_expires_at <= now() THEN
    RAISE EXCEPTION 'EVENT_EXPIRED';
  END IF;

  IF v_claimed = v_uid THEN
    RAISE EXCEPTION 'CANNOT_REPLACE_CREATOR';
  END IF;

  BEGIN
    UPDATE public.participants
    SET display_name = v_clean,
        status = 'pendiente',
        claimed_by_user_id = NULL,
        claimed_at = NULL,
        wishlist = NULL,
        wishlist_submitted_at = NULL,
        invite_token = encode(extensions.gen_random_bytes(24), 'hex')
    WHERE id = p_participant_id
    RETURNING invite_token INTO v_new_token;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'DUPLICATE_NAME';
  END;

  RETURN v_new_token;
END;
$$;

-- Permisos: solo usuarios autenticados pueden ejecutar las RPCs.
REVOKE ALL ON FUNCTION public.create_event_with_draw(text, text, timestamptz, boolean, text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_event_with_draw(text, text, timestamptz, boolean, text, text[]) TO authenticated;

REVOKE ALL ON FUNCTION public.list_my_active_events() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_my_active_events() TO authenticated;

REVOKE ALL ON FUNCTION public.get_organizer_event_detail(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_organizer_event_detail(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.get_invite_preview(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_invite_preview(text) TO authenticated;

REVOKE ALL ON FUNCTION public.claim_invite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_invite(text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_my_participation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_participation(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.submit_wishlist(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_wishlist(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.rename_participant(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rename_participant(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.replace_participant(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_participant(uuid, text) TO authenticated;
