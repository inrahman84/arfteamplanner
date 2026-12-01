-- ARF Media Hub: platform planning, content comments, personal notifications.
-- Backward compatible: existing content starts with no selected platform until edited.
ALTER TABLE public.media_contents
 ADD COLUMN IF NOT EXISTS planned_platforms text[] NOT NULL DEFAULT ARRAY[]::text[];
DO $$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM pg_constraint WHERE conname='media_contents_planned_platforms_valid'
    AND conrelid='public.media_contents'::regclass
 ) THEN
  ALTER TABLE public.media_contents ADD CONSTRAINT media_contents_planned_platforms_valid
  CHECK (planned_platforms <@ ARRAY['Instagram','TikTok']::text[]
    AND cardinality(planned_platforms) <= 2);
 END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.media_content_comments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 content_id uuid NOT NULL REFERENCES public.media_contents(id) ON DELETE CASCADE,
 author_id uuid NOT NULL REFERENCES auth.users(id),
 mention_user_id uuid REFERENCES auth.users(id),
 body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 2000),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS media_content_comments_content_created
 ON public.media_content_comments(content_id,created_at DESC);
ALTER TABLE public.media_content_comments ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON public.media_content_comments TO authenticated;
REVOKE ALL ON public.media_content_comments FROM anon;
DROP POLICY IF EXISTS media_comments_select ON public.media_content_comments;
CREATE POLICY media_comments_select ON public.media_content_comments
 FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.media_contents c WHERE c.id=content_id AND
    ((c.scope='ARF' AND public.media_is_central())
      OR (c.scope='SCHOOL' AND public.media_can_read_school(c.school_id))))
 );
DROP POLICY IF EXISTS media_comments_insert ON public.media_content_comments;
CREATE POLICY media_comments_insert ON public.media_content_comments
 FOR INSERT TO authenticated WITH CHECK (
  author_id=(select auth.uid()) AND
  EXISTS (SELECT 1 FROM public.media_contents c WHERE c.id=content_id
   AND c.archived_at IS NULL
   AND ((c.scope='ARF' AND public.media_is_central())
     OR (c.scope='SCHOOL' AND public.media_can_write_school(c.school_id)))
   AND (mention_user_id IS NULL OR mention_user_id=c.assigned_to
    OR mention_user_id=c.created_by))
 );

CREATE TABLE IF NOT EXISTS public.media_notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 content_id uuid NOT NULL REFERENCES public.media_contents(id) ON DELETE CASCADE,
 comment_id uuid REFERENCES public.media_content_comments(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('comment','mention','assignment','review','verification','publication_result')),
 message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 300),
 read_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS media_notifications_recipient_recent
 ON public.media_notifications(recipient_user_id,created_at DESC);
ALTER TABLE public.media_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.media_notifications FROM anon, authenticated;
GRANT SELECT, UPDATE(read_at) ON public.media_notifications TO authenticated;
DROP POLICY IF EXISTS media_notifications_read ON public.media_notifications;
CREATE POLICY media_notifications_read ON public.media_notifications
 FOR SELECT TO authenticated USING (recipient_user_id=(select auth.uid()));
DROP POLICY IF EXISTS media_notifications_mark_read ON public.media_notifications;
CREATE POLICY media_notifications_mark_read ON public.media_notifications
 FOR UPDATE TO authenticated
 USING (recipient_user_id=(select auth.uid()))
 WITH CHECK (recipient_user_id=(select auth.uid()));

-- Database-side notifications cannot be forged by browser clients.
-- Trigger-only, SECURITY DEFINER functions; explicit ownership and revoked EXECUTE.
CREATE OR REPLACE FUNCTION public.media_comment_alert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE
 v_content public.media_contents%ROWTYPE;
 v_recipient uuid;
BEGIN
 SELECT * INTO v_content FROM public.media_contents WHERE id=NEW.content_id;
 FOR v_recipient IN
  SELECT DISTINCT id FROM (
   VALUES (NEW.mention_user_id), (v_content.assigned_to), (v_content.created_by)
  ) AS recipients(id)
  WHERE id IS NOT NULL AND id<>NEW.author_id
 LOOP
  INSERT INTO public.media_notifications
   (recipient_user_id,actor_user_id,content_id,comment_id,kind,message)
  VALUES (
   v_recipient, NEW.author_id, NEW.content_id, NEW.id,
   CASE WHEN v_recipient=NEW.mention_user_id THEN 'mention' ELSE 'comment' END,
   CASE WHEN v_recipient=NEW.mention_user_id THEN 'Anda ditandai dalam komentar'
    ELSE 'Komentar baru pada konten' END
  );
 END LOOP;
 RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.media_comment_alert() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS media_comment_alert_trigger ON public.media_content_comments;
