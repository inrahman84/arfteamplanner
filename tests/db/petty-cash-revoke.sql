\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.pc_set_user_access('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005',array['opname','monitoring'],'officer_id');
select public.pc_revoke_user_access('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005');
do $$ begin
 if exists(select 1 from public.pc_access where user_id='10000000-0000-4000-8000-000000000005' and enabled) then raise exception 'Revoke failed';end if;
 if exists(select 1 from public.pc_approval_roles where officer_id='10000000-0000-4000-8000-000000000005') then raise exception 'Approval assignment remains';end if;
 if not exists(select 1 from public.workspace_members where workspace_id='20000000-0000-4000-8000-000000000001' and user_id='10000000-0000-4000-8000-000000000005') then raise exception 'Planner membership deleted';end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$ begin
 if public.pc_allowed('20000000-0000-4000-8000-000000000001') then raise exception 'Revoked user still allowed';end if;
 begin
 perform public.pc_revoke_user_access('20000000-0000-4000-8000-000000000001',auth.uid());
 raise exception 'Non-admin revoke accepted' using errcode='ZX001';
 exception when others then if sqlstate='ZX001' then raise;end if;end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.pc_set_user_access('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005',array['recap'],'');
do $$ begin if not exists(select 1 from public.pc_access where user_id='10000000-0000-4000-8000-000000000005' and enabled and menus=array['recap']::text[]) then raise exception 'Re-add failed';end if;end $$;
rollback;
