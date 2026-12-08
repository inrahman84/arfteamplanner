import {mediaDateRangeScore,mediaPeriodFor} from './media-utils.js';

// Based on the two-page 'Rekapitulasi Capaian Publikasi Media Sosial.pdf'
// supplied by ARF. Retain the five-column IG + five-column TikTok grouping,
// green table headings, ARF logo, and weekly/post/target/status structure.
export const REPORT_NAME='Rekapitulasi Capaian Publikasi Media Sosial';
export const RECAP_MAX_WEEKS_PER_SHEET=5;
const ARF_LOGO_SRC='data:image/png;base64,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';
const DAY_MS=86400000;
const dateUTC=s=>new Date(s+'T00:00:00Z');
const isoDay=d=>d.toISOString().slice(0,10);
const fmtMonths=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const indoDate=s=>{const [y,m,d]=s.split('-').map(Number);return d+' '+fmtMonths[m-1]+' '+y;};
const latin=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
 .replace(/[\u2013\u2014]/g,'-').replace(/[\u2018\u2019]/g,"'")
 .replace(/[^\x20-\x7E]/g,' ');

export function reportWeeks(from,to){
 const start=dateUTC(from),end=dateUTC(to);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||
  !Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||
  isoDay(start)!==from||isoDay(end)!==to||start>end)
  throw Error('Pilih tanggal mulai dan tanggal pelaporan yang valid.');
 const days=Math.round((end-start)/DAY_MS)+1;
 if(days>366)throw Error('Rentang laporan maksimal 366 hari.');
 const weeks=[];
 for(let i=0;i<days;i+=7){
  const begin=new Date(start.getTime()+i*DAY_MS);
  const finish=new Date(Math.min(end.getTime(),begin.getTime()+6*DAY_MS));
  weeks.push({index:weeks.length,from:isoDay(begin),to:isoDay(finish)});
 }
 return weeks;
}

export function recapWeekGroups(weeks,max=RECAP_MAX_WEEKS_PER_SHEET){
 if(!Number.isInteger(max)||max<1||max>5)throw Error('Jumlah kolom minggu tidak valid.');
 const groups=[];
 for(let start=0;start<weeks.length;start+=max)
  groups.push({start,weeks:weeks.slice(start,start+max)});
 return groups;
}
export function recapStatus(percentage){
 if(percentage===null||!Number.isFinite(percentage))return 'TANPA TARGET';
 if(percentage<100)return 'BELUM TERCAPAI';
 if(percentage===100)return 'TERCAPAI';
 return 'MELEBIHI CAPAIAN';
}
export function recapNote(ig,tt,targetIG,targetTT){
 if(targetIG+targetTT<=0)return 'Target publikasi belum diatur';
 const parts=[];
 for(const [platform,total,target] of [['Instagram',ig,targetIG],['TikTok',tt,targetTT]]){
  const delta=Number(total)-Number(target);
  if(delta<0)parts.push('Kurang '+platform+' '+Math.abs(delta)+' post');
  if(delta>0)parts.push('Lebih '+platform+' '+delta+' post');
 }
 return parts.length?parts.join('; '):'Target Instagram dan TikTok tercapai';
}

