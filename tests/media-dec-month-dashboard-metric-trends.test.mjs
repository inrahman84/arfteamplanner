import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 mediaWeeklyScore,mediaMonthlyScore,mediaMonthMondays,
 mediaMetricTimeline,mediaArfContributorScores
} from '../public/media-utils.js';

const app=readFileSync(new URL('../public/media-hub.js',import.meta.url),'utf8');
const styles=readFileSync(new URL('../public/media-hub.css',import.meta.url),'utf8');
const migration=readFileSync(new URL('../sql/20261202_media_metrics_observations.sql',import.meta.url),'utf8');

test('December 1 Verified posts belong to December monthly report despite Monday Nov 30 weekly period',()=>{
 const posts=['Instagram','TikTok'].map(platform=>({
  content_id:'school-post',school_id:'school-1',platform,verification_status:'verified',
  actual_at:'2026-12-01T10:00:00+07:00'
 }));
 const week=mediaWeeklyScore('school-1','2026-11-30',posts,[]);
 assert.equal(week.ig,1);assert.equal(week.tt,1);
 const dec=mediaMonthlyScore('school-1','2026-12',posts,[]);
 assert.equal(mediaMonthMondays('2026-12').length,4);
 assert.equal(dec.ig,1);assert.equal(dec.tt,1);
 assert.equal(dec.quotaIG,8);assert.equal(dec.quotaTT,8);
 assert.equal(dec.score,13);
 const nov=mediaMonthlyScore('school-1','2026-11',posts,[]);
 assert.equal(nov.ig,0);assert.equal(nov.tt,0);
});

test('Published local month uses WIB even for a UTC timestamp near midnight',()=>{
 const post={school_id:'s',platform:'Instagram',verification_status:'verified',actual_at:'2026-11-30T17:30:00Z'};
 assert.equal(mediaMonthlyScore('s','2026-12',[post],[]).ig,1);
 assert.equal(mediaMonthlyScore('s','2026-11',[post],[]).ig,0);
});

test('Monthly pending is not Verified and November 30 remains in November',()=>{
 const posts=[
  {school_id:null,platform:'TikTok',verification_status:'pending',actual_at:'2026-12-02T09:00:00+07:00'},
  {school_id:null,platform:'Instagram',verification_status:'verified',actual_at:'2026-11-30T21:00:00+07:00'}
 ];
 const dec=mediaMonthlyScore(null,'2026-12',posts,[]);
 assert.equal(dec.ig,0);assert.equal(dec.tt,0);assert.equal(dec.pending,1);
 assert.equal(mediaMonthlyScore(null,'2026-11',posts,[]).ig,1);
});

test('ARF PIC monthly report follows actual publication month without attributing the creator',()=>{
 const people=[{id:'pic',full_name:'PIC'},{id:'author',full_name:'Author'}];
 const content=[{id:'c',scope:'ARF',created_by:'author',assigned_to:'pic'}];
 const posts=[{content_id:'c',school_id:null,platform:'Instagram',verification_status:'verified',actual_at:'2026-12-01T12:00:00+07:00'}];
 const rows=mediaArfContributorScores(people,[],content,posts,[],'2026-12','month','pic');
 assert.equal(rows.length,1);
 assert.equal(rows[0].ig,1);
 assert.equal(mediaArfContributorScores(people,[],content,posts,[],'2026-12','month','author').length,0);
});

