\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.pc_accounts(workspace_id,opening_date,opening_balance)
values ('20000000-0000-4000-8000-000000000001','2020-01-04',50000000);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$ begin
 if (select count(*) from public.pc_accounts)<>0 then raise exception 'Unauthorized account visibility'; end if;
 begin
 insert into public.pc_access(workspace_id,user_id) values ('20000000-0000-4000-8000-000000000001',auth.uid());
 raise exception 'Self-grant allowed' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
insert into public.pc_access(workspace_id,user_id) values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005');
insert into public.pc_approval_roles(workspace_id,officer_id,manager_id,director_id) values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000006');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
insert into public.pc_entries(id,workspace_id,tx_date,kind,description,amount)
values ('70000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','2020-01-04','expense','Synthetic expense',30000000);
insert into public.pc_entries(workspace_id,tx_date,kind,description,amount,expense_id,reference,evidence_name,evidence_url)
values ('20000000-0000-4000-8000-000000000001','2020-01-04','refund','Partial',10000000,'70000000-0000-4000-8000-000000000001','TEST1','Test proof','https://example.invalid/proof1');
do $$ begin
 if (select sum(case when kind='refund' then amount else -amount end) from public.pc_entries)<>-20000000 then raise exception 'Partial refund balance wrong'; end if;
 begin
 insert into public.pc_entries(workspace_id,tx_date,kind,description,amount,expense_id,reference,evidence_name,evidence_url)
 values ('20000000-0000-4000-8000-000000000001','2020-01-04','refund','Excess',20000001,'70000000-0000-4000-8000-000000000001','BAD','Test proof','https://example.invalid/proof');
 raise exception 'Over-refund accepted' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise; end if; end;
 begin
 update public.pc_entries set amount=1;
 raise exception 'History mutable' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise; end if; end;
end $$;
insert into public.pc_entries(workspace_id,tx_date,kind,description,amount,expense_id,reference,evidence_name,evidence_url)
values ('20000000-0000-4000-8000-000000000001','2020-01-04','refund','Final',20000000,'70000000-0000-4000-8000-000000000001','TEST2','Test proof','https://example.invalid/proof2');
insert into public.pc_counts(id,workspace_id,report_date,denominations)
values ('80000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','2020-01-04','{"100000":500}');
do $$ begin
 begin
 insert into public.pc_approvals(workspace_id,count_id,stage) values ('20000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000001','approved');
 raise exception 'Out of sequence approval accepted' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise; end if; end;
end $$;
insert into public.pc_approvals(workspace_id,count_id,stage) values ('20000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000001','prepared');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.pc_approvals(workspace_id,count_id,stage) values ('20000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000001','reviewed');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
insert into public.pc_approvals(workspace_id,count_id,stage) values ('20000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000001','approved');
do $$ begin if (select count(*) from public.pc_approvals)<>3 then raise exception 'Approval sequence failed';end if;end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$ begin
 if not exists(select 1 from public.pc_counts where physical_total=50000000 and book_balance=50000000 and difference=0 and pending_reimbursement=0) then raise exception 'Opname reconciliation wrong'; end if;
 begin
 insert into public.pc_entries(workspace_id,tx_date,kind,description,amount)
 values ('20000000-0000-4000-8000-000000000001','2020-01-04','expense','Closed period',1);
 raise exception 'Closed period accepted' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise; end if; end;
 begin
 insert into public.pc_counts(workspace_id,report_date,denominations) values ('20000000-0000-4000-8000-000000000001','2020-01-18','{"100000":500}');
 raise exception 'Skipped week accepted' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000007',true);
insert into public.pc_accounts(workspace_id,opening_date,opening_balance)
values ('20000000-0000-4000-8000-000000000002','2020-01-04',50000000);
do $$ begin
 if (select count(*) from public.pc_entries)<>0 then raise exception 'Cross workspace visibility'; end if;
 begin
 insert into public.pc_entries(workspace_id,tx_date,kind,description,amount,expense_id,reference,evidence_name,evidence_url)
 values ('20000000-0000-4000-8000-000000000002','2020-01-04','refund','Cross workspace',1,'70000000-0000-4000-8000-000000000001','BAD','Test proof','https://example.invalid/proof');
 raise exception 'Cross workspace refund accepted' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
update public.pc_access set enabled=false where workspace_id='20000000-0000-4000-8000-000000000001' and user_id='10000000-0000-4000-8000-000000000005';
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$ begin
 if (select count(*) from public.pc_entries)<>0 or (select count(*) from public.pc_counts)<>0 then raise exception 'Revocation failed';end if;
 begin
 insert into public.pc_entries(workspace_id,tx_date,kind,description,amount)
 values ('20000000-0000-4000-8000-000000000001','2020-01-05','expense','Revoked',1);
 raise exception 'Revoked insert allowed' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise; end if; end;
end $$;
reset role;
update public.profiles set full_name='Admin' where id='10000000-0000-4000-8000-000000000005';
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin
 update public.pc_access set enabled=true where workspace_id='20000000-0000-4000-8000-000000000001' and user_id='10000000-0000-4000-8000-000000000005';
 raise exception 'Generic Admin grant accepted' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise; end if; end;
end $$;
rollback;
