import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const app=read('public/petty-cash.js');
const css=read('public/petty-cash.css');
const migration=read('sql/20261208_petty_user_titles.sql');
const section=(from,to)=>app.slice(app.indexOf(from),app.indexOf(to,app.indexOf(from)));

test('User & Access Management shows Jabatan on member cards and editable in add/edit user form',()=>{
 const access=section('function access(){','function openUser(');
 const open=section('function openUser(','async function saveUserJobTitle(');
 assert.ok(access.includes("userJobTitle(m.user_id)||'Jabatan belum diisi'"));
 assert.ok(access.includes('pc-user-job'));
 assert.ok(open.includes("field('job_title','Jabatan','text',userJobTitle(id)"));
 assert.ok(open.includes('maxlength="120"'));
 assert.ok(open.includes('jobTitleField+menus+level'));
 assert.ok(css.includes('.pc-user-job'));
});

test('Workspace job title is loaded for app users, persisted and demo-safe',()=>{
 const save=section('async function saveUserJobTitle(','async function saveUser(f){');
 assert.ok(app.includes("M.jobTitles=await get('pc_user_titles',filter)"));
 assert.ok(app.includes('jobTitles:M.jobTitles'));
 assert.ok(app.includes('M.jobTitles=d.jobTitles||[]'));
 assert.ok(app.includes('const userJobTitle=id=>{'));
 assert.ok(app.includes('const saved=M.jobTitles.find(row=>row.user_id===id);'));
 assert.ok(app.includes('return saved?String(saved.job_title||\'\').trim():'));
 assert.ok(save.includes('M.jobTitles=M.jobTitles.filter('));
 assert.ok(save.includes("store.rest('pc_user_titles','PATCH'"));
 assert.ok(save.includes("store.rest('pc_user_titles','POST'"));
 assert.ok(app.includes('await saveUserJobTitle(id,f.job_title)'));
 assert.ok(app.includes('await load();'));
});

test('Job titles are scoped per workspace and cannot be edited anonymously',()=>{
 assert.ok(migration.includes('CREATE TABLE IF NOT EXISTS public.pc_user_titles'));
 assert.ok(migration.includes('PRIMARY KEY(workspace_id,user_id)'));
 assert.ok(migration.includes('REFERENCES public.workspace_members(workspace_id,user_id) ON DELETE CASCADE'));
 assert.ok(migration.includes('ALTER TABLE public.pc_user_titles ENABLE ROW LEVEL SECURITY'));
 assert.ok(migration.includes('pc_titles_read'));
 assert.ok(migration.includes('public.pc_allowed(workspace_id)'));
 assert.ok(migration.includes('pc_titles_insert'));
 assert.ok(migration.includes('pc_titles_update'));
 assert.ok(migration.includes('public.pc_admin(workspace_id)'));
 assert.ok(migration.includes('REVOKE ALL ON public.pc_user_titles FROM PUBLIC,anon,authenticated'));
 assert.ok(migration.includes('ON CONFLICT(workspace_id,user_id) DO NOTHING'));
});

test('Administration two approval forms select existing active Petty Cash users and preserve persisted choices',()=>{
 const admin=section('function administration(){','function invokePettyPrint(');
 assert.ok(admin.includes("const people=M.members.filter(m=>adminMember(m)||grantFor(m.user_id)?.enabled)"));
 assert.ok(admin.includes("const monitoringPeople=people.filter"));
 assert.ok(admin.includes("const roleSelect=(label,name,list,selected)"));
 assert.ok(admin.includes("list.map(m=>opt(m.user_id,userOptionLabel(m.user_id),selected))"));
 for(const role of ["'officer_id'","'manager_id'","'prepared_id'","'reviewed_id'"])
  assert.ok(admin.includes(role),role);
 assert.ok(admin.includes('M.approvalRoles?.officer_id'));
 assert.ok(admin.includes('M.approvalRoles?.manager_id'));
 assert.ok(admin.includes('monitorRoles?.prepared_id'));
 assert.ok(admin.includes('monitorRoles?.reviewed_id'));
 assert.ok(admin.includes("field('external_approver_name'"));
 assert.ok(admin.includes("field('external_approver_title'"));
 assert.ok(admin.includes('values?.external_approver_name'));
 assert.ok(admin.includes('values?.external_approver_title'));
 assert.ok(admin.includes('Pengaturan tersimpan:'));
 assert.ok(!admin.includes('printableNames'));
 assert.ok(!admin.includes("field('prepared_print_name'"));
 assert.ok(!admin.includes("field('reviewed_print_name'"));
});

test('Approval form saving keeps selected users and external approver without extra name overrides',()=>{
 const handler=section("if(id==='approval-roles')","if(id==='opening')");
 assert.ok(handler.includes("Object.fromEntries(keys.map(k=>[k,f[k]]))"));
 assert.ok(handler.includes("const data={prepared_id,reviewed_id,external_approver_name,external_approver_title}"));
 assert.ok(handler.includes("store.rest('pc_approval_roles','PATCH'"));
 assert.ok(handler.includes("store.rest('pc_monitoring_approval_roles','PATCH'"));
 assert.ok(handler.includes('await load()'));
 assert.ok(!handler.includes('const prepared_print_name='));
 assert.ok(!handler.includes('const reviewed_print_name='));
});

test('Printed Cash Opname and Monitoring contain actual approved full names and Jabatan without account annotation',()=>{
 const signatures=section('function signatureColumns(','const financeViews=');
 const cash=section('function printCash(c){','function render(){');
 const monitoring=section('function printMonitoring(){','function printCash(c){');
 assert.ok(app.includes("const personTitle=id=>userJobTitle(id)||'Jabatan belum diisi';"));
 assert.ok(signatures.includes("e(x.name||'[Nama Lengkap]')"));
 assert.ok(signatures.includes("e(x.titleRole||'[Jabatan]')"));
 assert.ok(!signatures.includes('verifiedName'));
 assert.ok(!signatures.includes('Akun yang menyetujui'));
 assert.ok(cash.includes('name:a[0].actor_name,titleRole:personTitle(a[0].actor_id)'));
 assert.ok(cash.includes('name:a[1].actor_name,titleRole:personTitle(a[1].actor_id)'));
 assert.ok(monitoring.includes('titleRole:personTitle(prepared?.actor_id||role.prepared_id)'));
 assert.ok(monitoring.includes('titleRole:personTitle(reviewed?.actor_id||role.reviewed_id)'));
 assert.ok(signatures.includes('Digital')===false||app.includes('Digital Approved'));
});
