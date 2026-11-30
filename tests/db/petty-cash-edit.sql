\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.pc_accounts(workspace_id,opening_date,opening_balance) values('20000000-0000-4000-8000-000000000001','2020-01-04',50000000);
insert into public.pc_entries(id,workspace_id,tx_date,kind,description,amount) values('70000000-0000-4000-8000-000000000011','20000000-0000-4000-8000-000000000001','2020-01-04','expense','Edit test',10000000);
select public.pc_edit_entry('20000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000011','{"amount":12000000,"notes":"corrected"}');
do $$ begin
 if not exists(select 1 from public.pc_entries where amount=12000000 and notes='corrected') or not exists(select 1 from public.pc_entry_edits where before_values->>'amount'='10000000' and after_values->>'amount'='12000000') then raise exception 'Edit or audit failed';end if;
 begin
 perform public.pc_edit_entry('20000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000011','{"amount":60000000}');
 raise exception 'Negative balance accepted' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise;end if;end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$ begin
 begin
 perform public.pc_edit_entry('20000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000011','{"amount":1}');
 raise exception 'Unauthorized edit accepted' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise;end if;end;
end $$;
rollback;
