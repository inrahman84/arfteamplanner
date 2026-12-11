import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 mediaDateRangeScore,mediaMonthlyScore,mediaWeeklyScore,mediaArfContributorScores
} from '../public/media-utils.js';

const app=readFileSync(new URL('../public/media-hub.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../public/media-hub.css',import.meta.url),'utf8');
const posts=[
 {content_id:'a',school_id:'school-a',platform:'Instagram',verification_status:'verified',actual_at:'2026-12-01T11:00:00+07:00'},
 {content_id:'a',school_id:'school-a',platform:'TikTok',verification_status:'verified',actual_at:'2026-12-01T11:00:00+07:00'},
 {content_id:'b',school_id:'school-a',platform:'Instagram',verification_status:'verified',actual_at:'2026-11-30T22:00:00+07:00'},
 {content_id:'c',school_id:'school-a',platform:'TikTok',verification_status:'pending',actual_at:'2026-12-07T08:00:00+07:00'},
 {content_id:'d',school_id:'school-b',platform:'Instagram',verification_status:'verified',actual_at:'2026-12-01T12:00:00+07:00'}
];

test('Custom range 1-7 Dec counts verified posts by WIB date including a cross-week period',()=>{
 const r=mediaDateRangeScore('school-a','2026-12-01','2026-12-07',posts,[]);
 assert.equal(r.days,7);
 assert.equal(r.weeks,2);
 assert.equal(r.ig,1);
 assert.equal(r.tt,1);
 assert.equal(r.pending,1);
 assert.equal(r.quotaIG,2);
 assert.equal(r.quotaTT,2);
 assert.equal(r.neededIG,1);
 assert.equal(r.neededTT,1);
 assert.equal(r.score,50);
});

test('Monthly mode retains full December quota while custom range prorates only selected days',()=>{
 const monthly=mediaMonthlyScore('school-a','2026-12',posts,[]);
 assert.equal(monthly.ig,1);
 assert.equal(monthly.tt,1);
 assert.equal(monthly.quotaIG,8);
 assert.equal(monthly.quotaTT,8);
 const partial=mediaDateRangeScore('school-a','2026-12-01','2026-12-02',posts,[]);
 assert.equal(partial.quotaIG,1);
 assert.equal(partial.quotaTT,1);
 assert.equal(partial.ig,1);
 assert.equal(partial.tt,1);
 assert.equal(partial.score,100);
});

test('Date-range scoring prorates weekly target changes and rounds each platform upward',()=>{
 const targets=[
  {school_id:null,platform:'Instagram',quota:2,effective_from:'2026-01-01',active:true},
  {school_id:null,platform:'Instagram',quota:4,effective_from:'2026-12-07',active:true}
 ];
 const r=mediaDateRangeScore('school-a','2026-12-01','2026-12-07',[],targets);
 assert.equal(r.quotaIG,3);
 assert.equal(r.quotaTT,2);
});

test('Date range is inclusive, does not count other schools or pending toward verified totals',()=>{
 const one=mediaDateRangeScore('school-a','2026-12-01','2026-12-01',posts,[]);
 assert.equal(one.ig,1);
 assert.equal(one.tt,1);
 assert.equal(one.pending,0);
 const end=mediaDateRangeScore('school-a','2026-12-07','2026-12-07',posts,[]);
 assert.equal(end.ig,0);
 assert.equal(end.tt,0);
 assert.equal(end.pending,1);
 const other=mediaDateRangeScore('school-b','2026-12-01','2026-12-07',posts,[]);
 assert.equal(other.ig,1);
 assert.equal(other.tt,0);
});

test('Date-range input rejects bad dates, reversed dates and over-one-year spans',()=>{
 assert.throws(()=>mediaDateRangeScore('x','2026-12-07','2026-12-01'),/rentang tanggal/);
 assert.throws(()=>mediaDateRangeScore('x','2026-02-30','2026-03-01'),/rentang tanggal/);
 assert.throws(()=>mediaDateRangeScore('x','','2026-12-01'),/rentang tanggal/);
 assert.throws(()=>mediaDateRangeScore('x','2025-01-01','2026-12-31'),/366 hari/);
});

test('ARF PIC range rows credit assigned PIC only, not content creator',()=>{
 const people=[{id:'pic',full_name:'PIC A'},{id:'author',full_name:'Creator B'}];
 const contents=[{id:'arf-1',scope:'ARF',created_by:'author',assigned_to:'pic'}];
 const pubs=[
  {content_id:'arf-1',school_id:null,platform:'Instagram',verification_status:'verified',actual_at:'2026-12-01T09:00:00+07:00'},
  {content_id:'arf-1',school_id:null,platform:'TikTok',verification_status:'verified',actual_at:'2026-12-01T09:00:00+07:00'}
 ];
 const rows=mediaArfContributorScores(people,[],contents,pubs,[],
  {from:'2026-12-01',to:'2026-12-07'},'range','pic');
 assert.equal(rows.length,1);
 assert.equal(rows[0].ig,1);
 assert.equal(rows[0].tt,1);
 assert.equal(rows[0].quotaIG,2);
 assert.equal(mediaArfContributorScores(people,[],contents,pubs,[],
  {from:'2026-12-01',to:'2026-12-07'},'range','author').length,0);
});

test('Dashboard monthly card offers month or from/to dates without replacing Analytics month filter',()=>{
 for(const token of [
  "select('Jenis Periode','monthly_mode'",
  "input('Bulan Pelaporan','monthly_month'",
  "input('Dari Tanggal','monthly_from'",
  "input('Sampai Tanggal','monthly_to'",
  "if(n==='monthly_mode')",
  "if(n==='monthly_from')",
  "if(n==='monthly_to')",
  "M.view==='Performance Analytics'",
  "mediaDateRangeScore(s.id,period.from,period.to"
 ])assert.ok(app.includes(token),token);
 assert.ok(css.includes('.mh-monthly-period{display:grid'));
});

test('One semantic school-list table per Dashboard weekly and monthly card, not per-school cards',()=>{
 assert.ok(app.includes("if(M.view==='Dashboard')return dashboardSchoolTable(list);"));
 assert.ok(app.includes('function dashboardSchoolTable(list)'));
 assert.ok(app.includes('class="mh-school-table"'));
 assert.ok(app.includes("'<td class=\"mh-school-primary\">"));
 assert.ok(app.includes("'<tr>'+"));
 assert.ok(!app.includes('class="mh-school-card"'));
 assert.ok(css.includes('.mh-school-table tr{display:table-row'));
 assert.ok(css.includes('.mh-school-table-wrap{width:100%'));
 assert.ok(css.includes('.mh-school-mobile-detail{display:none}'));
});

test('Institution drilldown remains available in weekly and monthly table rows',()=>{
 assert.ok(app.includes('data-mh-action="dashboard-focus"'));
 assert.ok(app.includes("M.school=nextScope==='SCHOOL'?nextSchool:''"));
 assert.ok(css.includes('.mh-school-table .mh-institution-link'));
});
