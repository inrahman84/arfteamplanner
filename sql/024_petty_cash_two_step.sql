-- Upgrade existing Petty Cash installations without deleting historical approval events.
begin;
alter table public.pc_approval_roles drop constraint pc_approval_roles_workspace_id_fkey;
alter table public.pc_approval_roles add constraint pc_approval_roles_workspace_id_fkey foreign key(workspace_id) references public.workspaces(id) on delete restrict;
alter table public.pc_approval_roles alter column officer_id drop not null, alter column manager_id drop not null, alter column director_id drop not null;
alter table public.pc_approval_roles drop constraint pc_approval_roles_check;
alter table public.pc_approval_roles add constraint pc_approval_roles_two_distinct check(officer_id is null or manager_id is null or officer_id<>manager_id);
-- Legacy director column and approval rows are retained, not used for new approvals.
create or replace function pc_private.validate_approval_roles() returns trigger language plpgsql security definer set search_path='' as $$
declare a uuid;
begin
 if auth.uid() is null or not public.pc_admin(new.workspace_id) then raise exception 'Akses ditolak';end if;
 if tg_op='UPDATE' then
  if new.workspace_id<>old.workspace_id then raise exception 'Workspace tidak dapat diubah';end if;
  if (new.officer_id is distinct from old.officer_id or new.manager_id is distinct from old.manager_id) and exists(select 1 from public.pc_counts c where c.workspace_id=new.workspace_id and not exists(select 1 from public.pc_approvals p where p.count_id=c.id and p.stage='reviewed')) then raise exception 'Selesaikan laporan yang menunggu pemeriksaan sebelum mengganti petugas';end if;
 end if;
 new.director_id=null;
 if new.officer_id is not null and not exists(select 1 from public.workspace_members m where m.workspace_id=new.workspace_id and m.user_id=new.officer_id and m.role='officer') then raise exception 'Penyusun harus Officer';end if;
 foreach a in array array[new.officer_id,new.manager_id] loop
  if a is null then continue;end if;
  if exists(select 1 from public.profiles p where p.id=a and (lower(trim(p.full_name))='admin' or lower(trim(coalesce(p.username,'')))='admin')) then raise exception 'Pengguna generik Admin tidak dapat menjadi petugas approval';end if;
  if not exists(select 1 from public.workspace_members m where m.workspace_id=new.workspace_id and m.user_id=a and (m.role in ('super_admin','admin') or exists(select 1 from public.pc_access g where g.workspace_id=m.workspace_id and g.user_id=a and g.enabled and 'opname'=any(g.menus)))) then raise exception 'Petugas harus memiliki akses Cash Opname';end if;
 end loop;return new;
end $$;
create or replace function pc_private.guard_count_officer() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.pc_menu_allowed(new.workspace_id,'opname') or not exists(select 1 from public.pc_approval_roles r join public.workspace_members m on m.workspace_id=r.workspace_id and m.user_id=r.officer_id join public.workspace_members reviewer on reviewer.workspace_id=r.workspace_id and reviewer.user_id=r.manager_id where r.workspace_id=new.workspace_id and r.officer_id=auth.uid() and m.role='officer' and (reviewer.role in ('super_admin','admin') or exists(select 1 from public.pc_access g where g.workspace_id=r.workspace_id and g.user_id=r.manager_id and g.enabled and 'opname'=any(g.menus)))) then raise exception 'Penyusun dan pemeriksa harus ditetapkan dan memiliki akses Cash Opname';end if;return new;
end $$;
create or replace function pc_private.post_approval() returns trigger language plpgsql security definer set search_path='' as $$
declare r public.pc_approval_roles%rowtype; c public.pc_counts%rowtype; n int; expected text; assigned uuid;
begin
 if auth.uid() is null or not public.pc_menu_allowed(new.workspace_id,'opname') then raise exception 'Akses ditolak';end if;
 select * into strict c from public.pc_counts where id=new.count_id and workspace_id=new.workspace_id for update;
 select * into strict r from public.pc_approval_roles where workspace_id=new.workspace_id;
 select count(*) into n from public.pc_approvals where count_id=c.id and stage in ('prepared','reviewed');
 expected:=(array['prepared','reviewed'])[n+1];assigned:=(array[r.officer_id,r.manager_id])[n+1];
 if expected is null or new.stage<>expected or assigned is null or auth.uid()<>assigned then raise exception 'Tahap atau petugas approval tidak sesuai';end if;
 if new.stage='prepared' and (c.created_by<>auth.uid() or not exists(select 1 from public.workspace_members m where m.workspace_id=new.workspace_id and m.user_id=auth.uid() and m.role='officer')) then raise exception 'Hanya Officer penyusun yang dapat mengajukan';end if;
 new.actor_id=auth.uid();new.created_at=now();select coalesce(nullif(trim(p.full_name),''),auth.uid()::text) into new.actor_name from public.profiles p where p.id=auth.uid();new.actor_name=coalesce(new.actor_name,auth.uid()::text);return new;
end $$;
-- Atomic access + role assignment, even before a cash account is created.
create function public.pc_set_user_access(p_workspace uuid,p_user uuid,p_menus text[],p_level text) returns void
language plpgsql security invoker set search_path='' as $$
declare member_role text; r public.pc_approval_roles%rowtype; officer uuid; manager uuid;
begin
 if auth.uid() is null or not public.pc_admin(p_workspace) then raise exception 'Akses ditolak';end if;
 if p_level is null or p_level not in ('','officer_id','manager_id') or p_menus is null or not(p_menus <@ array['dashboard','monitoring','refund','opname','recap']::text[]) then raise exception 'Pilihan akses tidak valid';end if;
 select m.role into member_role from public.workspace_members m where m.workspace_id=p_workspace and m.user_id=p_user;
 if member_role is null then raise exception 'Pengguna bukan anggota workspace';end if;
 if exists(select 1 from public.profiles p where p.id=p_user and (lower(trim(p.full_name))='admin' or lower(trim(coalesce(p.username,'')))='admin')) then raise exception 'Pengguna generik Admin tidak dapat diberi akses';end if;
 if p_level='officer_id' and member_role<>'officer' then raise exception 'Penyusun harus Officer';end if;
 if p_level<>'' and not('opname'=any(p_menus)) then raise exception 'Approval memerlukan akses Cash Opname';end if;
 if cardinality(p_menus)=0 then raise exception 'Pilih minimal satu menu';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_workspace::text,0));
 select * into r from public.pc_approval_roles where workspace_id=p_workspace;
 officer:=r.officer_id;manager:=r.manager_id;
 if officer=p_user then officer:=null;end if;
 if manager=p_user then manager:=null;end if;
 if p_level='officer_id' then officer:=p_user;elsif p_level='manager_id' then manager:=p_user;end if;
 if member_role not in ('super_admin','admin') then
  insert into public.pc_access(workspace_id,user_id,enabled,menus) values(p_workspace,p_user,true,p_menus)
  on conflict(workspace_id,user_id) do update set enabled=true,menus=excluded.menus;
 end if;
 if r.workspace_id is null then
  if officer is not null or manager is not null then insert into public.pc_approval_roles(workspace_id,officer_id,manager_id) values(p_workspace,officer,manager);end if;
 elsif officer is distinct from r.officer_id or manager is distinct from r.manager_id then
  update public.pc_approval_roles set officer_id=officer,manager_id=manager where workspace_id=p_workspace;
 end if;
end $$;
revoke all on function public.pc_set_user_access(uuid,uuid,text[],text) from public,anon;
grant execute on function public.pc_set_user_access(uuid,uuid,text[],text) to authenticated;
commit;
