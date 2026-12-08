import test from 'node:test';
import assert from 'node:assert/strict';
import {
 REPORT_NAME,RECAP_MAX_WEEKS_PER_SHEET,reportWeeks,recapWeekGroups,
 recapColumnSpec,recapStatus,recapNote,buildMediaRecap,saveMediaRecapPdf
} from '../public/media-recap-report.js';

const ts=day=>day+'T10:00:00+07:00';
const schools=[{id:'sd-1',name:'SD Tanjung Sawit Abadi',regional:'Regional 2',active:true}];
const contents=[
 {id:'c1',scope:'SCHOOL',school_id:'sd-1',assigned_to:'pic1',created_by:'other'},
 {id:'c2',scope:'SCHOOL',school_id:'sd-1',assigned_to:'pic1',created_by:'other'},
 {id:'c3',scope:'SCHOOL',school_id:'sd-1',assigned_to:'pic1',created_by:'other'}
];
const pubs=[
 {content_id:'c1',platform:'Instagram',actual_at:ts('2026-11-20'),verification_status:'verified'},
 {content_id:'c1',platform:'TikTok',actual_at:ts('2026-11-20'),verification_status:'verified'},
 {content_id:'c2',platform:'Instagram',actual_at:ts('2026-11-27'),verification_status:'verified'},
 {content_id:'c3',platform:'TikTok',actual_at:ts('2026-12-20'),verification_status:'pending'}
];
const people=[{id:'pic1',full_name:'Ahmad Guru PIC'},{id:'other',full_name:'Penulis Bukan PIC'}];
const opts={from:'2026-11-20',to:'2026-12-20',schools,contents,publications:pubs,people};

test('Source is 2-page ARF green recap reference: optional five weeks per platform, no extra Total columns',()=>{
 assert.equal(REPORT_NAME,'Rekapitulasi Capaian Publikasi Media Sosial');
 assert.equal(RECAP_MAX_WEEKS_PER_SHEET,5);
 assert.equal(reportWeeks('2026-11-20','2026-12-20').length,5);
 const cols=recapColumnSpec(5);
 assert.equal(cols.length,18);
 assert.deepEqual(cols.slice(0,3).map(c=>c.label),['No','Sekolah','Pengguna (PIC)']);
 assert.equal(cols.filter(c=>/^ig\d$/.test(c.key)).length,5);
 assert.equal(cols.filter(c=>/^tt\d$/.test(c.key)).length,5);
 assert.deepEqual(cols.slice(-5).map(c=>c.label),
 ['Target Post IG','Target Post TikTok','Pencapaian','Status','Keterangan']);
 assert.ok(!cols.some(c=>/Total IG|Total TikTok/.test(c.label)));
 assert.equal(recapColumnSpec(4).length,16,'Fifth week is absent for four-week reports');
});

test('Periods split into consecutive 7-day ranges; optional Week 5 appears for the sample 31 days',()=>{
 const weeks=reportWeeks('2026-11-20','2026-12-20');
 assert.deepEqual(weeks[0],{index:0,from:'2026-11-20',to:'2026-11-26'});
 assert.deepEqual(weeks[1],{index:1,from:'2026-11-27',to:'2026-12-03'});
 assert.deepEqual(weeks[4],{index:4,from:'2026-12-18',to:'2026-12-20'});
 assert.equal(reportWeeks('2026-12-01','2026-12-28').length,4);
 assert.equal(recapWeekGroups(reportWeeks('2026-11-20','2027-01-03')).length,2);
 assert.deepEqual(recapWeekGroups(reportWeeks('2026-11-20','2027-01-03')).map(g=>g.weeks.length),[5,2]);
 assert.throws(()=>reportWeeks('2026-12-20','2026-11-20'),/valid/);
});

test('PIC is designated Content Workspace assignee, not merely content creator or every member',()=>{
 const data=buildMediaRecap({...opts,members:[
  {user_id:'other',school_id:'sd-1',role:'SCHOOL_MEDIA_COORDINATOR',active:true}]});
 assert.equal(data.rows.length,1);
 assert.equal(data.rows[0].school,'SD Tanjung Sawit Abadi');
 assert.equal(data.rows[0].pic,'Ahmad Guru PIC');
 assert.ok(!data.rows[0].pic.includes('Penulis Bukan PIC'));
});

