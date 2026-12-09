-- 20261209000004_organizer_wishlist_status.sql
-- Agrega has_wishlist (booleano, sin exponer el contenido) al detalle del organizador
-- para mostrar los 3 estados: Sin abrir -> Enlace abierto -> Lista guardada.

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
      'has_wishlist', (p.wishlist_submitted_at IS NOT NULL),
      'invite_token', p.invite_token,
      'is_creator_slot', (p.claimed_by_user_id = v_uid)
    )
    ORDER BY (p.claimed_by_user_id = v_uid) DESC, p.created_at ASC, p.display_name ASC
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
