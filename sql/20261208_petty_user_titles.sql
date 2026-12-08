-- Workspace-scoped job titles for Petty Cash, independent of global
-- Planner/Media Hub profiles. Only a Petty Cash administrator may write.
CREATE TABLE IF NOT EXISTS public.pc_user_titles (
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  job_title text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  PRIMARY KEY(workspace_id,user_id),
  CONSTRAINT pc_titles_member_fk FOREIGN KEY(workspace_id,user_id)
    REFERENCES public.workspace_members(workspace_id,user_id) ON DELETE CASCADE,
  CONSTRAINT pc_titles_length CHECK(length(trim(job_title))<=120)
);
ALTER TABLE public.pc_user_titles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pc_user_titles FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.pc_user_titles TO authenticated;
GRANT UPDATE (job_title,updated_at,updated_by) ON public.pc_user_titles TO authenticated;
DROP POLICY IF EXISTS pc_titles_read ON public.pc_user_titles;
CREATE POLICY pc_titles_read ON public.pc_user_titles
 FOR SELECT TO authenticated USING(public.pc_allowed(workspace_id));
DROP POLICY IF EXISTS pc_titles_insert ON public.pc_user_titles;
CREATE POLICY pc_titles_insert ON public.pc_user_titles
 FOR INSERT TO authenticated WITH CHECK(public.pc_admin(workspace_id));
DROP POLICY IF EXISTS pc_titles_update ON public.pc_user_titles;
CREATE POLICY pc_titles_update ON public.pc_user_titles
 FOR UPDATE TO authenticated
 USING(public.pc_admin(workspace_id)) WITH CHECK(public.pc_admin(workspace_id));

-- Preserve existing job titles already provided in workspace profiles;
-- users may override them for Petty Cash without changing their profiles.
INSERT INTO public.pc_user_titles(workspace_id,user_id,job_title)
SELECT wm.workspace_id,wm.user_id,trim(p.job_title)
FROM public.workspace_members wm
JOIN public.profiles p ON p.id=wm.user_id
WHERE trim(coalesce(p.job_title,''))<>''
  AND EXISTS(
    SELECT 1 FROM public.pc_accounts a WHERE a.workspace_id=wm.workspace_id
  )
ON CONFLICT(workspace_id,user_id) DO NOTHING;
