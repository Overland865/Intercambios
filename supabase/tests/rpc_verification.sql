-- supabase/tests/rpc_verification.sql
-- Script de verificación manual para ejecutar en el SQL Editor de Supabase
-- (dentro de una transacción con ROLLBACK al final para no dejar basura).

BEGIN;

DO $$
DECLARE
  v_user_a uuid := gen_random_uuid();
  v_user_b uuid := gen_random_uuid();
  v_user_c uuid := gen_random_uuid();
  v_event_id uuid;
  v_token_b text;
  v_pid_b uuid;
  v_new_token text;
  v_self_count int;
  v_distinct_targets int;
BEGIN
  -- Crear 3 usuarios de prueba en auth.users
  INSERT INTO auth.users (id, email)
  VALUES (v_user_a, 'a@test.local'), (v_user_b, 'b@test.local'), (v_user_c, 'c@test.local');

  -- Simular sesión del organizador (v_user_a)
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);

  v_event_id := public.create_event_with_draw(
    'Navidad Test',
    '$500 MXN',
    now() + interval '3 days',
    true,
    'Ana',
    ARRAY['Beto', 'Carla']
  );

  -- Verificar sorteo: 0 autoasignaciones y 3 destinos distintos
  SELECT count(*) INTO v_self_count
  FROM public.participants
  WHERE event_id = v_event_id AND (assigned_to_id IS NULL OR assigned_to_id = id);

  ASSERT v_self_count = 0, 'Fallo: hubo autoasignación o destino nulo';

  SELECT count(DISTINCT assigned_to_id) INTO v_distinct_targets
  FROM public.participants
  WHERE event_id = v_event_id;

  ASSERT v_distinct_targets = 3, 'Fallo: la asignación no es biyectiva';

  -- Obtener token de Beto
  SELECT id, invite_token INTO v_pid_b, v_token_b
  FROM public.participants
  WHERE event_id = v_event_id AND display_name = 'Beto';

  -- Simular sesión de Beto (v_user_b) y reclamar enlace
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  PERFORM public.claim_invite(v_token_b);
  PERFORM public.submit_wishlist(v_event_id, 'Audífonos bluetooth');

  -- Verificar que un segundo guardado falla con WISHLIST_ALREADY_LOCKED
  BEGIN
    PERFORM public.submit_wishlist(v_event_id, 'Otro regalo');
    RAISE EXCEPTION 'Fallo: permitió editar wishlist bloqueada';
  EXCEPTION WHEN OTHERS THEN
    ASSERT SQLERRM = 'WISHLIST_ALREADY_LOCKED', 'Error inesperado: ' || SQLERRM;
  END;

  -- Organizador renombra a Beto -> conserva wishlist y rota token
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  v_new_token := public.rename_participant(v_pid_b, 'Roberto');
  ASSERT v_new_token <> v_token_b, 'Fallo: rename no rotó el token';
  ASSERT (SELECT wishlist FROM public.participants WHERE id = v_pid_b) = 'Audífonos bluetooth',
    'Fallo: rename borró la wishlist';

  -- Organizador reemplaza a Roberto -> borra wishlist, desvincula cuenta y vuelve a pendiente
  v_new_token := public.replace_participant(v_pid_b, 'Diego');
  ASSERT (SELECT wishlist FROM public.participants WHERE id = v_pid_b) IS NULL,
    'Fallo: replace no limpió la wishlist';
  ASSERT (SELECT status FROM public.participants WHERE id = v_pid_b) = 'pendiente',
    'Fallo: replace no regresó el estado a pendiente';

  -- Simular expiración y verificar bloqueo
  UPDATE public.events
  SET created_at = now() - interval '2 minutes',
      expires_at = now() - interval '1 minute'
  WHERE id = v_event_id;
  BEGIN
    PERFORM public.get_organizer_event_detail(v_event_id);
    RAISE EXCEPTION 'Fallo: permitió abrir evento expirado';
  EXCEPTION WHEN OTHERS THEN
    ASSERT SQLERRM = 'EVENT_EXPIRED', 'Error inesperado: ' || SQLERRM;
  END;

  RAISE NOTICE 'OK: Todas las invariantes de BD y RPCs pasaron.';
END;
$$;

ROLLBACK;