export function buildMediaRecap({from,to,schools=[],contents=[],publications=[],members=[],people=[],targets=[],onlySchool=null}={}){
 const weeks=reportWeeks(from,to);
 const validContents=contents.filter(c=>!c.archived_at);
 const byId=new Map(validContents.map(c=>[c.id,c]));
 const verified=publications.filter(p=>{
  const content=byId.get(p.content_id);
  if(!content||p.verification_status!=='verified'||!['Instagram','TikTok'].includes(p.platform)||!p.actual_at)return false;
  const day=mediaPeriodFor(p.actual_at).slice(0,10);
  return day>=from&&day<=to&&(!onlySchool||content.school_id===onlySchool);
 });
 const entities=schools.filter(s=>(!onlySchool||s.id===onlySchool)&&
  (s.active!==false||verified.some(p=>byId.get(p.content_id)?.school_id===s.id)))
  .map(s=>({id:s.id,name:s.name,regional:s.regional||'',scope:'SCHOOL'}));
 // The ARF Foundation uses its own PIC(s); do not silently count ARF posts
 // toward any school. Keep ARF hidden in a school-only report.
 if(!onlySchool&&validContents.some(c=>c.scope==='ARF'))
  entities.unshift({id:null,name:'ARF',regional:'Foundation',scope:'ARF'});
 const peopleNames=new Map(people.map(p=>[p.id,p.full_name||p.username||'']));
 const rows=entities.map(entity=>{
  const belongs=c=>entity.scope==='ARF'
   ?c?.scope==='ARF'
   :c?.scope==='SCHOOL'&&c.school_id===entity.id;
  const posts=verified.filter(p=>belongs(byId.get(p.content_id)));
  const assignedPICs=[...new Set([
   ...validContents.filter(belongs).map(c=>c.assigned_to).filter(Boolean)
  ])];
  // PIC belongs to the assigned_to field in Content Workspace. Only fall
  // back to the school's coordinator for schools with no assigned content.
  const backup=members.filter(m=>m.active!==false&&
   (entity.scope==='ARF'?m.role==='ARF_MEDIA_COORDINATOR':
    m.role==='SCHOOL_MEDIA_COORDINATOR'&&m.school_id===entity.id)).map(m=>m.user_id);
  const picIds=assignedPICs.length?assignedPICs:backup;
  const pic=picIds.map(id=>peopleNames.get(id)).filter(Boolean).join(', ')||'—';
  const igWeeks=weeks.map(w=>posts.filter(p=>p.platform==='Instagram'&&
   mediaPeriodFor(p.actual_at).slice(0,10)>=w.from&&mediaPeriodFor(p.actual_at).slice(0,10)<=w.to).length);
  const ttWeeks=weeks.map(w=>posts.filter(p=>p.platform==='TikTok'&&
   mediaPeriodFor(p.actual_at).slice(0,10)>=w.from&&mediaPeriodFor(p.actual_at).slice(0,10)<=w.to).length);
  // Same verified-only WIB counts and prorated target policy as the Dashboard.
  const score=mediaDateRangeScore(entity.id,from,to,
   posts.map(p=>({...p,school_id:entity.id})),targets);
  const goal=score.quotaIG+score.quotaTT;
  const exactPct=goal?(score.ig+score.tt)/goal*100:null;
  // Do not round 99.96% up to a misleading 100% or a slight surplus down
  // to 100%; status is based on the unrounded ratio.
  const percent=exactPct===null?null:exactPct<100?
   Math.floor(exactPct*10)/10:exactPct>100?
   Math.ceil(exactPct*10)/10:100;
  return {school:entity.name,regional:entity.regional,pic,
   igWeeks,ttWeeks,ig:score.ig,tt:score.tt,
   targetIG:score.quotaIG,targetTT:score.quotaTT,
   percentage:percent,status:recapStatus(exactPct),
   note:recapNote(score.ig,score.tt,score.quotaIG,score.quotaTT)};
 });
 return {title:REPORT_NAME,from,to,weeks,rows};
}

// Exactly the 18-column reference: 3 identities, 5+5 weekly output,
// 2 target posts, percentage, status and narrative. No extra totals columns.
export function recapColumnSpec(weekCount=5){
 if(!Number.isInteger(weekCount)||weekCount<1||weekCount>5)throw Error('Jumlah minggu tidak valid.');
 const start=[
  {key:'no',label:'No',weight:8},
  {key:'school',label:'Sekolah',weight:36},
  {key:'pic',label:'Pengguna (PIC)',weight:32}
 ];
 for(const platform of ['ig','tt']){
  for(let i=0;i<weekCount;i++)
   start.push({key:platform+i,label:'Week '+(i+1),weight:9.5});
 }
 return [...start,
  {key:'targetIG',label:'Target Post IG',weight:15},
  {key:'targetTT',label:'Target Post TikTok',weight:15},
  {key:'percentage',label:'Pencapaian',weight:14},
  {key:'status',label:'Status',weight:20},
  {key:'note',label:'Keterangan',weight:32}
 ];
}

