import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mediaSortRows} from '../public/media-utils.js';
const app=readFileSync(new URL('../public/media-hub.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../public/media-hub.css',import.meta.url),'utf8');

test('Numeric-aware table sorting is stable in both directions',()=>{
 const rows=[{id:'a',title:'Konten 10'},{id:'b',title:'Konten 2'},{id:'c',title:'Konten 2'}];
 const getters={title:item=>item.title};
 assert.deepEqual(mediaSortRows(rows,'title','asc',getters).map(x=>x.id),['b','c','a']);
 assert.deepEqual(mediaSortRows(rows,'title','desc',getters).map(x=>x.id),['a','b','c']);
 assert.deepEqual(rows.map(x=>x.id),['a','b','c'],'Source array not mutated');
 assert.throws(()=>mediaSortRows(rows,'title','up',getters),/Invalid sort direction/);
 assert.throws(()=>mediaSortRows(rows,'status','asc',getters),/Invalid sort column/);
});
test('Date and missing-value sorting retains blanks last',()=>{
 const rows=[
  {id:'blank',day:null},
  {id:'last',day:Date.parse('2026-12-03T00:00:00Z')},
  {id:'first',day:Date.parse('2026-11-30T00:00:00Z')}
 ];
 const getters={day:item=>item.day};
 assert.deepEqual(mediaSortRows(rows,'day','asc',getters).map(x=>x.id),['first','last','blank']);
 assert.deepEqual(mediaSortRows(rows,'day','desc',getters).map(x=>x.id),['last','first','blank']);
});
test('Content Table and Published Content expose sorting in each column with mobile fallback',()=>{
 assert.ok(app.includes('function sortedContentRows(rows)'));
 assert.ok(app.includes('function sortedPublicationRows(rows)'));
 assert.ok(app.includes('function sortTableHeader(label,table,key)'));
 assert.ok(app.includes("columns.map(([label,key])=>sortTableHeader(label,'content',key))"));
 assert.ok(app.includes("columns.map(([label,key])=>sortTableHeader(label,'published',key))"));
 assert.ok(app.includes("mobileSortControls('content',columns)"));
 assert.ok(app.includes("mobileSortControls('published',columns)"));
 assert.ok(app.includes("if(action==='table-sort')"));
 assert.ok(app.includes("if(n&&(/^(sort_key_|sort_dir_)/).test(n))"));
 assert.match(css,/\.mh-sort-header\{/);
 assert.match(css,/@media\(max-width:1100px\)/);
 assert.ok(app.includes('aria-sort='));
});
test('Published metric graph uses hovered clickable accessible row, not a graph button',()=>{
 assert.ok(app.includes('data-mh-plot-row data-id='));
 assert.ok(app.includes('role="button" tabindex="0" aria-pressed='));
 assert.ok(app.includes("const row=e.target.closest('[data-mh-plot-row]')"));
 assert.ok(app.includes("e.target.closest('button,a,input,select,textarea,label,[data-mh-action]')"));
 assert.ok(app.includes("(e.key==='Enter'||e.key===' ')"));
 assert.ok(app.includes("handleAction('analytics-plot-content',row)"));
 assert.ok(!app.includes("button(active?'Sedang Ditampilkan':'Tampilkan Grafik'"));
 assert.match(css,/\.mh-table tbody tr\.mh-metric-click-row:hover\{/);
 assert.match(css,/\.mh-table tbody tr\.mh-metric-click-row:focus-visible\{/);
});
test('Reviewer Comment & Discussion offers @PIC/creator tags immediately in review preview modal',()=>{
 assert.ok(app.includes('function contentCommentsPanel(content)'));
 assert.ok(app.includes('const mentionIds=[...new Set([content.assigned_to,content.created_by||store.user?.id].filter(Boolean))]'));
 assert.ok(app.includes("'<option value=\"\">Tanpa tag</option>'+mentionIds.map"));
 assert.ok(app.includes("contentCommentsPanel(c)+'</div></div></div>'"));
 assert.ok(app.includes('Review Konten: '));
 assert.ok(app.includes("button('Kirim Komentar','comment-send')"));
 assert.ok(app.includes("saveComment(contentId,body,mentionId)"));
});
test('Reviewer approval or revision preserves and submits an optional draft comment with @mention',()=>{
 assert.ok(app.includes("const draftPanel=['content-approve','content-revision'].includes(button.dataset.mhAction)"));
 assert.ok(app.includes("body:draftPanel.querySelector('.mh-comment-draft')?.value"));
 assert.ok(app.includes("mentionId:draftPanel.querySelector('.mh-comment-tag')?.value"));
 assert.ok(app.includes('async function handleAction(action,element,reviewDraft=null)'));
 assert.ok(app.includes('if(reviewDraft?.body?.trim())await saveComment(content.id,reviewDraft.body,reviewDraft.mentionId)'));
 assert.ok(app.includes("if(action==='content-revision')return startModal('revision',content)"));
 assert.ok(app.includes("p_content:content.id,p_decision:'approved'"));
 assert.ok(app.includes('if(content?.archived_at)throw Error'));
});
