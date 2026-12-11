-- Prevent privilege escalation through the legacy central-role membership
-- editor, which otherwise could bypass coordinator school review assignments.
-- Preserve Planner entitlement rules and the existing last-manager safeguard.
CREATE OR REPLACE FUNCTION public.media_guard_member_entitlements()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF tg_op='INSERT' AND new.planner_enabled AND NOT public.media_is_central() THEN
  RAISE EXCEPTION 'Only central ARF Media Hub roles may grant Planner eligibility'; END IF;
 IF tg_op='UPDATE' AND (
  (new.planner_enabled IS DISTINCT FROM old.planner_enabled AND NOT public.media_is_central())
  OR (new.user_id IS DISTINCT FROM old.user_id)
 ) THEN RAISE EXCEPTION 'Media member entitlement change not permitted'; END IF;
 -- Only ARF Manager can create, promote, demote or deactivate manager roles.
 -- Provisioning by service_role with no end-user auth uid remains possible.
 IF (SELECT auth.uid()) IS NOT NULL AND NOT public.media_is_manager() THEN
  IF tg_op='INSERT' AND new.role='ARF_MANAGER' THEN
    RAISE EXCEPTION 'Only ARF Manager may assign the ARF Manager role'; END IF;
  IF tg_op='UPDATE' AND (
    old.role='ARF_MANAGER' OR new.role='ARF_MANAGER'
    OR (new.user_id=(SELECT auth.uid()) AND new.role IS DISTINCT FROM old.role)
  ) THEN
    RAISE EXCEPTION 'Only ARF Manager may change senior roles or own role'; END IF;
 END IF;
 RETURN new;
END $fn$;
