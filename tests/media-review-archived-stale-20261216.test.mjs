import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mediaIsPendingReview,mediaReviewBlockingReason} from '../public/media-utils.js';

const app=readFileSync(new URL('../public/media-hub.js',import.meta.url),'utf8');
const sw=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
const review=app.slice(app.indexOf('function review(){'),app.indexOf('const METRIC_SERIES='));
const action=app.slice(
 app.indexOf("if(action==='content-approve'||action==='content-revision'){"),
 app.indexOf("if(action==='publication-withdraw'){")
);
const pending={id:'1',title:'Konten TK',status:'In Review',review_status:'pending',archived_at:null};

test('Actual review state: archived In Review content is never eligible for reviewer buttons',()=>{
 const archived={...pending,archived_at:'2026-12-14T07:08:52Z'};
 assert.equal(mediaIsPendingReview(archived),false);
 assert.match(mediaReviewBlockingReason(archived),/diarsipkan/i);
 assert.equal(mediaIsPendingReview(pending),true);
 assert.equal(mediaReviewBlockingReason(pending),'');
 assert.equal(mediaIsPendingReview({...pending,status:'Scheduled'}),false);
 assert.equal(mediaIsPendingReview({...pending,review_status:'approved'}),false);
 assert.equal(mediaIsPendingReview(null),false);
});

test('Review list draws cards only for active pending review, not archived items',()=>{
 assert.ok(app.includes('const eligibleContents=()=>M.contents.filter(contentMatches);'));
 assert.ok(app.includes('if(!c||(!includeArchived&&c.archived_at))return false;'));
 assert.ok(review.includes('eligibleContents().filter(c=>mediaIsPendingReview(c)'));
 assert.ok(review.includes("button('Setujui','content-approve'"));
 assert.ok(review.includes("button('Revisi','content-revision'"));
 assert.ok(app.includes('const canReview=c=>mediaIsPendingReview(c)'));
});

test('Approve and Revision first check latest server content state before saving comments or sending audited decision',()=>{
 assert.ok(action.includes("store.rest('media_contents','GET'"));
 assert.ok(action.includes('review_status,archived_at,created_by,author_role,version'));
 assert.ok(action.indexOf("store.rest('media_contents','GET'")<action.indexOf('saveComment('));
 assert.ok(action.indexOf("store.rest('media_contents','GET'")<action.indexOf("store.rpc('media_review_content'"));
 assert.ok(action.includes('const liveBlock=mediaReviewBlockingReason(latest);'));
 assert.ok(action.includes('await refresh();'));
 assert.ok(action.includes('if(!canReview(latest))'));
 assert.ok(action.includes("p_decision:'approved'"));
 assert.ok(action.includes("if(action==='content-revision')return startModal('revision',latest)"));
 assert.ok(action.includes('status terbaru'));
});

test('Stale approval message clears previously displayed green success alert',()=>{
 assert.ok(app.includes("function busy(action){if(M.busy)return;M.busy=true;M.error='';M.toast='';render();"));
 assert.ok(app.includes("M.error=err.message||'Permintaan gagal.';M.toast='';"));
 assert.ok(app.includes("if(/Only content In Review can be reviewed|not assigned to review/i.test(error?.message||''))"));
 assert.ok(app.includes("Konten disetujui dan otomatis masuk Scheduled."));
 assert.ok(sw.includes('workflow-planner-media-review-stale-fix-20261216'));
});

test('The authoritative Supabase reviewer and permission checks stay in place',()=>{
 assert.ok(app.includes('canApproveSchool(c.school_id)'));
 assert.ok(app.includes('c.created_by===store.user?.id'));
 assert.ok(app.includes("c.author_role!=='ARF_MEDIA_COORDINATOR'||manager()"));
 assert.ok(action.includes("store.rpc('media_review_content'"));
 assert.ok(action.includes("p_decision:'approved'"));
 assert.ok(!action.includes("store.rest('media_contents','PATCH'"));
});
