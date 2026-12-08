import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {moduleChoices,APP_MODULES} from '../public/module-navigation.js';
import {cashExpenseTrend} from '../public/petty-cash-utils.js';
import {reportWeeks,buildMediaRecap,REPORT_NAME} from '../public/media-recap-report.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const planner=read('public/app.js'),petty=read('public/petty-cash.js'),media=read('public/media-hub.js'),report=read('public/media-recap-report.js');
const sql=read('sql/20261207_workspace_roles_safe_removal.sql'),signatures=read('sql/20261207_media_report_signatures.sql');

test('Module registry is extensible and only returns allowed modules',()=>{
 assert.deepEqual(moduleChoices(['planner','media','petty_cash'],'media').map(x=>x.key),['planner','petty_cash']);
 assert.deepEqual(moduleChoices(['media'],'petty_cash').map(x=>x.key),['media']);
 assert.deepEqual(moduleChoices([],'planner'),[]);
 assert.ok(APP_MODULES.every(x=>x.key&&x.href&&x.label));
});

test('Cash trend sums expense amounts by transaction date, excludes refunds, sorts rows',()=>{
 const rows=[{kind:'expense',tx_date:'2026-12-05',amount:100000},
  {kind:'refund',tx_date:'2026-12-05',amount:50000},
  {kind:'expense',tx_date:'2026-12-03',amount:250000},
  {kind:'expense',tx_date:'2026-12-05',amount:200000}];
 assert.deepEqual(cashExpenseTrend(rows),[
  {date:'2026-12-03',amount:250000},
  {date:'2026-12-05',amount:300000}
 ]);
 assert.deepEqual(cashExpenseTrend(rows,'2026-12-04','2026-12-05'),[{date:'2026-12-05',amount:300000}]);
});

test('Petty Cash Dashboard includes marker-based line graph and module selector',()=>{
 assert.ok(petty.includes('cashExpenseChart(M.entries)'));
 assert.ok(petty.includes('cashExpenseTrend(entries)'));
 assert.ok(petty.includes('<circle cx='));
 assert.ok(petty.includes('moduleChoices(M.accessibleModules,'));
 assert.ok(petty.includes("ev.target.id==='pc-module-switch'"));
 assert.ok(!petty.includes('<a href="/">Kembali ke Planner</a></div></header>'));
});

test('Planner calendar compresses multi-day tasks and exposes overflow day agenda',()=>{
 const view=planner.slice(planner.indexOf('function monthCells('),planner.indexOf('function calendar(){'));
 assert.ok(view.includes('milestones=active.filter'));
 assert.ok(view.includes('milestones.slice(0,2)'));
 assert.ok(view.includes('cal-more'));
 assert.ok(planner.includes("case 'cal-day-details':"));
 assert.ok(planner.includes("calendarAgenda:{title:"));
 assert.ok(planner.includes("case 'cal-agenda-task':"));
});

test('Workspace permissions include RLS role matrix and safe member removal',()=>{
 assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.workspace_role_access'));
 assert.ok(sql.includes('ENABLE ROW LEVEL SECURITY'));
 assert.ok(sql.includes('workspace_change_member_role'));
 assert.ok(sql.includes('workspace_remove_member_safely'));
 assert.ok(sql.includes("member_role='super_admin'"));
 assert.ok(sql.includes("p_user=owner_id"));
 assert.ok(sql.includes("ON DELETE CASCADE"));
 assert.ok(planner.includes('function roleAccessMatrix()'));
 assert.ok(planner.includes('name="menu"'));
 assert.ok(planner.includes('name="module"'));
 assert.ok(planner.includes('name="delegate"'));
 assert.ok(planner.includes('workspace_role_access'));
 assert.ok(planner.includes("case 'remove-member':"));
 assert.ok(planner.includes('workspace_remove_member_safely'));
 assert.ok(planner.includes('workspace_change_member_role'));
});

test('Weekly report buckets are inclusive; two-page range when over four weeks',()=>{
 assert.equal(REPORT_NAME,'Rekapitulasi Capaian Publikasi Media Sosial');
 const weeks=reportWeeks('2026-12-01','2026-12-31');
 assert.equal(weeks.length,5);
 assert.deepEqual(weeks[0],{from:'2026-12-01',to:'2026-12-07',index:0});
 assert.deepEqual(weeks[4],{from:'2026-12-29',to:'2026-12-31',index:4});
 assert.throws(()=>reportWeeks('2026-12-31','2026-12-01'),/valid/);
});

test('PDF recap includes only Verified Instagram/TikTok and preserves PIC, targets and statuses',()=>{
 const contents=[{id:'c1',scope:'SCHOOL',school_id:'school1',assigned_to:'u1'},
  {id:'c2',scope:'SCHOOL',school_id:'school1',assigned_to:'u1'}];
 const publications=[
  {content_id:'c1',platform:'Instagram',actual_at:'2026-12-01T09:00:00+07:00',verification_status:'verified'},
  {content_id:'c1',platform:'TikTok',actual_at:'2026-12-01T09:00:00+07:00',verification_status:'verified'},
  {content_id:'c2',platform:'Instagram',actual_at:'2026-12-02T10:00:00+07:00',verification_status:'pending'}
 ];
 const data=buildMediaRecap({
  from:'2026-12-01',to:'2026-12-07',
  schools:[{id:'school1',name:'SD Contoh',active:true}],
  contents,publications,members:[{role:'SCHOOL_MEDIA_COORDINATOR',school_id:'school1',user_id:'u1',active:true}],
  people:[{id:'u1',full_name:'Guru Contoh'}],targets:[]
 });
 assert.equal(data.rows.length,1);
 const row=data.rows[0];
 assert.equal(row.school,'SD Contoh');assert.equal(row.pic,'Guru Contoh');
 assert.equal(row.ig,1);assert.equal(row.tt,1);
 assert.equal(row.targetIG,2);assert.equal(row.targetTT,2);
 assert.equal(row.percentage,50);assert.equal(row.status,'BELUM TERCAPAI');
 assert.deepEqual(row.igWeeks,[1]);assert.deepEqual(row.ttWeeks,[1]);
 assert.match(row.note,/Kurang Instagram 1 post/);
});

test('Media Hub export matches supplied template: period, four weeks, signature roles, Administration',()=>{
 for(const field of ['prepared_name','checked_name','approved_name','city'])assert.ok(signatures.includes(field));
 assert.ok(signatures.includes('ENABLE ROW LEVEL SECURITY'));
 assert.ok(signatures.includes('media_is_manager()'));
 assert.ok(media.includes("button('Unduh Rekapitulasi PDF','report-recap')"));
 assert.ok(media.includes("title='Rekapitulasi Capaian Publikasi Media Sosial'"));
 assert.ok(media.includes("if(form.id==='mh-recap-form')"));
 assert.ok(media.includes("if(form.id==='mh-report-settings-form')"));
 assert.ok(report.includes('Jumlah Post Instagram'));
 assert.ok(report.includes('Jumlah Post TikTok'));
 for(const name of ['Koordinator Media Sosial','Kepala Tata Usaha','Manajer ARF'])assert.ok(report.includes(name));
 assert.ok(report.includes("format:'letter'"));
});
