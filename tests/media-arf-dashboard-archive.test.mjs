import test from 'node:test';
import assert from 'node:assert/strict';
import {mediaArfContributorScores,mediaContentStatusCounts,mediaPicsForScope} from '../public/media-utils.js';

const people=[
 {id:'manager',full_name:'ARF Manager'},
 {id:'coordinator-a',full_name:'Coordinator A'},
 {id:'coordinator-b',full_name:'Coordinator B'},
 {id:'school',full_name:'School Coordinator'},
 {id:'inactive',full_name:'Inactive Coordinator'}
];
const members=[
 {user_id:'manager',role:'ARF_MANAGER',active:true},
 {user_id:'coordinator-a',role:'ARF_MEDIA_COORDINATOR',active:true},
 {user_id:'coordinator-b',role:'ARF_MEDIA_COORDINATOR',active:true},
 {user_id:'school',role:'SCHOOL_MEDIA_COORDINATOR',school_id:'school-1',active:true},
 {user_id:'inactive',role:'ARF_MEDIA_COORDINATOR',active:false}
];
const contents=[
 {id:'arf-1',scope:'ARF',created_by:'manager',assigned_to:'coordinator-a'},
 {id:'arf-2',scope:'ARF',created_by:'coordinator-b',assigned_to:'coordinator-b'},
 {id:'school-content',scope:'SCHOOL',school_id:'school-1',created_by:'school',assigned_to:'school'},
 {id:'archived',scope:'ARF',created_by:'coordinator-b',assigned_to:'coordinator-b',archived_at:'2026-11-01T00:00:00Z'}
];
const published=[
 {content_id:'arf-1',school_id:null,platform:'Instagram',verification_status:'verified',actual_at:'2026-11-02T09:00:00+07:00'},
 {content_id:'arf-2',school_id:null,platform:'TikTok',verification_status:'verified',actual_at:'2026-11-02T10:00:00+07:00'},
 {content_id:'school-content',school_id:'school-1',platform:'Instagram',verification_status:'verified',actual_at:'2026-11-02T12:00:00+07:00'},
 {content_id:'archived',school_id:null,platform:'TikTok',verification_status:'verified',actual_at:'2026-11-02T13:00:00+07:00'}
];

test('ARF dashboard shows only users assigned as PIC, not content authors alone',()=>{
 const rows=mediaArfContributorScores(people,members,contents,published,[],'2026-11-02','week');
 assert.deepEqual(rows.map(row=>row.user_id),['coordinator-a','coordinator-b']);
 assert.equal(rows.find(row=>row.user_id==='coordinator-a').ig,1);
 assert.equal(rows.find(row=>row.user_id==='coordinator-b').tt,1);
 assert.equal(rows.reduce((sum,row)=>sum+row.ig+row.tt,0),2);
});

test('Selecting a designated PIC displays only that PIC in weekly and monthly ARF reports',()=>{
 const weekly=mediaArfContributorScores(people,members,contents,published,[],'2026-11-02','week','coordinator-b');
 const monthly=mediaArfContributorScores(people,members,contents,published,[],'2026-11','month','coordinator-b');
 assert.equal(weekly.length,1);
 assert.equal(monthly.length,1);
 assert.equal(weekly[0].coordinator,'Coordinator B');
 assert.equal(monthly[0].coordinator,'Coordinator B');
 assert.equal(monthly[0].tt,1);
 assert.equal(weekly[0].ig,0);
 assert.ok(monthly[0].quotaTT>weekly[0].quotaTT);
});


test('PIC candidates follow Content Workspace assignments and scope',()=>{
 assert.deepEqual(mediaPicsForScope(people,contents,'ARF').map(p=>p.id),['coordinator-a','coordinator-b']);
 assert.deepEqual(mediaPicsForScope(people,contents,'SCHOOL','school-1').map(p=>p.id),['school']);
 assert.deepEqual(mediaPicsForScope(people,contents,'ALL').map(p=>p.id),['coordinator-a','coordinator-b','school']);
 assert.deepEqual(mediaPicsForScope(people,contents,'ALL','school-1').map(p=>p.id),['school']);
});
test('A user who only authored a content is not a PIC selection or contributor',()=>{
 assert.equal(mediaPicsForScope(people,contents,'ARF').some(p=>p.id==='manager'),false);
 assert.equal(mediaArfContributorScores(people,members,contents,published,[],'2026-11','month','manager').length,0);
});

test('Archived contents are excluded from the donut status distribution',()=>{
 const result=mediaContentStatusCounts([
  {status:'Planned'},{status:'In Production'},{status:'Published'},
  {status:'Published',archived_at:'2026-11-30T07:00:00Z'}
 ]);
 assert.equal(result.total,3);
 assert.equal(result.rows.find(row=>row.status==='Published').count,1);
 assert.equal(result.rows.reduce((sum,row)=>sum+row.count,0),result.total);
});