test('Metric trend holds last measurement per published post and does not duplicate snapshots',()=>{
 const pubs=[{id:'ig',content_id:'c1'},{id:'tt',content_id:'c1'},{id:'other',content_id:'c2'}];
 const entries=[
  {publication_id:'ig',observed_at:'2026-12-01T10:00:00+07:00',views:100,likes:10,comments:2,shares:1},
  {publication_id:'tt',observed_at:'2026-12-01T11:00:00+07:00',views:50,likes:4,comments:1,shares:2},
  {publication_id:'ig',observed_at:'2026-12-02T08:00:00+07:00',views:150,likes:20,comments:4,shares:2},
  {publication_id:'ig',observed_at:'2026-12-02T11:00:00+07:00',views:180,likes:30,comments:5,shares:3},
  {publication_id:'other',observed_at:'2026-12-02T12:00:00+07:00',views:900,likes:90,comments:9,shares:9}
 ];
 const filtered=mediaMetricTimeline(pubs,entries,'c1');
 assert.deepEqual(filtered.map(row=>row.day),['2026-12-01','2026-12-02']);
 assert.equal(filtered[0].views,150);
 assert.equal(filtered[1].views,230);
 assert.equal(filtered[1].likes,34);
 assert.equal(filtered[1].comments,6);
 assert.equal(filtered[1].shares,5);
 const all=mediaMetricTimeline(pubs,entries);
 assert.equal(all[1].views,1130);
 assert.deepEqual(mediaMetricTimeline(pubs,[],''),[]);
});

test('Metric history migration is additive and chart reads all observations',()=>{
 assert.match(migration,/DROP CONSTRAINT IF EXISTS media_metrics_publication_id_key/);
 assert.match(migration,/CREATE INDEX IF NOT EXISTS media_metrics_post_observed_idx/);
 assert.ok(app.includes("mediaMetricTimeline(posts.filter(p=>p.content_id===selectedContent.id),M.metrics)"));
 assert.ok(app.includes("action==='analytics-plot-content'"));
 assert.ok(app.includes("mediaAverageMetricTimeline(posts,M.metrics)"));
 assert.ok(!app.includes("if(n==='metric_content')"));
 assert.ok(app.includes("await store.rest('media_metrics','POST'"));
 assert.ok(!app.includes("if(current)await createOrUpdate('media_metrics',record,current.id)"));
});

test('Line and Marks dashboard renders all four metrics as responsive SVG series',()=>{
 for(const key of ['views','likes','comments','shares'])assert.ok(app.includes("['"+key+"',"));
 assert.ok(app.includes('metricsLineMarks(timeline,key,label,color)'));
 assert.ok(app.includes('<circle cx='));
 assert.ok(app.includes('<path d='));
 assert.match(styles,/\.mh-metric-chart-grid\{display:grid/);
 assert.match(styles,/@media\(max-width:810px\)/);
});

test('Dashboard top/bottom card order and institution drilldown use selected school filter',()=>{
 const start=app.indexOf('function dashboard()');
 const end=app.indexOf('function scoreTable(',start);
 const body=app.slice(start,end);
 assert.ok(body.indexOf("contentProgressDonut()+actionQueue")>=0);
 assert.ok(body.indexOf("dashboardReviewQueue()+monthlyPerformanceSection()")>body.indexOf("contentProgressDonut()+actionQueue"));
 assert.ok(!body.includes("heading('Capaian Target Mingguan'"));
 assert.ok(app.includes("action==='dashboard-focus'"));
 assert.ok(app.includes('data-mh-action="dashboard-focus"'));
 assert.ok(app.includes("M.school=nextScope==='SCHOOL'?nextSchool:''"));
 assert.match(styles,/\.mh-dashboard-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test('Review and Feedback has a preview card to inspect before Approve or Revision',()=>{
 assert.ok(app.includes("button('Buka Kartu','review-open'"));
 assert.ok(app.includes('function reviewPreviewModal(c)'));
 assert.ok(app.includes('Checklist Kelayakan'));
 assert.ok(app.includes("button('Setujui → Scheduled','content-approve'"));
 assert.ok(app.includes("button('Minta Revisi','content-revision'"));
 assert.ok(app.includes("if(M.modal==='review-preview')return reviewPreviewModal(c)"));
});

test('Admin master school and account sections span full width, other cards keep their placement',()=>{
 assert.ok(app.includes('<section class="mh-card mh-admin-wide'));
 assert.equal(app.split('<section class="mh-card mh-admin-wide').length-1,4);
 assert.ok(styles.includes('.mh-admin-grid>.mh-admin-wide{grid-column:1 / -1}'));
 assert.ok(app.includes("heading('Target Mingguan'"));
 assert.ok(app.includes('<h3>Guidelines & Assets</h3>'));
});
