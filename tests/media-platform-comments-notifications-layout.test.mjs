import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../public/media-hub.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../public/media-hub.css',import.meta.url),'utf8');
const sql=readFileSync(new URL('../sql/20261201_media_platform_comments_notifications.sql',import.meta.url),'utf8');

test('Every Media Management navigation item has a corresponding icon',()=>{
 const start=app.indexOf('const MEDIA_ICONS=');
 const end=app.indexOf('function mediaIcon',start);
 const icons=app.slice(start,end);
 const match=app.match(/const MENU=\[([^\]]+)\]/);
 assert.ok(match,'Menu list must exist');
 const items=[...match[1].matchAll(/'([^']+)'/g)].map(x=>x[1]);
 assert.equal(items.length,10);
 for(const item of items)assert.ok(icons.includes("'"+item+"'"),'Missing icon for '+item);
 assert.ok(app.includes("'+mediaIcon(label)+'"));
});
test('Platform plan belongs to Content Workspace content, is mandatory and respects existing publications',()=>{
 assert.match(sql,/ADD COLUMN IF NOT EXISTS planned_platforms text\[\]/);
 assert.match(app,/name="planned_platforms"/);
 assert.ok(app.includes("if(!planned.length||planned.some("));
 assert.ok(app.includes("Platform yang telah memiliki riwayat publikasi"));
 assert.ok(app.includes("planned_platforms:planned"));
 assert.ok(app.includes("!content.planned_platforms.includes(values.platform)"));
 assert.ok(app.includes('platformChips(c)'));
});
test('Content conversation supports create, edit, mentions and persistent notifications',()=>{
 assert.ok(app.includes("contentCommentsPanel(c)"));
 assert.ok(app.includes("Tag Pembuat / PIC"));
 assert.ok(app.includes("media_content_comments','POST'"));
 assert.ok(app.includes("mention_user_id:mentionUserId||null"));
 assert.ok(app.includes("saveComment(contentId,draftComment.body,draftComment.mentionUserId)"));
 assert.ok(app.includes("notificationCenter()"));
 assert.ok(app.includes("action==='notification-open'"));
 assert.ok(app.includes("action==='notifications-read-all'"));
});
test('New comment/notification tables enforce row-level read/write boundaries',()=>{
 for(const table of ['media_content_comments','media_notifications']){
  assert.ok(sql.includes('ALTER TABLE public.'+table+' ENABLE ROW LEVEL SECURITY'));
 }
 assert.ok(sql.includes('author_id=(select auth.uid())'));
 assert.ok(sql.includes('recipient_user_id=(select auth.uid())'));
 assert.ok(sql.includes('GRANT SELECT, UPDATE(read_at)'));
 assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.media_comment_alert()'));
 assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.media_content_alert()'));
 assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.media_publication_alert()'));
});
test('Main page uses vertical Kanban and labeled tables without horizontal scrolling',()=>{
 assert.match(css,/\.mh-top\{position:sticky/);
 assert.match(css,/\.mh-board\{display:grid/);
 assert.match(css,/\.mh-table-wrap\{overflow-x:clip/);
 assert.match(css,/\.mh-dialog-grid\{display:grid/);
 assert.match(css,/\.mh-comments-panel\{/);
 assert.ok(app.includes('cell.dataset.label=headings[i]'));
});
