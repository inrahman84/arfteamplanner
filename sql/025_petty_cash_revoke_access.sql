-- Revoke only Petty Cash access; preserve Planner and Media Hub membership.
begin;
create function public.pc_revoke_user_access(p_workspace uuid,p_user uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare member_role text; r public.pc_approval_roles%rowtype;
begin
 if auth.uid() is null or not public.pc_admin(p_workspace) then raise exception 'Akses ditolak';end if;
 select role into member_role from public.workspace_members where workspace_id=p_workspace and user_id=p_user;
 if member_role is null then raise exception 'Pengguna bukan anggota workspace';end if;
 if member_role in ('super_admin','admin') then raise exception 'Administrator tidak dapat dihapus dari modul';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_workspace::text,0));
 select * into r from public.pc_approval_roles where workspace_id=p_workspace;
 if r.officer_id=p_user or r.manager_id=p_user then
  if exists(select 1 from public.pc_counts c where c.workspace_id=p_workspace and not exists(select 1 from public.pc_approvals a where a.count_id=c.id and a.stage='reviewed')) then raise exception 'Selesaikan pemeriksaan laporan yang masih berjalan sebelum menghapus petugas';end if;
  update public.pc_approval_roles set officer_id=case when officer_id=p_user then null else officer_id end,manager_id=case when manager_id=p_user then null else manager_id end where workspace_id=p_workspace;
 end if;
 update public.pc_access set enabled=false,menus=array[]::text[] where workspace_id=p_workspace and user_id=p_user;
end $$;
revoke all on function public.pc_revoke_user_access(uuid,uuid) from public,anon;
grant execute on function public.pc_revoke_user_access(uuid,uuid) to authenticated;
commit;
