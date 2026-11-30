\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
-- Configure one user at a time, before an opening balance exists.
select public.pc_set_user_access('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005',array['opname','monitoring'],'officer_id');
do $$ begin if not exists(select 1 from public.pc_approval_roles where officer_id='10000000-0000-4000-8000-000000000005' and manager_id is null) then raise exception 'Individual setup failed';end if;end $$;
select public.pc_set_user_access('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',array['opname'],'manager_id');
insert into public.pc_accounts(workspace_id,opening_date,opening_balance) values('20000000-0000-4000-8000-000000000001','2020-01-04',50000000);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$ begin
 begin
 perform public.pc_set_user_access('20000000-0000-4000-8000-000000000001',auth.uid(),array['opname'],'manager_id');
 raise exception 'Non-admin grant accepted' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise;end if;end;
end $$;
insert into public.pc_counts(id,workspace_id,report_date,denominations) values('80000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','2020-01-04','{"100000":500}');
insert into public.pc_approvals(workspace_id,count_id,stage) values('20000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000002','prepared');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.pc_approvals(workspace_id,count_id,stage) values('20000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000002','reviewed');
do $$ begin
 if (select count(*) from public.pc_approvals where count_id='80000000-0000-4000-8000-000000000002')<>2 then raise exception 'Two stages failed';end if;
 begin
 insert into public.pc_approvals(workspace_id,count_id,stage) values('20000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000002','approved');
 raise exception 'Director stage still accepted' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise;end if;end;
end $$;
-- Can change assignment after review.
select public.pc_set_user_access('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',array['opname'],'');
rollback;