function drawText(doc,value,x,y,w,h,{align='left',bold=false,size=7,color=[35,49,39],line=3.1}={}){
 doc.setFont('helvetica',bold?'bold':'normal');
 doc.setFontSize(size);doc.setTextColor(...color);
 const lines=doc.splitTextToSize(latin(value),Math.max(2,w-2.5));
 const top=y+Math.max(1,(h-lines.length*line)/2)+2.1;
 doc.text(lines,align==='center'?x+w/2:x+1.25,top,{align,lineHeightFactor:1.07});
}
const rowValue=(r,key,index,start)=>{
 if(key==='no')return String(index+1);
 if(key.startsWith('ig')&&/^ig\d$/.test(key))return String(r.igWeeks[start+Number(key.slice(2))]??0);
 if(key.startsWith('tt')&&/^tt\d$/.test(key))return String(r.ttWeeks[start+Number(key.slice(2))]??0);
 if(key==='percentage')return r.percentage===null?'—':r.percentage+'%';
 return r[key]??'—';
};
function columnsFor(doc,weekCount,W,margin){
 const spec=recapColumnSpec(weekCount),total=spec.reduce((sum,x)=>sum+x.weight,0),usable=W-2*margin;
 let x=margin;
 return spec.map(col=>{const width=col.weight/total*usable;const item={...col,x,width};x+=width;return item;});
}
const cellMeasure=(doc,value,w,size=7)=>doc.splitTextToSize(latin(value),Math.max(2,w-2.5)).length;
function rowHeight(doc,row,index,start,columns){
 let maxLines=1;
 for(const col of columns){
  const value=rowValue(row,col.key,index,start);
  const font=col.key==='note'?6.4:7;
  doc.setFont('helvetica','normal');doc.setFontSize(font);
  maxLines=Math.max(maxLines,cellMeasure(doc,value,col.width,font));
 }
 return Math.max(9.4,maxLines*3.15+3.1);
}
function pageHeader(doc,W,margin,data,group,first,index){
 const [deep,light]=[[21,103,43],[255,255,255]];
 doc.setFillColor(...deep);doc.rect(margin,9,W-2*margin,14,'F');
 doc.addImage(ARF_LOGO_SRC,'PNG',margin+4,10.5,34,11);
 doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(...light);
 doc.text('REKAPITULASI CAPAIAN PUBLIKASI MEDIA SOSIAL',margin+45,17.1);
 doc.setFont('helvetica','normal');doc.setFontSize(7.4);doc.setTextColor(33,46,37);
 doc.text('Periode: '+indoDate(data.from)+' sampai dengan '+indoDate(data.to),margin,28.8);
 if(group.start>0){
  doc.setFontSize(6.8);doc.setTextColor(89,109,92);
  doc.text('Lanjutan minggu '+(group.start+1)+'-'+(group.start+group.weeks.length),W-margin,28.8,{align:'right'});
 }
 const y=34,groupH=7,secondH=17,columns=columnsFor(doc,group.weeks.length,W,margin);
 doc.setFillColor(...deep);doc.rect(margin,y,W-2*margin,groupH+secondH,'F');
 doc.setDrawColor(133,151,136);doc.setLineWidth(.18);
 const weekly=group.weeks.length,igStart=3,ttStart=igStart+weekly;
 const drawBand=(i,count,label)=>{
  const x=columns[i].x,width=columns.slice(i,i+count).reduce((s,c)=>s+c.width,0);
  doc.setFont('helvetica','bold');doc.setFontSize(7.1);doc.setTextColor(255,255,255);
  doc.text(label,x+width/2,y+4.5,{align:'center'});
  doc.line(x,y+groupH,x+width,y+groupH);
 };
 drawBand(igStart,weekly,'Jumlah Post Instagram');
 drawBand(ttStart,weekly,'Jumlah Post TikTok');
 for(const column of columns){
  const isWeek=column.key.startsWith('ig')||column.key.startsWith('tt');
  const cy=isWeek?y+groupH:y;
  const ch=isWeek?secondH:groupH+secondH;
  doc.setDrawColor(135,155,137);doc.rect(column.x,cy,column.width,ch);
  const label=isWeek?'Week '+(group.start+Number(column.key.slice(2))+1):column.label;
  drawText(doc,label,column.x,cy,column.width,ch,
   {align:'center',bold:true,size:isWeek?6.4:column.key==='note'?6.5:6.8,
    color:[255,255,255],line:3.05});
 }
 return {columns,nextY:y+groupH+secondH};
}
function printRow(doc,row,index,start,columns,y,h){
 const left=columns[0].x,right=columns.at(-1).x+columns.at(-1).width;
 if(index%2){doc.setFillColor(249,252,249);doc.rect(left,y,right-left,h,'F');}
 doc.setDrawColor(168,177,168);doc.setLineWidth(.17);
 for(const col of columns){
  doc.rect(col.x,y,col.width,h);
  const center=col.key==='no'||col.key==='percentage'||col.key==='status'||
   col.key==='targetIG'||col.key==='targetTT'||/^ig\d$/.test(col.key)||/^tt\d$/.test(col.key);
  drawText(doc,rowValue(row,col.key,index,start),col.x,y,col.width,h,
   {align:center?'center':'left',bold:col.key==='school',size:col.key==='note'?6.4:6.7,
    line:3.1});
 }
}
function printSignatures(doc,data,signatures,W,margin){
 const y=177,cols=[margin,margin+(W-2*margin)/3,margin+2*(W-2*margin)/3];
 doc.setFont('helvetica','normal');doc.setFontSize(7.2);doc.setTextColor(41,63,45);
 doc.text(latin((signatures.city||'[Kota]')+', '+indoDate(data.to)),W-margin,y,{align:'right'});
 const labels=['Disusun oleh','Diperiksa oleh','Disetujui oleh'];
 const names=[signatures.prepared_name,signatures.checked_name,signatures.approved_name];
 const titles=['Koordinator Media Sosial','Kepala Tata Usaha','Manajer ARF'];
 for(let i=0;i<3;i++){
  doc.setFont('helvetica','normal');doc.setFontSize(7.8);doc.setTextColor(31,49,35);
  doc.text(labels[i],cols[i]+2,y+6);
  doc.setFont('helvetica','bold');doc.setFontSize(7.8);
  doc.text(doc.splitTextToSize(latin(names[i]||'[Nama Lengkap]'),(W-2*margin)/3-4),
   cols[i]+2,y+23);
  doc.setFont('helvetica','normal');doc.setFontSize(7.1);
  doc.text(titles[i],cols[i]+2,y+29);
 }
}
export function saveMediaRecapPdf(PDF,data,signatures={}){
 if(!data||!Array.isArray(data.rows)||!Array.isArray(data.weeks)||!data.weeks.length)
  throw Error('Data laporan rekapitulasi tidak lengkap.');
 const doc=new PDF({orientation:'landscape',unit:'mm',format:'letter',compress:true});
 const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight();
 const margin=7,groups=recapWeekGroups(data.weeks);
 // Each page repeats the two-level green grouped heading and all table labels.
 // Dynamic row heights avoid truncating school/PIC/notes. Reserve a protected
 // footer for approval signatures on the FINAL page.
 const pages=[];
 for(const group of groups){
  const columns=columnsFor(doc,group.weeks.length,W,margin);
  let current=[],y=58;
  const flush=()=>{pages.push({group,items:current});current=[];y=58;};
  for(let i=0;i<data.rows.length;i++){
   const row=data.rows[i],h=rowHeight(doc,row,i,group.start,columns);
   if(current.length&&y+h>170)flush();
   current.push({row,index:i,height:h});y+=h;
  }
  if(current.length||!data.rows.length)flush();
 }
 for(let p=0;p<pages.length;p++){
  if(p>0)doc.addPage('letter','landscape');
  const page=pages[p],head=pageHeader(doc,W,margin,data,page.group,p===0,p);
  let y=head.nextY;
  for(const item of page.items){
   printRow(doc,item.row,item.index,page.group.start,head.columns,y,item.height);
   y+=item.height;
  }
  doc.setFont('helvetica','normal');doc.setFontSize(6.1);doc.setTextColor(83,104,85);
  doc.text('Publikasi Verified (WIB) · Capaian dan target dihitung untuk rentang periode pelaporan.',margin,173);
  if(p===pages.length-1)printSignatures(doc,data,signatures,W,margin);
  doc.setFontSize(6.2);doc.setTextColor(90,102,91);
  doc.text('Halaman '+(p+1)+' / '+pages.length,W-margin,H-4.5,{align:'right'});
 }
 doc.save('Rekapitulasi_Capaian_Publikasi_Media_Sosial_'+data.from+'_sd_'+data.to+'.pdf');
}
