import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mediaMonthBounds,mediaMonthlyScore,mediaRankMonthly,mediaReviewerQueue} from '../public/media-utils.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const app=read('public/media-hub.js');
const sql=read('sql/20261211_media_school_reviewer_assignments.sql');
const guard=read('sql/20261211_media_manager_role_guard.sql');
const styles=read('public/media-hub.css');
const members=[
 {user_id:'manager',role:'ARF_MANAGER',active:true},
 {user_id:'cA',role:'ARF_MEDIA_COORDINATOR',active:true},
 {user_id:'cB',role:'ARF_MEDIA_COORDINATOR',active:true},
 {user_id:'s1',role:'SCHOOL_MEDIA_COORDINATOR',school_id:'school1',active:true}
];
const people=[
 {id:'manager',full_name:'ARF Manager'},
 {id:'cA',full_name:'Koordinator A'},
 {id:'cB',full_name:'Koordinator B'},
 {id:'s1',full_name:'Sekolah Satu'}
];
const assignments=[
 {school_id:'school1',coordinator_id:'cA'},
 {school_id:'school2',coordinator_id:'cB'}
];
const contents=[
 {id:'review1',scope:'SCHOOL',school_id:'school1',status:'In Review',planned_at:'2026-12-10T08:00:00+07:00'},
 {id:'review2',scope:'SCHOOL',school_id:'school2',status:'In Review',planned_at:'2026-12-10T08:00:00+07:00'},
 {id:'orphan',scope:'SCHOOL',school_id:'school3',status:'In Review',planned_at:'2026-12-10T08:00:00+07:00'},
 {id:'arfReview',scope:'ARF',school_id:null,status:'In Review',planned_at:'2026-12-11T08:00:00+07:00'},
 {id:'already',scope:'SCHOOL',school_id:'school2',status:'Published',planned_at:'2026-12-05T08:00:00+07:00'},
 {id:'archive',scope:'SCHOOL',school_id:'school1',status:'In Review',archived_at:'2026-12-11T01:00:00Z',planned_at:'2026-12-10T08:00:00+07:00'}
];
const publications=[
 {id:'pending1',content_id:'review1',platform:'Instagram',verification_status:'pending',actual_at:'2026-12-10T10:00:00+07:00'},
 {id:'pending2',content_id:'review2',platform:'TikTok',verification_status:'pending',actual_at:'2026-12-10T10:00:00+07:00'},
 {id:'verified1',content_id:'already',platform:'Instagram',verification_status:'verified',verified_at:'2026-12-10T12:00:00+07:00',verified_by:'manager'},
 {id:'old',content_id:'review1',platform:'Instagram',verification_status:'pending',actual_at:'2026-11-10T10:00:00+07:00'}
];
const reviews=[
 {content_id:'review2',reviewer_id:'manager',decision:'feedback',created_at:'2026-12-10T10:30:00+07:00'},
 {content_id:'review1',reviewer_id:'cA',decision:'feedback',created_at:'2026-12-10T10:30:00+07:00'},
 {content_id:'review1',reviewer_id:'manager',decision:'feedback',created_at:'2026-11-10T10:30:00+07:00'}
];
const data={members,people,assignments,contents,publications,reviews,from:'2026-12-01',to:'2026-12-31'};

test('Monthly filter always covers calendar 1 through last date, including leap year',()=>{
 assert.deepEqual(mediaMonthBounds('2026-12'),{from:'2026-12-01',to:'2026-12-31'});
 assert.deepEqual(mediaMonthBounds('2028-02'),{from:'2028-02-01',to:'2028-02-29'});
 assert.throws(()=>mediaMonthBounds('2026-13'),/month/);
 const posts=[
  {school_id:'school1',platform:'Instagram',verification_status:'verified',actual_at:'2026-12-01T09:00:00+07:00'},
  {school_id:'school1',platform:'TikTok',verification_status:'verified',actual_at:'2026-12-31T23:30:00+07:00'},
  {school_id:'school1',platform:'TikTok',verification_status:'verified',actual_at:'2027-01-01T00:01:00+07:00'}
 ];
 const monthly=mediaMonthlyScore('school1','2026-12',posts,[]);
 assert.equal(monthly.ig,1);assert.equal(monthly.tt,1);
});

