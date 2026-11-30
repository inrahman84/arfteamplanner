-- Reproduce production Planner membership helper and read policy in the disposable CI DB.
create or replace function public.has_workspace_role(w uuid, allowed text[]) returns boolean
 language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.workspace_members where workspace_id=w and user_id=(select auth.uid()) and role=any(allowed))
 $$;
drop policy if exists fixtures_members_own on public.workspace_members;
create policy fixtures_pc_workspace_members on public.workspace_members for select to authenticated
using(public.has_workspace_role(workspace_id,array['super_admin','admin','manager','assistant_manager','specialist','officer']));
insert into public.workspace_members(workspace_id,user_id,role)
values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','admin')
on conflict(workspace_id,user_id) do update set role='admin';
insert into public.workspaces(id,created_by,name,join_code)
values ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','Second test workspace','FIXTURECODE34');
insert into public.workspace_members(workspace_id,user_id,role)
values ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','super_admin');
