-- ARF Manager assigns ONE responsible ARF Media Coordinator per school.
-- Unassigned schools remain manageable by ARF Manager (supervisory fallback).
CREATE TABLE IF NOT EXISTS public.media_school_review_assignments(
  school_id uuid PRIMARY KEY REFERENCES public.media_schools(id) ON DELETE CASCADE,
  coordinator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_media_school_review_coordinator
  ON public.media_school_review_assignments(coordinator_id);
ALTER TABLE public.media_school_review_assignments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.media_school_review_assignments FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.media_school_review_assignments TO authenticated;
DROP POLICY IF EXISTS media_school_review_assignment_select ON public.media_school_review_assignments;
CREATE POLICY media_school_review_assignment_select ON public.media_school_review_assignments
  FOR SELECT TO authenticated USING(public.media_is_central());

CREATE OR REPLACE FUNCTION public.media_can_approve_school(p_school_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 SELECT coalesce(public.media_is_manager()
  OR (p_school_id IS NULL AND public.media_is_central())
  OR EXISTS(
    SELECT 1 FROM public.media_school_review_assignments a
      JOIN public.media_members m ON m.user_id=a.coordinator_id
    WHERE a.school_id=p_school_id
      AND a.coordinator_id=(SELECT auth.uid())
      AND m.role='ARF_MEDIA_COORDINATOR' AND m.active
      AND m.assigned_from<=((now() at time zone 'Asia/Pontianak')::date)
      AND (m.assigned_until IS NULL OR m.assigned_until>=((now() at time zone 'Asia/Pontianak')::date))
  ),false);
$fn$;
REVOKE ALL ON FUNCTION public.media_can_approve_school(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.media_can_approve_school(uuid) TO authenticated;

-- Atomic assignment per coordinator: selected schools go to that coordinator,
-- previous schools not selected are unassigned; other coordinators retain
-- their own assigned schools unless explicitly reassigned.
CREATE OR REPLACE FUNCTION public.media_assign_coordinator_schools(
 p_coordinator uuid,p_schools uuid[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE ids uuid[]; today_wib date;
BEGIN
 IF NOT public.media_is_manager() THEN RAISE EXCEPTION 'Only ARF Manager may set reviewer assignments'; END IF;
 today_wib:=(now() at time zone 'Asia/Pontianak')::date;
 IF NOT EXISTS (
   SELECT 1 FROM public.media_members m
   WHERE m.user_id=p_coordinator AND m.role='ARF_MEDIA_COORDINATOR' AND m.active
    AND m.assigned_from<=today_wib AND (m.assigned_until IS NULL OR m.assigned_until>=today_wib)
 ) THEN RAISE EXCEPTION 'Select an active ARF Media Coordinator'; END IF;
 ids:=ARRAY(SELECT DISTINCT value FROM unnest(coalesce(p_schools,ARRAY[]::uuid[])) value);
 IF cardinality(ids)>200 THEN RAISE EXCEPTION 'Too many schools'; END IF;
 IF EXISTS (
  SELECT 1 FROM unnest(ids) x LEFT JOIN public.media_schools s ON s.id=x
  WHERE x IS NULL OR s.id IS NULL OR NOT s.active
 ) THEN RAISE EXCEPTION 'School is missing or inactive'; END IF;
 -- Serialise parallel school assignments per coordinator so a competing request
 -- cannot interleave and create surprising partial sets.
 PERFORM pg_advisory_xact_lock(hashtextextended(p_coordinator::text,0));
 DELETE FROM public.media_school_review_assignments a
  WHERE a.coordinator_id=p_coordinator AND NOT (a.school_id=ANY(ids));
 INSERT INTO public.media_school_review_assignments(school_id,coordinator_id,updated_by)
 SELECT x,p_coordinator,auth.uid() FROM unnest(ids) x
 ON CONFLICT(school_id) DO UPDATE
 SET coordinator_id=excluded.coordinator_id,
     updated_by=excluded.updated_by,updated_at=now();
 RETURN (SELECT count(*)::integer FROM public.media_school_review_assignments WHERE coordinator_id=p_coordinator);
END $fn$;
REVOKE ALL ON FUNCTION public.media_assign_coordinator_schools(uuid,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.media_assign_coordinator_schools(uuid,uuid[]) TO authenticated;

-- Preserve the existing content workflow and audit logs; enforce the new
-- school assignment inside the security-definer mutation, not only in UI.
CREATE OR REPLACE FUNCTION public.media_review_content(
 p_content uuid,p_decision text,p_feedback text DEFAULT '')
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE rec public.media_contents%rowtype;
BEGIN
 IF NOT public.media_is_central() THEN RAISE EXCEPTION 'Central media reviewer required'; END IF;
 IF p_decision NOT IN ('approved','revision','feedback') THEN RAISE EXCEPTION 'Invalid review'; END IF;
 SELECT * INTO rec FROM public.media_contents WHERE id=p_content FOR UPDATE;
 IF NOT FOUND OR rec.archived_at IS NOT NULL OR rec.status<>'In Review' THEN
   RAISE EXCEPTION 'Only content In Review can be reviewed'; END IF;
 IF rec.scope='SCHOOL' AND NOT public.media_can_approve_school(rec.school_id) THEN
   RAISE EXCEPTION 'You are not assigned to review this school'; END IF;
 IF rec.author_role='ARF_MEDIA_COORDINATOR' AND NOT public.media_is_manager() THEN
   RAISE EXCEPTION 'ARF Coordinator content requires ARF Manager review'; END IF;
 IF rec.author_role='SCHOOL_MEDIA_COORDINATOR' AND public.media_role() NOT IN ('ARF_MEDIA_COORDINATOR','ARF_MANAGER') THEN
   RAISE EXCEPTION 'School content requires ARF Coordinator review'; END IF;
 IF rec.created_by=auth.uid() AND rec.author_role<>'ARF_MANAGER' THEN
   RAISE EXCEPTION 'Reviewer cannot approve own content'; END IF;
 IF p_decision='revision' AND length(btrim(coalesce(p_feedback,'')))<3 THEN
   RAISE EXCEPTION 'Revision feedback required'; END IF;
 INSERT INTO public.media_reviews(content_id,content_version,decision,feedback,reviewer_id)
 VALUES(p_content,rec.version,p_decision,coalesce(p_feedback,''),auth.uid());
 IF p_decision IN ('approved','revision') THEN
  PERFORM set_config('app.media_review_rpc','yes',true);
  UPDATE public.media_contents
  SET review_status=CASE WHEN p_decision='approved' THEN 'approved' ELSE 'revision' END,
      status=CASE WHEN p_decision='approved' THEN 'Scheduled' ELSE 'Revision' END
  WHERE id=p_content;
 END IF;
 INSERT INTO public.media_audit_logs(actor_id,action,entity,entity_id,detail)
 VALUES(auth.uid(),'review_'||p_decision,'media_contents',p_content,
   jsonb_build_object('version',rec.version,'school_id',rec.school_id));
 RETURN true;
END $fn$;

CREATE OR REPLACE FUNCTION public.media_verify_publication(
 p_publication uuid,p_decision text,p_reason text DEFAULT '')
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE rec public.media_publications%rowtype;
BEGIN
 IF NOT public.media_is_central() THEN RAISE EXCEPTION 'Central reviewer required'; END IF;
 IF p_decision NOT IN ('verified','rejected') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 SELECT * INTO rec FROM public.media_publications WHERE id=p_publication FOR UPDATE;
 IF NOT FOUND OR rec.verification_status<>'pending' THEN RAISE EXCEPTION 'Publication not pending'; END IF;
 IF NOT public.media_can_approve_school(rec.school_id) THEN
   RAISE EXCEPTION 'You are not assigned to verify this school'; END IF;
 IF rec.submitted_by=auth.uid() THEN RAISE EXCEPTION 'Self verification prohibited'; END IF;
 IF p_decision='rejected' AND length(trim(p_reason))<3 THEN
   RAISE EXCEPTION 'Reason is required'; END IF;
 PERFORM set_config('app.media_verify_rpc','yes',true);
 UPDATE public.media_publications
 SET verification_status=p_decision,
     rejection_reason=CASE WHEN p_decision='rejected' THEN p_reason ELSE NULL END
 WHERE id=p_publication;
 INSERT INTO public.media_audit_logs(actor_id,action,entity,entity_id,detail)
 VALUES(auth.uid(),p_decision,'media_publications',p_publication,
  jsonb_build_object('school_id',rec.school_id));
 RETURN true;
END $fn$;
-- Existing EXECUTE grants on replaced routines remain unchanged.