test('Ranking sorts beyond 100% first, then nearing maximum, then low achievement',()=>{
 const rows=[
  {school:{name:'Near'},ig:7,tt:7,quotaIG:8,quotaTT:8},
  {school:{name:'Exceeded'},ig:11,tt:8,quotaIG:8,quotaTT:8},
  {school:{name:'Low'},ig:1,tt:0,quotaIG:8,quotaTT:8},
  {school:{name:'No Target'},ig:0,tt:0,quotaIG:0,quotaTT:0}
 ];
 const sorted=mediaRankMonthly(rows);
 assert.deepEqual(sorted.map(r=>r.school.name),['Exceeded','Near','Low','No Target']);
 assert.ok(sorted[0].rawCompletion>100);
 assert.equal(sorted[1].rawCompletion,87.5);
 assert.equal(sorted[3].rawCompletion,null);
 assert.deepEqual(sorted.map(r=>r.rank),[1,2,3,4]);
 assert.equal(rows[0].rank,undefined,'Do not mutate original report rows');
});

test('Coordinator pending review and verification counts follow school assignments',()=>{
 const r=mediaReviewerQueue(data);
 assert.deepEqual(r.coordinators.map(x=>x.name),['Koordinator A','Koordinator B']);
 assert.equal(r.coordinators[0].pendingReview,1);
 assert.equal(r.coordinators[0].pendingVerification,1);
 assert.equal(r.coordinators[1].pendingReview,1);
 assert.equal(r.coordinators[1].pendingVerification,1);
 assert.equal(r.unassignedReview,2,'Manager owns ARF and unassigned school cases');
 assert.equal(r.unassignedVerification,0);
});

test('Higher-role review/verification history is attributed to actual Manager, not assigned coordinator',()=>{
 const r=mediaReviewerQueue(data);
 assert.equal(r.higher.length,1);
 assert.equal(r.higher[0].name,'ARF Manager');
 assert.equal(r.higher[0].reviewed,1,'Previous-month review is excluded');
 assert.equal(r.higher[0].verified,1);
 assert.ok(!r.higher.some(x=>x.userId==='cA'));
});

test('School/ARF scope and custom date range narrow queue without making up reviews',()=>{
 const school2=mediaReviewerQueue({...data,scope:'SCHOOL',schoolId:'school2'});
 assert.equal(school2.coordinators.find(x=>x.userId==='cA').total,0);
 assert.equal(school2.coordinators.find(x=>x.userId==='cB').total,2);
 assert.equal(school2.unassignedReview,0);
 const earlier=mediaReviewerQueue({...data,from:'2026-11-01',to:'2026-11-30'});
 assert.equal(earlier.coordinators.find(x=>x.userId==='cA').pendingVerification,1);
 assert.equal(earlier.higher[0].reviewed,1);
 const arf=mediaReviewerQueue({...data,scope:'ARF'});
 assert.equal(arf.unassignedReview,1);
 assert.equal(arf.coordinators.reduce((s,x)=>s+x.total,0),0);
});

test('Manager-only school assignment RPC and read-only RLS protect server data',()=>{
 for(const phrase of ['CREATE TABLE IF NOT EXISTS public.media_school_review_assignments',
  'school_id uuid PRIMARY KEY','coordinator_id uuid NOT NULL','ENABLE ROW LEVEL SECURITY',
  'GRANT SELECT ON public.media_school_review_assignments TO authenticated',
  'media_assign_coordinator_schools','IF NOT public.media_is_manager()',
  'ON CONFLICT(school_id) DO UPDATE','media_can_approve_school',
  "rec.scope='SCHOOL' AND NOT public.media_can_approve_school(rec.school_id)",
  'NOT public.media_can_approve_school(rec.school_id)'])
 assert.ok(sql.includes(phrase),phrase);
 assert.ok(!sql.includes('GRANT UPDATE ON public.media_school_review_assignments'));
 assert.ok(guard.includes("new.role='ARF_MANAGER'"));
 assert.ok(guard.includes('NOT public.media_is_manager()'));
});

