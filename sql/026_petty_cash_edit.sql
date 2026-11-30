begin;
-- Preserve original and corrected values without permitting direct ledger UPDATE.
create table public.pc_entry_edits(
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.pc_accounts(workspace_id) on delete restrict,
 entry_id uuid not null references public.pc_entries(id) on delete restrict,
 edited_by uuid not null references auth.users(id) on delete restrict,
 edited_at timestamptz not null default now(),
 before_values jsonb not null, after_values jsonb not null
);
alter table public.pc_entry_edits enable row level security;
revoke all on public.pc_entry_edits from public,anon,authenticated;
grant select on public.pc_entry_edits to authenticated;
create policy pc_edits_read on public.pc_entry_edits for select to authenticated using(public.pc_admin(workspace_id));
-- Explicit authorization, serialized with posting and Cash Opname using account lock.
create function public.pc_edit_entry(p_workspace uuid,p_entry uuid,p_patch jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare a public.pc_accounts%rowtype; old_e public.pc_entries%rowtype; new_e public.pc_entries%rowtype; origin public.pc_entries%rowtype; other_paid bigint; min_balance numeric;
begin
 if auth.uid() is null or not public.pc_allowed(p_workspace) then raise exception 'Akses ditolak';end if;
 select * into strict a from public.pc_accounts where workspace_id=p_workspace for update;
 select * into strict old_e from public.pc_entries where workspace_id=p_workspace and id=p_entry for update;
 if not public.pc_menu_allowed(p_workspace,case when old_e.kind='expense' then 'monitoring' else 'refund' end) then raise exception 'Akses edit tidak diberikan';end if;
 if jsonb_typeof(p_patch)<>'object' or exists(select 1 from jsonb_object_keys(p_patch) k where k not in ('tx_date','description','amount','reference','notes','evidence_name','evidence_url')) then raise exception 'Kolom edit tidak diizinkan';end if;
 new_e:=jsonb_populate_record(old_e,p_patch);
 if new_e.tx_date is null or new_e.tx_date<a.opening_date or new_e.tx_date>(now() at time zone 'Asia/Pontianak')::date then raise exception 'Tanggal transaksi tidak valid';end if;
 if exists(select 1 from public.pc_counts where workspace_id=p_workspace and report_date>=least(old_e.tx_date,new_e.tx_date)) then raise exception 'Periode Cash Opname telah ditutup';end if;
 if new_e.amount is null or new_e.amount<=0 or new_e.amount>999999999999 or length(trim(coalesce(new_e.description,''))) not between 1 and 1000 then raise exception 'Nilai atau uraian transaksi tidak valid';end if;
 if new_e.kind='refund' then
  if length(trim(coalesce(new_e.reference,'')))=0 or length(trim(coalesce(new_e.evidence_name,'')))=0 or coalesce(new_e.evidence_url,'') !~* '^https://[^[:space:]]+$' then raise exception 'Bukti pengembalian wajib diisi';end if;
  select * into strict origin from public.pc_entries where workspace_id=p_workspace and id=new_e.expense_id and kind='expense';
  if new_e.tx_date<origin.tx_date then raise exception 'Tanggal pengembalian sebelum pengeluaran';end if;
  select coalesce(sum(amount),0) into other_paid from public.pc_entries where expense_id=origin.id and id<>old_e.id;
  if other_paid+new_e.amount>origin.amount then raise exception 'Pengembalian melebihi pengeluaran';end if;
 else
  if exists(select 1 from public.pc_entries where expense_id=old_e.id and tx_date<new_e.tx_date) then raise exception 'Tanggal pengeluaran melewati pengembalian';end if;
  select coalesce(sum(amount),0) into other_paid from public.pc_entries where expense_id=old_e.id;
  if new_e.amount<other_paid then raise exception 'Pengeluaran lebih kecil dari dana yang telah dikembalikan';end if;
 end if;
 with revised as (select id,tx_date,created_at,kind,amount from public.pc_entries where workspace_id=p_workspace and id<>old_e.id union all select new_e.id,new_e.tx_date,new_e.created_at,new_e.kind,new_e.amount), balances as (select a.opening_balance+sum(case when kind='refund' then amount else -amount end) over(order by tx_date,created_at,id rows unbounded preceding) as balance from revised) select min(balance) into min_balance from balances;
 if min_balance<0 then raise exception 'Perubahan menyebabkan saldo kas negatif';end if;
 update public.pc_entries set tx_date=new_e.tx_date,description=new_e.description,amount=new_e.amount,reference=new_e.reference,notes=new_e.notes,evidence_name=new_e.evidence_name,evidence_url=new_e.evidence_url where id=old_e.id;
 insert into public.pc_entry_edits(workspace_id,entry_id,edited_by,before_values,after_values) values(p_workspace,old_e.id,auth.uid(),to_jsonb(old_e),to_jsonb(new_e));
end $$;
revoke all on function public.pc_edit_entry(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.pc_edit_entry(uuid,uuid,jsonb) to authenticated;
commit;