CREATE TRIGGER media_comment_alert_trigger AFTER INSERT ON public.media_content_comments
 FOR EACH ROW EXECUTE FUNCTION public.media_comment_alert();

CREATE OR REPLACE FUNCTION public.media_content_alert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE
 v_user uuid;
 v_role text;
BEGIN
 IF NEW.archived_at IS NOT NULL THEN RETURN NEW; END IF;
 IF NEW.assigned_to IS NOT NULL
   AND NEW.assigned_to<>NEW.created_by
   AND (TG_OP='INSERT' OR NEW.assigned_to IS DISTINCT FROM OLD.assigned_to) THEN
  INSERT INTO public.media_notifications(recipient_user_id,actor_user_id,content_id,kind,message)
  VALUES (NEW.assigned_to,NEW.created_by,NEW.id,'assignment','Anda ditugaskan sebagai PIC konten');
 END IF;
 IF NEW.status='In Review' AND
    (TG_OP='INSERT' OR NEW.status IS DISTINCT FROM OLD.status) THEN
  v_role:=CASE WHEN NEW.author_role='ARF_MEDIA_COORDINATOR' THEN 'ARF_MANAGER'
    WHEN NEW.author_role='SCHOOL_MEDIA_COORDINATOR' THEN 'ARF_MEDIA_COORDINATOR'
    ELSE NULL END;
  IF v_role IS NOT NULL THEN
   FOR v_user IN SELECT user_id FROM public.media_members
     WHERE role=v_role AND active
       AND assigned_from<=((now() at time zone 'Asia/Pontianak')::date)
       AND (assigned_until IS NULL OR assigned_until>=((now() at time zone 'Asia/Pontianak')::date))
       AND user_id<>NEW.created_by
   LOOP
    INSERT INTO public.media_notifications(recipient_user_id,actor_user_id,content_id,kind,message)
    VALUES (v_user,NEW.created_by,NEW.id,'review','Konten menunggu review Anda');
   END LOOP;
  END IF;
 END IF;
 RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.media_content_alert() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS media_content_alert_trigger ON public.media_contents;
CREATE TRIGGER media_content_alert_trigger AFTER INSERT OR UPDATE OF assigned_to,status,archived_at
 ON public.media_contents FOR EACH ROW EXECUTE FUNCTION public.media_content_alert();

CREATE OR REPLACE FUNCTION public.media_publication_alert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE
 v_content public.media_contents%ROWTYPE;
 v_user uuid;
 v_role text;
BEGIN
 SELECT * INTO v_content FROM public.media_contents WHERE id=NEW.content_id;
 IF NOT FOUND OR v_content.archived_at IS NOT NULL THEN RETURN NEW; END IF;
 IF NEW.verification_status='pending' AND
   (TG_OP='INSERT' OR NEW.verification_status IS DISTINCT FROM OLD.verification_status) THEN
  v_role:=CASE WHEN v_content.scope='ARF' THEN 'ARF_MANAGER' ELSE 'ARF_MEDIA_COORDINATOR' END;
  FOR v_user IN SELECT user_id FROM public.media_members
    WHERE role=v_role AND active
      AND assigned_from<=((now() at time zone 'Asia/Pontianak')::date)
      AND (assigned_until IS NULL OR assigned_until>=((now() at time zone 'Asia/Pontianak')::date))
  LOOP
   INSERT INTO public.media_notifications(recipient_user_id,actor_user_id,content_id,kind,message)
   VALUES (v_user,NEW.submitted_by,NEW.content_id,'verification','Publikasi menunggu verifikasi');
  END LOOP;
 ELSIF NEW.verification_status IN ('verified','rejected') AND TG_OP='UPDATE'
   AND NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
  FOR v_user IN SELECT DISTINCT id FROM (VALUES (v_content.assigned_to),(v_content.created_by)) AS recipients(id)
    WHERE id IS NOT NULL AND id IS DISTINCT FROM NEW.verified_by
  LOOP
   INSERT INTO public.media_notifications(recipient_user_id,actor_user_id,content_id,kind,message)
   VALUES (v_user,NEW.verified_by,NEW.content_id,'publication_result',
    CASE WHEN NEW.verification_status='verified' THEN 'Publikasi telah diverifikasi'
     ELSE 'Publikasi ditolak, periksa umpan balik' END);
  END LOOP;
 END IF;
 RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.media_publication_alert() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS media_publication_alert_trigger ON public.media_publications;
CREATE TRIGGER media_publication_alert_trigger AFTER INSERT OR UPDATE OF verification_status
 ON public.media_publications FOR EACH ROW EXECUTE FUNCTION public.media_publication_alert();
