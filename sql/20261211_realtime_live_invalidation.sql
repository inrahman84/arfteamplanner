-- Lightweight, RLS-protected realtime invalidation shared by Planner,
-- Petty Cash and ARF Media Hub. No business rows, amounts, names or content
-- are sent to the socket: the client receives only a scoped revision number.
-- One bounded row per workspace/module, instead of a growing event log.
CREATE TABLE IF NOT EXISTS public.app_sync_versions(
 module text NOT NULL CHECK(module IN ('planner','petty_cash','media')),
 workspace_id uuid NOT NULL,
 revision bigint NOT NULL DEFAULT 1,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(module,workspace_id)
);
ALTER TABLE public.app_sync_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_sync_versions FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.app_sync_versions TO authenticated;
DROP POLICY IF EXISTS app_sync_versions_select ON public.app_sync_versions;
CREATE POLICY app_sync_versions_select ON public.app_sync_versions
 FOR SELECT TO authenticated
 USING(
  (module='planner' AND EXISTS(
   SELECT 1 FROM public.workspace_members m
   WHERE m.workspace_id=app_sync_versions.workspace_id AND m.user_id=(SELECT auth.uid())))
  OR (module='petty_cash' AND public.pc_allowed(workspace_id))
  OR (module='media' AND workspace_id='00000000-0000-0000-0000-000000000000'::uuid
      AND public.media_role() IS NOT NULL)
 );
-- One Realtime-enabled table reduces WAL traffic and client subscriptions
-- versus publishing every sensitive finance and media source table.
DO $$
BEGIN
 IF NOT EXISTS(
  SELECT 1 FROM pg_publication_tables
  WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='app_sync_versions'
 ) THEN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.app_sync_versions;
 END IF;
END $$;
INSERT INTO public.app_sync_versions(module,workspace_id)
VALUES('media','00000000-0000-0000-0000-000000000000'::uuid)
ON CONFLICT DO NOTHING;

-- Trigger has no exposed API; writes are only called by table triggers.
-- TG_TABLE_NAME is the exact table to which it was attached below.
CREATE OR REPLACE FUNCTION public.app_signal_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path='' AS $fn$
DECLARE body jsonb; w uuid; member_user uuid;
BEGIN
 body:=CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
 IF TG_TABLE_NAME LIKE 'media_%' THEN
  INSERT INTO public.app_sync_versions(module,workspace_id)
  VALUES('media','00000000-0000-0000-0000-000000000000'::uuid)
  ON CONFLICT(module,workspace_id) DO UPDATE
   SET revision=app_sync_versions.revision+1,updated_at=now();
 END IF;

 IF TG_TABLE_NAME='profiles' THEN
  member_user := (body->>'id')::uuid;
  FOR w IN SELECT DISTINCT m.workspace_id FROM public.workspace_members m
    WHERE m.user_id=member_user LOOP
   INSERT INTO public.app_sync_versions(module,workspace_id) VALUES('planner',w)
   ON CONFLICT(module,workspace_id) DO UPDATE
     SET revision=app_sync_versions.revision+1,updated_at=now();
   INSERT INTO public.app_sync_versions(module,workspace_id) VALUES('petty_cash',w)
   ON CONFLICT(module,workspace_id) DO UPDATE
     SET revision=app_sync_versions.revision+1,updated_at=now();
  END LOOP;
  INSERT INTO public.app_sync_versions(module,workspace_id)
   VALUES('media','00000000-0000-0000-0000-000000000000'::uuid)
  ON CONFLICT(module,workspace_id) DO UPDATE
   SET revision=app_sync_versions.revision+1,updated_at=now();
 END IF;

 IF TG_TABLE_NAME='workspaces' THEN w:=(body->>'id')::uuid;
 ELSIF body ? 'workspace_id' AND body->>'workspace_id' IS NOT NULL
  THEN w:=(body->>'workspace_id')::uuid;
 ELSE w:=NULL; END IF;

 IF w IS NOT NULL THEN
  IF TG_TABLE_NAME IN (
   'workspaces','workspace_members','workspace_role_access','projects','categories',
   'tasks','task_comments','task_notifications','task_checklist_items',
   'due_date_requests','workload_positions','dashboard_card_positions',
   'project_task_positions','management_item_positions','workspace_view_preferences',
   'pc_access'
  ) THEN
   INSERT INTO public.app_sync_versions(module,workspace_id)
   VALUES('planner',w)
   ON CONFLICT(module,workspace_id) DO UPDATE
    SET revision=app_sync_versions.revision+1,updated_at=now();
  END IF;
  IF TG_TABLE_NAME LIKE 'pc_%' OR TG_TABLE_NAME='workspace_members' THEN
   INSERT INTO public.app_sync_versions(module,workspace_id)
   VALUES('petty_cash',w)
   ON CONFLICT(module,workspace_id) DO UPDATE
    SET revision=app_sync_versions.revision+1,updated_at=now();
  END IF;
  IF TG_TABLE_NAME='workspace_members' THEN
   INSERT INTO public.app_sync_versions(module,workspace_id)
   VALUES('media','00000000-0000-0000-0000-000000000000'::uuid)
   ON CONFLICT(module,workspace_id) DO UPDATE
    SET revision=app_sync_versions.revision+1,updated_at=now();
  END IF;
 END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $fn$;
REVOKE ALL ON FUNCTION public.app_signal_change() FROM PUBLIC,anon,authenticated;

-- Installing an AFTER trigger is additive: existing data and business
-- approval/security triggers are not changed.
DO $$
DECLARE t text;
BEGIN
 FOR t IN SELECT unnest(ARRAY[
  'workspaces','workspace_members','workspace_role_access','profiles',
  'projects','categories','tasks','task_comments','task_notifications',
  'task_checklist_items','due_date_requests','workload_positions',
  'dashboard_card_positions','project_task_positions','management_item_positions',
  'workspace_view_preferences',
  'pc_access','pc_accounts','pc_entries','pc_entry_edits','pc_counts',
  'pc_approvals','pc_approval_roles','pc_monitoring_approval_roles',
  'pc_monitoring_signoffs','pc_user_titles',
  'media_schools','media_accounts','media_targets','media_categories',
  'media_members','media_contents','media_publications','media_metrics',
  'media_reviews','media_content_comments','media_notifications',
  'media_school_review_assignments','media_report_settings'
 ]) LOOP
  IF to_regclass('public.'||t) IS NOT NULL THEN
   EXECUTE format('DROP TRIGGER IF EXISTS app_sync_signal ON public.%I',t);
   EXECUTE format(
    'CREATE TRIGGER app_sync_signal AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.app_signal_change()',t);
  END IF;
 END LOOP;
END $$;