test('Only verified post outputs count, with one Instagram and one TikTok for dual-platform content',()=>{
 const data=buildMediaRecap(opts);
 const r=data.rows[0];
 assert.equal(r.ig,2);
 assert.equal(r.tt,1);
 assert.deepEqual(r.igWeeks,[1,1,0,0,0]);
 assert.deepEqual(r.ttWeeks,[1,0,0,0,0]);
 assert.equal(r.igWeeks.reduce((s,x)=>s+x,0),r.ig);
 assert.equal(r.ttWeeks.reduce((s,x)=>s+x,0),r.tt);
 assert.equal(r.status,recapStatus(r.percentage));
 assert.ok(r.note.includes('Kurang Instagram'));
 assert.ok(r.note.includes('Kurang TikTok'));
});
test('Status labels and shortfalls/surpluses follow the provided threshold definitions',()=>{
 assert.equal(recapStatus(0),'BELUM TERCAPAI');
 assert.equal(recapStatus(99),'BELUM TERCAPAI');
 assert.equal(recapStatus(100),'TERCAPAI');
 assert.equal(recapStatus(101),'MELEBIHI CAPAIAN');
 assert.equal(recapStatus(null),'TANPA TARGET');
 assert.equal(recapNote(1,0,2,2),'Kurang Instagram 1 post; Kurang TikTok 2 post');
 assert.equal(recapNote(4,5,2,2),'Lebih Instagram 2 post; Lebih TikTok 3 post');
 assert.equal(recapNote(2,2,2,2),'Target Instagram dan TikTok tercapai');
});

class FakePDF {
 static last;
 constructor(opts){
  this.opts=opts;this.internal={pageSize:{getWidth:()=>279.4,getHeight:()=>215.9}};
  this.pages=[{strings:[],rects:[],images:[]}];this.page=0;this.font=7;
  FakePDF.last=this;
 }
 setFont(){} setFontSize(size){this.font=size;} setTextColor(){}
 setFillColor(){} setDrawColor(){} setLineWidth(){}
 splitTextToSize(value,w){
  const text=String(value??'');
  const max=Math.max(1,Math.floor(w/(Math.max(5,this.font)*.15)));
  const words=text.split(/\s+/);
  const lines=[];let line='';
  for(const word of words){
   if((line+' '+word).trim().length>max&&line){lines.push(line);line=word;}
   else line=(line+' '+word).trim();
  }
  lines.push(line);return lines;
 }
 rect(x,y,w,h,style){
  assert.ok(x>=0&&y>=0&&x+w<=279.41&&y+h<=215.91,'No geometry overflows page');
  this.pages[this.page].rects.push({x,y,w,h,style});
 }
 line(){}
 addImage(src,type,x,y,w,h){
  assert.ok(src.startsWith('data:image/png;base64,'));assert.equal(type,'PNG');
  this.pages[this.page].images.push({x,y,w,h,srcLen:src.length});
 }
 text(value,x,y){
  assert.ok(x>=0&&x<=279.41&&y>=0&&y<=215.91,'Text baseline within page');
  const lines=Array.isArray(value)?value:[value];
  this.pages[this.page].strings.push(...lines.map(String));
 }
 addPage(){this.pages.push({strings:[],rects:[],images:[]});this.page++;}
 save(name){this.filename=name;}
}
test('Saved print matches uploaded green letter-landscape reference, with a white ARF logo',()=>{
 const data=buildMediaRecap(opts);
 saveMediaRecapPdf(FakePDF,data,{city:'Pangkalan Bun',prepared_name:'Koordinator Satu',
  checked_name:'Kepala Tata Usaha',approved_name:'Manajer ARF'});
 const doc=FakePDF.last;
 assert.equal(doc.opts.format,'letter');
 assert.equal(doc.opts.orientation,'landscape');
 assert.equal(doc.pages.length,1);
 assert.equal(doc.pages[0].images.length,1,'Embedded official ARF logo');
 const shown=doc.pages[0].strings.join(' ').replace(/\s+/g,' ');
 for(const phrase of ['REKAPITULASI CAPAIAN PUBLIKASI MEDIA SOSIAL','Jumlah Post Instagram','Jumlah Post TikTok',
 'Week 5','Target Post IG','Target Post TikTok','Pencapaian','Status','Keterangan',
 'Koordinator Satu','Kepala Tata Usaha'])assert.ok(shown.includes(phrase),phrase);
 assert.ok(!shown.includes('Total IG'));
 assert.ok(!shown.includes('Total TikTok'));
 assert.match(doc.filename,/2026-11-20_sd_2026-12-20/);
});

test('Many schools paginate cleanly, repeat the header, and put signatures on final page only',()=>{
 const many={...opts,schools:Array.from({length:31},(_,i)=>({
  id:'s'+i,name:'SD Swasta Program ARF Nomor '+(i+1),regional:'R2',active:true
 })),contents:[],publications:[],people:[],members:[]};
 const d=buildMediaRecap(many);
 saveMediaRecapPdf(FakePDF,d,{city:'Kobar',prepared_name:'Satu',checked_name:'Dua',approved_name:'Tiga'});
 const out=FakePDF.last;
 assert.ok(out.pages.length>2,'Long table must continue onto later pages');
 for(const page of out.pages){
  assert.equal(page.images.length,1,'ARF logo and repeat header on each page');
  const strings=page.strings.join(' ');
  assert.ok(strings.includes('Jumlah Post Instagram'));
  assert.ok(strings.includes('Jumlah Post TikTok'));
 }
 assert.ok(out.pages.at(-1).strings.join(' ').includes('Disetujui oleh'));
 assert.ok(!out.pages[0].strings.join(' ').includes('Disetujui oleh'));
});
