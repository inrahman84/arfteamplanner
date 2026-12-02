import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 mediaBuildPublicationProofs,mediaWeeklyScore,mediaMonthlyScore,mediaArfContributorScores
} from '../public/media-utils.js';

const accounts=[
 {id:'ig',platform:'Instagram',scope:'ARF',school_id:null,active:true},
 {id:'tt',platform:'TikTok',scope:'ARF',school_id:null,active:true},
 {id:'ig-school',platform:'Instagram',scope:'SCHOOL',school_id:'s1',active:true}
];
const fields={
 publish_url_Instagram:'https://www.instagram.com/p/EXAMPLE123/',
 publish_account_Instagram:'ig',
 publish_url_TikTok:'https://www.tiktok.com/@school/video/7000000000',
 publish_account_TikTok:'tt'
};

test('Instagram only: exactly one IG post, never TikTok',()=>{
 const result=mediaBuildPublicationProofs(['Instagram'],fields,accounts,[],'ARF',null,true);
 assert.equal(result.length,1);
 assert.equal(result[0].platform,'Instagram');
 assert.equal(result[0].account_id,'ig');
});

test('TikTok only: exactly one TikTok post, never Instagram',()=>{
 const result=mediaBuildPublicationProofs(['TikTok'],fields,accounts,[],'ARF',null,true);
 assert.equal(result.length,1);
 assert.equal(result[0].platform,'TikTok');
 assert.equal(result[0].account_id,'tt');
});

test('Both selected: atomic RPC payload contains one Instagram and one TikTok proof',()=>{
 const result=mediaBuildPublicationProofs(['Instagram','TikTok'],fields,accounts,[],'ARF',null,true);
 assert.deepEqual(result.map(p=>p.platform),['Instagram','TikTok']);
 assert.equal(result.length,2);
});

test('Initial dual publication requires both URLs and matching platform accounts',()=>{
 assert.throws(()=>mediaBuildPublicationProofs(
  ['Instagram','TikTok'],{...fields,publish_url_TikTok:''},accounts,[],'ARF',null,true
 ),/URL publikasi TikTok wajib/);
 assert.throws(()=>mediaBuildPublicationProofs(
  ['Instagram'],{...fields,publish_url_Instagram:fields.publish_url_TikTok},accounts,[],'ARF',null,true
 ),/instagram.com/);
 assert.throws(()=>mediaBuildPublicationProofs(
  ['TikTok'],{...fields,publish_account_TikTok:'ig'},accounts,[],'ARF',null,true
 ),/akun TikTok/);
 assert.throws(()=>mediaBuildPublicationProofs(
  ['Instagram'],{...fields,publish_account_Instagram:'ig-school'},accounts,[],'ARF',null,true
 ),/akun Instagram/);
});

test('Existing published IG is not sent twice when adding TikTok later',()=>{
 const existing=[{platform:'Instagram',public_url:fields.publish_url_Instagram,verification_status:'verified'}];
 const result=mediaBuildPublicationProofs(['Instagram','TikTok'],fields,accounts,existing,'ARF',null,false);
 assert.deepEqual(result.map(p=>p.platform),['TikTok']);
 assert.equal(mediaBuildPublicationProofs(['Instagram'],fields,accounts,existing,'ARF',null,false).length,0);
});

test('One content with verified IG and TikTok equals 1 IG plus 1 TikTok for the assigned PIC',()=>{
 const content={id:'content-both',scope:'ARF',assigned_to:'pic-a',created_by:'author-b'};
 const people=[{id:'pic-a',full_name:'PIC A'},{id:'author-b',full_name:'Author B'}];
 const posts=[
  {id:'post-ig',content_id:content.id,school_id:null,platform:'Instagram',verification_status:'verified',actual_at:'2026-12-01T09:00:00+07:00'},
  {id:'post-tt',content_id:content.id,school_id:null,platform:'TikTok',verification_status:'verified',actual_at:'2026-12-01T09:00:00+07:00'}
 ];
 const weekly=mediaWeeklyScore(null,'2026-11-30',posts,[]);
 assert.equal(weekly.ig,1);
 assert.equal(weekly.tt,1);
 const monthly=mediaMonthlyScore(null,'2026-12',posts,[]);
 assert.equal(monthly.ig,1);
 assert.equal(monthly.tt,1);
 // A Dec 1 post is not attributed to November despite Nov 30 weekly start.
 const november=mediaMonthlyScore(null,'2026-11',posts,[]);
 assert.equal(november.ig,0);
 assert.equal(november.tt,0);
 const rows=mediaArfContributorScores(people,[],[content],posts,[],'2026-11-30','week','pic-a');
 assert.equal(rows.length,1);
 assert.equal(rows[0].ig,1);
 assert.equal(rows[0].tt,1);
 assert.equal(mediaArfContributorScores(people,[],[content],posts,[],'2026-11-30','week','author-b').length,0);
});

test('Pending evidence is not credited until each platform is independently verified',()=>{
 const data=[
  {content_id:'c',school_id:null,platform:'Instagram',verification_status:'verified',actual_at:'2026-12-01T09:00:00+07:00'},
  {content_id:'c',school_id:null,platform:'TikTok',verification_status:'pending',actual_at:'2026-12-01T09:00:00+07:00'}
 ];
 const score=mediaWeeklyScore(null,'2026-11-30',data,[]);
 assert.equal(score.ig,1);
 assert.equal(score.tt,0);
 assert.equal(score.pending,1);
});

test('Content form renders platform-specific URL evidence and uses an atomic multi-post RPC',()=>{
 const js=readFileSync(new URL('../public/media-hub.js',import.meta.url),'utf8');
 assert.match(js,/<legend>Platform Konten<\/legend>/);
 assert.ok(!js.includes('Platform Konten · sejak Planned hingga Published'));
 assert.ok(js.includes('data-publish-evidence="'+ "'+platform+'" +'"'));
 assert.ok(js.includes("'publish_url_'+platform"));
 assert.ok(js.includes("'publish_account_'+platform"));
 assert.ok(js.includes('p_posts:publishPosts'));
 assert.ok(js.includes('const publishPosts=wantsPublish?mediaBuildPublicationProofs('));
 assert.ok(js.includes('panel.hidden=!active;'));
 assert.ok(!js.includes("p_posts:[{platform:values.publish_platform"));
});

test('Seven workflow columns share a single viewport row without horizontal scroll on desktop',()=>{
 const css=readFileSync(new URL('../public/media-hub.css',import.meta.url),'utf8');
 assert.match(css,/\.mh-board\{display:grid;grid-template-columns:repeat\(7,minmax\(0,1fr\)\)/);
 assert.match(css,/\.mh-board\{[^}]*overflow-x:clip/);
 assert.match(css,/@media \(max-width:800px\)/);
});
