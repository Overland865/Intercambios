-- 20261209000003_delete_event_rpc.sql
-- Permite al creador eliminar su propio evento y todos sus participantes en cascada.

CREATE OR REPLACE FUNCTION public.delete_event(p_event_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_deleted uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.events
    WHERE id = p_event_id AND creator_id = v_uid
  ) THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND';
  END IF;

  -- Romper el ciclo de assigned_to_id antes del DELETE ON CASCADE.
  UPDATE public.participants
  SET assigned_to_id = NULL
  WHERE event_id = p_event_id;

  DELETE FROM public.events
  WHERE id = p_event_id AND creator_id = v_uid
  RETURNING id INTO v_deleted;

  IF v_deleted IS NULL THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_event(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_event(uuid) TO authenticated;
