import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mediaAverageMetricTimeline,mediaMetricTimeline} from '../public/media-utils.js';
const ui=readFileSync(new URL('../public/media-hub.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../public/media-hub.css',import.meta.url),'utf8');

test('Average Published metrics groups both platforms under one content before averaging',()=>{
 const publications=[
  {id:'ig1',content_id:'content-1',platform:'Instagram'},
  {id:'tt1',content_id:'content-1',platform:'TikTok'},
  {id:'ig2',content_id:'content-2',platform:'Instagram'}
 ];
 const metrics=[
  {publication_id:'ig1',observed_at:'2026-12-01T08:00:00+07:00',views:100,likes:10,comments:4,shares:2},
  {publication_id:'tt1',observed_at:'2026-12-01T09:00:00+07:00',views:200,likes:20,comments:2,shares:4},
  {publication_id:'ig2',observed_at:'2026-12-01T10:00:00+07:00',views:500,likes:40,comments:10,shares:8},
  {publication_id:'ig1',observed_at:'2026-12-02T08:00:00+07:00',views:180,likes:18,comments:7,shares:4}
 ];
 const avg=mediaAverageMetricTimeline(publications,metrics);
 assert.deepEqual(avg.map(x=>x.day),['2026-12-01','2026-12-02']);
 assert.equal(avg[0].contents,2);
 assert.equal(avg[0].views,400); // (100+200 + 500)/2
 assert.equal(avg[0].likes,35); // (10+20 + 40)/2
 assert.equal(avg[0].comments,8); // (4+2 + 10)/2
 assert.equal(avg[1].views,440); // (180+200 + 500)/2
 assert.equal(mediaMetricTimeline(publications.filter(p=>p.content_id==='content-1'),metrics)[1].views,380);
});

test('Average timeline excludes unpublished or unobserved content and does not double count snapshots',()=>{
 const publications=[
  {id:'one',content_id:'one'},
  {id:'two',content_id:'two'},
  {id:'unseen',content_id:'unseen'}
 ];
 const metrics=[
  {publication_id:'one',observed_at:'2026-12-01T09:00:00+07:00',views:10,likes:1,comments:0,shares:0},
  {publication_id:'one',observed_at:'2026-12-01T18:00:00+07:00',views:20,likes:3,comments:1,shares:1},
  {publication_id:'two',observed_at:'2026-12-02T08:00:00+07:00',views:40,likes:5,comments:3,shares:2},
  {publication_id:'out-of-scope',observed_at:'2026-12-01T12:00:00+07:00',views:10000}
 ];
 const avg=mediaAverageMetricTimeline(publications,metrics);
 assert.equal(avg[0].contents,1);
 assert.equal(avg[0].views,20);
 assert.equal(avg[1].contents,2);
 assert.equal(avg[1].views,30);
 assert.deepEqual(mediaAverageMetricTimeline(publications,[]),[]);
});

test('Scope filter determines only posts available to average chart',()=>{
 const all=[
  {id:'arf-post',content_id:'arf'},
  {id:'school-post',content_id:'school'}
 ];
 const metrics=[
  {publication_id:'arf-post',observed_at:'2026-12-01T07:00:00+07:00',views:200,likes:20,comments:10,shares:5},
  {publication_id:'school-post',observed_at:'2026-12-01T07:00:00+07:00',views:100,likes:10,comments:5,shares:2}
 ];
 assert.equal(mediaAverageMetricTimeline(all,metrics)[0].views,150);
 assert.equal(mediaAverageMetricTimeline(all.filter(p=>p.content_id==='arf'),metrics)[0].views,200);
 assert.equal(mediaAverageMetricTimeline(all.filter(p=>p.content_id==='school'),metrics)[0].views,100);
});

test('Review & Feedback renders both queues as adaptive four-column card grids',()=>{
 const review=ui.slice(ui.indexOf('function review(){'),ui.indexOf('const METRIC_SERIES='));
 assert.ok(review.includes("class=\"mh-review-card-grid\""));
 assert.ok(review.includes('mh-review-card-kind'));
 assert.ok(review.includes("button('Buka Kartu','review-open'"));
 assert.ok(review.includes("button('Buka Kartu','publication-preview'"));
 assert.ok(review.includes("button('Setujui','content-approve'"));
 assert.ok(review.includes("button('Revisi','content-revision'"));
 assert.ok(review.includes("button('Verifikasi','publication-verify'"));
 assert.ok(review.includes("button('Tolak','publication-reject'"));
 assert.match(css,/\.mh-review-card-grid\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 assert.ok(css.includes('@media(max-width:1250px)'));
 assert.ok(css.includes('@media(max-width:660px)'));
});

test('Performance Analytics weekly and monthly summaries use progress charts, not institution tables',()=>{
 const analytics=ui.slice(ui.indexOf('function analytics(){'),ui.indexOf('function administration(){'));
 assert.ok(analytics.includes("analyticsTargetChart(list)"));
 assert.ok(!analytics.includes("analyticsTargetChart(list,'week')"));
 assert.ok(analytics.includes('mh-analytics-month-only'));
 assert.ok(ui.includes('mh-target-track'));
 assert.ok(ui.includes('mh-target-fill'));
 assert.ok(!analytics.includes('scoreTable('));
 assert.ok(!analytics.includes('monthlyPerformanceSection()'));
 assert.ok(css.includes('.mh-analytics-target-grid{display:grid'));
 assert.ok(css.includes('.mh-target-track{height:9px'));
});

test('Content is chosen from Published metrics table rather than chart dropdown',()=>{
 const analytics=ui.slice(ui.indexOf('function analytics(){'),ui.indexOf('function administration(){'));
 assert.ok(analytics.includes('data-mh-plot-row data-id='));
 assert.ok(analytics.includes('role="button" tabindex="0" aria-pressed='));
 assert.ok(!analytics.includes("button(active?'Sedang Ditampilkan':'Tampilkan Grafik','analytics-plot-content'"));
 assert.ok(analytics.includes('mediaAverageMetricTimeline(posts,M.metrics)'));
 assert.ok(analytics.includes('mediaMetricTimeline(posts.filter(p=>p.content_id===selectedContent.id),M.metrics)'));
 assert.ok(analytics.includes("button('Kembali ke Grafik Rata-Rata','analytics-average')"));
 assert.ok(!analytics.includes("'metric_content'"));
 assert.ok(ui.includes("action==='analytics-plot-content'"));
 assert.ok(ui.includes("action==='analytics-average'"));
 assert.ok(css.includes('.mh-metric-selected-row'));
});

test('Analytics mean chart is filtered only by ARF / SCHOOL / selected institution, no author/platform picker',()=>{
 const start=ui.indexOf('function analytics(){'),end=ui.indexOf('function administration(){',start);
 const analytics=ui.slice(start,end);
 assert.ok(analytics.includes("M.scope==='ARF'&&content.scope!=='ARF'"));
 assert.ok(analytics.includes("M.scope==='SCHOOL'&&content.scope!=='SCHOOL'"));
 assert.ok(analytics.includes("M.school&&content.school_id!==M.school"));
 assert.ok(analytics.includes("content.school_id===userSchool()"));
 assert.ok(analytics.includes("content.status!=='Published'||content.archived_at"));
 assert.ok(ui.includes("M.view!=='Performance Analytics'?select("));
 assert.ok(ui.includes("M.view==='Performance Analytics'?'':select('Platform'"));
 assert.ok(ui.includes("if(M.view==='Performance Analytics'){M.userFilter='';M.platform='';M.metricContentFilter='';}"));
});
