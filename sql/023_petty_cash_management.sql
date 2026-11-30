-- Petty Cash Management: workspace-scoped, append-only financial ledger.
begin;
create schema if not exists pc_private;
revoke all on schema pc_private from public;
create table public.pc_access (
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 enabled boolean not null default true,
 changed_by uuid default auth.uid() references auth.users(id) on delete set null,
 changed_at timestamptz not null default now(),
 primary key(workspace_id,user_id),
 foreign key(workspace_id,user_id) references public.workspace_members(workspace_id,user_id) on delete cascade
);
create table public.pc_accounts (
 workspace_id uuid primary key references public.workspaces(id) on delete restrict,
 opening_date date not null,
 opening_balance bigint not null check(opening_balance between 0 and 999999999999),
 created_by uuid default auth.uid() references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
create table public.pc_entries (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.pc_accounts(workspace_id) on delete restrict,
 tx_date date not null,
 kind text not null check(kind in ('expense','refund')),
 description text not null check(length(trim(description)) between 1 and 1000),
 amount bigint not null check(amount between 1 and 999999999999),
 expense_id uuid references public.pc_entries(id) on delete restrict,
 company text not null default '',
 notes text not null default '',
 reference text not null default '',
 created_by uuid default auth.uid() references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 check((kind='expense' and expense_id is null) or (kind='refund' and expense_id is not null and length(trim(reference))>0))
);
create index pc_entries_ws_date on public.pc_entries(workspace_id,tx_date,created_at,id);
create index pc_entries_refund on public.pc_entries(expense_id) where expense_id is not null;
create table public.pc_counts (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.pc_accounts(workspace_id) on delete restrict,
 report_date date not null check(extract(isodow from report_date)=6),
 denominations jsonb not null,
 damaged_cash bigint not null default 0 check(damaged_cash>=0),
 stamps bigint not null default 0 check(stamps>=0),
 cash_advance bigint not null default 0 check(cash_advance>=0),
 pending_reimbursement bigint not null default 0 check(pending_reimbursement>=0),
 notes text not null default '',
 book_balance bigint not null default 0,
 physical_total bigint not null default 0,
 difference bigint not null default 0,
 created_by uuid default auth.uid() references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 unique(workspace_id,report_date)
);
create function public.pc_admin(w uuid) returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce(public.has_workspace_role(w,array['super_admin','admin']),false)
$$;
create function public.pc_allowed(w uuid) returns boolean language sql stable security invoker set search_path='' as $$
 select public.pc_admin(w) or (coalesce(public.has_workspace_role(w,array['super_admin','manager','assistant_manager','specialist','admin','officer']),false) and exists(select 1 from public.pc_access a where a.workspace_id=w and a.user_id=(select auth.uid()) and a.enabled))
$$;
revoke all on function public.pc_admin(uuid),public.pc_allowed(uuid) from public,anon;
grant execute on function public.pc_admin(uuid),public.pc_allowed(uuid) to authenticated;
alter table public.pc_access enable row level security;
alter table public.pc_accounts enable row level security;
alter table public.pc_entries enable row level security;
alter table public.pc_counts enable row level security;
revoke all on public.pc_access,public.pc_accounts,public.pc_entries,public.pc_counts from public,anon,authenticated;
grant select,insert,update on public.pc_access to authenticated;
grant select,insert on public.pc_accounts,public.pc_entries,public.pc_counts to authenticated;
create policy pc_grants_read on public.pc_access for select to authenticated using (public.pc_admin(workspace_id) or user_id=(select auth.uid()));
create policy pc_grants_insert on public.pc_access for insert to authenticated with check(public.pc_admin(workspace_id) and exists(select 1 from public.workspace_members m where m.workspace_id=pc_access.workspace_id and m.user_id=pc_access.user_id));
create policy pc_grants_update on public.pc_access for update to authenticated using(public.pc_admin(workspace_id)) with check(public.pc_admin(workspace_id) and exists(select 1 from public.workspace_members m where m.workspace_id=pc_access.workspace_id and m.user_id=pc_access.user_id));
create policy pc_accounts_read on public.pc_accounts for select to authenticated using(public.pc_allowed(workspace_id));
create policy pc_accounts_insert on public.pc_accounts for insert to authenticated with check(public.pc_admin(workspace_id) and created_by=(select auth.uid()) and opening_date<=(now() at time zone 'Asia/Pontianak')::date);
create policy pc_entries_read on public.pc_entries for select to authenticated using(public.pc_allowed(workspace_id));
create policy pc_entries_insert on public.pc_entries for insert to authenticated with check(public.pc_allowed(workspace_id) and created_by=(select auth.uid()));
create policy pc_counts_read on public.pc_counts for select to authenticated using(public.pc_allowed(workspace_id));
create policy pc_counts_insert on public.pc_counts for insert to authenticated with check(public.pc_allowed(workspace_id) and created_by=(select auth.uid()));
create function pc_private.grant_stamp() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' and (new.workspace_id<>old.workspace_id or new.user_id<>old.user_id) then raise exception 'Identitas akses tidak dapat diubah'; end if;
 new.changed_by=auth.uid(); new.changed_at=now(); return new;
end $$;
revoke all on function pc_private.grant_stamp() from public,anon,authenticated;
create trigger pc_grant_stamp before insert or update on public.pc_access for each row execute function pc_private.grant_stamp();
-- Private trigger functions serialize posting on the account row. No client EXECUTE access.
create function pc_private.post_entry() returns trigger language plpgsql security definer set search_path='' as $$
declare a public.pc_accounts%rowtype; e public.pc_entries%rowtype; paid bigint; balance bigint;
begin
 if auth.uid() is null or not public.pc_allowed(new.workspace_id) then raise exception 'Akses ditolak'; end if;
 new.created_by=auth.uid(); new.created_at=now();
 select * into strict a from public.pc_accounts where workspace_id=new.workspace_id for update;
 if new.tx_date<a.opening_date or new.tx_date>(now() at time zone 'Asia/Pontianak')::date then raise exception 'Tanggal transaksi tidak valid'; end if;
 if exists(select 1 from public.pc_counts where workspace_id=new.workspace_id and report_date>=new.tx_date) then raise exception 'Periode sudah ditutup oleh Cash Opname'; end if;
 if exists(select 1 from public.pc_entries where workspace_id=new.workspace_id and tx_date>new.tx_date) then raise exception 'Tanggal tidak boleh mendahului transaksi terakhir'; end if;
 if new.kind='refund' then
  select * into strict e from public.pc_entries where id=new.expense_id and workspace_id=new.workspace_id and kind='expense';
  if new.tx_date<e.tx_date then raise exception 'Tanggal pengembalian sebelum pengeluaran'; end if;
  select coalesce(sum(amount),0) into paid from public.pc_entries where expense_id=e.id;
  if paid+new.amount>e.amount then raise exception 'Pengembalian melebihi sisa tagihan'; end if;
 else
  select a.opening_balance+coalesce(sum(case when kind='refund' then amount else -amount end),0) into balance from public.pc_entries where workspace_id=new.workspace_id;
  if new.amount>balance then raise exception 'Saldo kas tidak mencukupi'; end if;
 end if;
 return new;
end $$;
revoke all on function pc_private.post_entry() from public,anon,authenticated;
create trigger pc_post_entry before insert on public.pc_entries for each row execute function pc_private.post_entry();
create function pc_private.post_count() returns trigger language plpgsql security definer set search_path='' as $$
declare a public.pc_accounts%rowtype; pair record; counted bigint:=0;
begin
 if auth.uid() is null or not public.pc_allowed(new.workspace_id) then raise exception 'Akses ditolak'; end if;
 select * into strict a from public.pc_accounts where workspace_id=new.workspace_id for update;
 if new.report_date<a.opening_date or new.report_date>(now() at time zone 'Asia/Pontianak')::date then raise exception 'Tanggal opname tidak valid'; end if;
 if exists(select 1 from public.pc_counts where workspace_id=new.workspace_id and report_date>=new.report_date) then raise exception 'Laporan periode sudah ditutup'; end if;
 if new.report_date<>(coalesce((select max(report_date)+7 from public.pc_counts where workspace_id=new.workspace_id),a.opening_date+((6-extract(isodow from a.opening_date)::int+7)%7))) then raise exception 'Lengkapi laporan Sabtu secara berurutan'; end if;
 if jsonb_typeof(new.denominations)<>'object' or new.denominations is null then raise exception 'Pecahan tidak valid'; end if;
 for pair in select * from jsonb_each_text(new.denominations) loop
  if pair.key not in ('100000','75000','50000','20000','10000','5000','2000','1000_kertas','1000_logam','500','200','100','50') or pair.value !~ '^[0-9]{1,7}$' then raise exception 'Pecahan/jumlah tidak valid'; end if;
  counted:=counted+split_part(pair.key,'_',1)::bigint*pair.value::bigint;
 end loop;
 select a.opening_balance+coalesce(sum(case when kind='refund' then amount else -amount end),0) into new.book_balance from public.pc_entries where workspace_id=new.workspace_id and tx_date<=new.report_date;
 select coalesce(sum(case when kind='expense' then amount else -amount end),0) into new.pending_reimbursement from public.pc_entries where workspace_id=new.workspace_id and tx_date<=new.report_date;
 new.physical_total=counted+new.damaged_cash;
 new.difference=new.physical_total-new.book_balance;
 if (new.difference<>0 or new.stamps>0 or new.cash_advance>0) and length(trim(new.notes))<5 then raise exception 'Jelaskan selisih atau pos rekonsiliasi'; end if;
 new.created_by=auth.uid();new.created_at=now();return new;
end $$;
revoke all on function pc_private.post_count() from public,anon,authenticated;
create trigger pc_post_count before insert on public.pc_counts for each row execute function pc_private.post_count();
commit;