test('Performance Analytics is monthly-only and displays date and full-month filters',()=>{
 assert.ok(app.includes("input('Bulan (1–akhir bulan)','analytics_month'"));
 assert.ok(app.includes("input('Mulai Tanggal','analytics_from'"));
 assert.ok(app.includes("input('Sampai Tanggal','analytics_to'"));
 assert.ok(!app.includes("input('Minggu (Senin)','filter_week'"));
 assert.ok(!app.includes("analyticsTargetChart(list,'week')"));
 assert.ok(app.includes("mediaRankMonthly(rows)"));
 assert.ok(app.includes('mh-analytics-month-only'));
 assert.ok(app.includes('if(n===\'analytics_month\')'));
 assert.ok(app.includes("if(n==='analytics_from')"));
 assert.ok(app.includes("if(n==='analytics_to')"));
 assert.match(styles,/\.mh-analytics-month-only\{grid-template-columns:minmax\(0,1fr\)/);
});

test('Dashboard shows coordinator names, pending counts, leadership actions, monthly period, no weekly section',()=>{
 const block=app.slice(app.indexOf('function dashboardReviewQueue(){'),app.indexOf('function dashboardSchoolTable('));
 assert.ok(block.includes("heading('Antrean Review & Verifikasi Koordinator'"));
 assert.ok(block.includes('data.coordinators.map'));
 assert.ok(block.includes('Review & Verifikasi oleh ARF Manager'));
 assert.ok(block.includes('dashboardReviewQueue()+monthlyPerformanceSection()'));
 assert.ok(block.includes("select('Jenis Periode','monthly_mode'")===false || app.includes("select('Jenis Periode','monthly_mode'"));
 assert.ok(!block.includes("heading('Capaian Target Mingguan'"));
 assert.ok(app.includes("input('Dari Tanggal','monthly_from'"));
 assert.ok(app.includes("input('Sampai Tanggal','monthly_to'"));
});

test('Manager Administration can assign multiple schools per coordinator and revoke via empty selection',()=>{
 assert.ok(app.includes("heading('Penugasan Review & Verifikasi Sekolah'"));
 assert.ok(app.includes("id=\"mh-review-assignment-'"));
 assert.ok(app.includes('name="school_id"'));
 assert.ok(app.includes('if(!manager())return'));
 assert.ok(app.includes("if(form.id?.startsWith('mh-review-assignment-'))"));
 assert.ok(app.includes("store.rpc('media_assign_coordinator_schools'"));
 assert.ok(app.includes("getAll('school_id')"));
 assert.ok(app.includes("M.reviewAssignments=central()?await store.rest('media_school_review_assignments'"));
 assert.ok(app.includes('canApproveSchool('));
 assert.ok(app.includes('canVerify(p)'));
 assert.ok(app.includes('canReview(c)'));
});

test('Monthly Analytics export uses same monthly period and ranked result rather than legacy weekly source',()=>{
 const exportBlock=app.slice(app.indexOf('async function exportReport(format){'),app.indexOf('function download(',app.indexOf('async function exportReport(format){')));
 assert.ok(exportBlock.includes('mediaRankMonthly(monthlyScores())'));
 assert.ok(exportBlock.includes('reportingBounds()'));
 assert.ok(!exportBlock.includes('scores()'));
 assert.ok(!exportBlock.includes('M.week'));
 const xlsx=read('public/media-export.js');
 assert.ok(xlsx.includes("'Peringkat'"));
 assert.ok(xlsx.includes("'Periode WIB'"));
});
