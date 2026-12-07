-- Workspace role access configuration (menus, module visibility, delegated role assignment)
-- and safe, scoped workspace member removal.
CREATE TABLE IF NOT EXISTS public.workspace_role_access(
 workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
 role text NOT NULL CHECK(role IN ('super_admin','manager','assistant_manager','specialist','admin','officer')),
 menu_keys text[] NOT NULL DEFAULT ARRAY['Dashboard','Board','Grid','Gantt','Calendar','Archive','Team','Settings']::text[],
 module_keys text[] NOT NULL DEFAULT ARRAY['planner','media','petty_cash']::text[],
 can_assign_roles boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 PRIMARY KEY(workspace_id,role),
 CONSTRAINT menu_keys_supported CHECK(menu_keys <@ ARRAY['Dashboard','Board','Grid','Gantt','Calendar','Archive','Team','Settings']::text[]),
 CONSTRAINT module_keys_limited CHECK(cardinality(module_keys)<=30)
);

ALTER TABLE public.workspace_role_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workspace_role_access FROM public,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.workspace_role_access TO authenticated;
DROP POLICY IF EXISTS workspace_role_access_read ON public.workspace_role_access;
CREATE POLICY workspace_role_access_read ON public.workspace_role_access
 FOR SELECT TO authenticated USING(public.is_workspace_member(workspace_id));
DROP POLICY IF EXISTS workspace_role_access_insert ON public.workspace_role_access;
CREATE POLICY workspace_role_access_insert ON public.workspace_role_access
 FOR INSERT TO authenticated
 WITH CHECK(public.has_workspace_role(workspace_id,ARRAY['super_admin']::text[]) AND role<>'super_admin');
DROP POLICY IF EXISTS workspace_role_access_update ON public.workspace_role_access;
CREATE POLICY workspace_role_access_update ON public.workspace_role_access
 FOR UPDATE TO authenticated
 USING(public.has_workspace_role(workspace_id,ARRAY['super_admin']::text[]) AND role<>'super_admin')
 WITH CHECK(public.has_workspace_role(workspace_id,ARRAY['super_admin']::text[]) AND role<>'super_admin');

CREATE OR REPLACE FUNCTION public.workspace_change_member_role(p_workspace uuid,p_user uuid,p_role text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE actor_role text; target_role text; owner_id uuid; allowed boolean; rank_actor integer; rank_target integer;
BEGIN
 IF (select auth.uid()) IS NULL THEN RAISE EXCEPTION 'Login required'; END IF;
 SELECT role INTO actor_role FROM public.workspace_members
  WHERE workspace_id=p_workspace AND user_id=(select auth.uid());
 IF actor_role IS NULL THEN RAISE EXCEPTION 'Not a member of the workspace'; END IF;
 SELECT role INTO target_role FROM public.workspace_members WHERE workspace_id=p_workspace AND user_id=p_user FOR UPDATE;
 IF target_role IS NULL THEN RAISE EXCEPTION 'Target member not found'; END IF;
 SELECT created_by INTO owner_id FROM public.workspaces WHERE id=p_workspace;
 IF p_user=owner_id OR p_user=(select auth.uid()) OR target_role='super_admin' OR p_role='super_admin' THEN
  RAISE EXCEPTION 'Cannot modify owner, own role, or Super Admin'; END IF;
 IF p_role NOT IN ('manager','assistant_manager','specialist','admin','officer') THEN RAISE EXCEPTION 'Unknown role'; END IF;
 SELECT COALESCE(a.can_assign_roles,false) INTO allowed FROM public.workspace_role_access a
   WHERE a.workspace_id=p_workspace AND a.role=actor_role;
 IF actor_role NOT IN ('super_admin','manager') AND NOT COALESCE(allowed,false) THEN
   RAISE EXCEPTION 'Role assignment permission is not enabled'; END IF;
 rank_actor:=CASE actor_role WHEN 'super_admin' THEN 6 WHEN 'manager' THEN 5 WHEN 'assistant_manager' THEN 4
 WHEN 'specialist' THEN 3 WHEN 'admin' THEN 2 WHEN 'officer' THEN 1 ELSE 0 END;
 rank_target:=CASE p_role WHEN 'manager' THEN 5 WHEN 'assistant_manager' THEN 4
 WHEN 'specialist' THEN 3 WHEN 'admin' THEN 2 WHEN 'officer' THEN 1 ELSE 0 END;
 IF rank_target>rank_actor OR (target_role='manager' AND actor_role NOT IN ('super_admin','manager')) THEN
  RAISE EXCEPTION 'Cannot assign a role higher than your own'; END IF;
 UPDATE public.workspace_members SET role=p_role WHERE workspace_id=p_workspace AND user_id=p_user;
 RETURN FOUND;
END $fn$;
REVOKE ALL ON FUNCTION public.workspace_change_member_role(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.workspace_change_member_role(uuid,uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.workspace_remove_member_safely(p_workspace uuid,p_user uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE owner_id uuid; member_role text;
BEGIN
 IF (select auth.uid()) IS NULL OR NOT public.has_workspace_role(p_workspace,ARRAY['super_admin']::text[]) THEN
  RAISE EXCEPTION 'Only Super Admin may remove a workspace member'; END IF;
 SELECT created_by INTO owner_id FROM public.workspaces WHERE id=p_workspace;
 SELECT role INTO member_role FROM public.workspace_members
   WHERE workspace_id=p_workspace AND user_id=p_user FOR UPDATE;
 IF member_role IS NULL THEN RAISE EXCEPTION 'Member not found'; END IF;
 IF p_user=(select auth.uid()) OR p_user=owner_id OR member_role='super_admin' THEN
  RAISE EXCEPTION 'Owner/Super Admin cannot be removed'; END IF;
 -- Pending approvals and task authorship remain for audit; Petty Cash grant
 -- is automatically revoked by its membership ON DELETE CASCADE FK.
 DELETE FROM public.workspace_members WHERE workspace_id=p_workspace AND user_id=p_user;
 RETURN FOUND;
END $fn$;
REVOKE ALL ON FUNCTION public.workspace_remove_member_safely(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.workspace_remove_member_safely(uuid,uuid) TO authenticated;
