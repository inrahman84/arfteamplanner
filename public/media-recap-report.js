import {mediaDateRangeScore,mediaPeriodFor} from './media-utils.js';

export const REPORT_NAME='Rekapitulasi Capaian Publikasi Media Sosial';
const ms=86400000;
const dayDate=s=>new Date(s+'T00:00:00Z');
const dayISO=d=>d.toISOString().slice(0,10);
export function reportWeeks(from,to){
 const start=dayDate(from),finish=dayDate(to);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||
  !Number.isFinite(start.getTime())||!Number.isFinite(finish.getTime())||
  dayISO(start)!==from||dayISO(finish)!==to||start>finish)throw Error('Pilih tanggal mulai dan tanggal pelaporan yang valid.');
 const span=Math.round((finish-start)/ms)+1;
 if(span>366)throw Error('Periode laporan maksimal 366 hari.');
 const result=[];
 for(let i=0;i<span;i+=7){
  const weekEnd=new Date(Math.min(start.getTime()+(i+6)*ms,finish.getTime()));
  result.push({from:dayISO(new Date(start.getTime()+i*ms)),to:dayISO(weekEnd),index:result.length});
 }
 return result;
}
export function buildMediaRecap({from,to,schools=[],contents=[],publications=[],members=[],people=[],targets=[],onlySchool=null}={}){
 const weeks=reportWeeks(from,to);
 const byId=new Map(contents.filter(c=>!c.archived_at).map(c=>[c.id,c]));
 const confirmed=publications.filter(p=>{
  const c=byId.get(p.content_id);
  return c&&p.verification_status==='verified'&&['Instagram','TikTok'].includes(p.platform)&&p.actual_at&&
   mediaPeriodFor(p.actual_at).slice(0,10)>=from&&mediaPeriodFor(p.actual_at).slice(0,10)<=to&&
   (!onlySchool||c.school_id===onlySchool);
 });
 const entities=schools.filter(s=>(!onlySchool||s.id===onlySchool)&&
  (s.active!==false||confirmed.some(p=>byId.get(p.content_id)?.school_id===s.id)));
 if(!onlySchool&&contents.some(c=>c.scope==='ARF'&&!c.archived_at))
  entities.unshift({id:null,name:'ARF',regional:'Foundation'});
 const peopleNames=new Map(people.map(p=>[p.id,p.full_name||p.username||'']));
 const grouped=entities.map(s=>{
  const posts=confirmed.filter(p=>byId.get(p.content_id)?.school_id===s.id&&
    (s.id!==null||byId.get(p.content_id)?.scope==='ARF'));
  const picIds=[...new Set([
   ...members.filter(m=>m.active!==false&&
    (s.id===null?m.role==='ARF_MEDIA_COORDINATOR':m.role==='SCHOOL_MEDIA_COORDINATOR'&&m.school_id===s.id)).map(m=>m.user_id),
   ...posts.map(p=>byId.get(p.content_id)?.assigned_to)
  ].filter(Boolean))];
  const pic=picIds.map(id=>peopleNames.get(id)).filter(Boolean).join(', ')||'—';
  const igWeeks=weeks.map(w=>posts.filter(p=>p.platform==='Instagram'&&
    mediaPeriodFor(p.actual_at).slice(0,10)>=w.from&&mediaPeriodFor(p.actual_at).slice(0,10)<=w.to).length);
  const ttWeeks=weeks.map(w=>posts.filter(p=>p.platform==='TikTok'&&
    mediaPeriodFor(p.actual_at).slice(0,10)>=w.from&&mediaPeriodFor(p.actual_at).slice(0,10)<=w.to).length);
  // Actual verified counts and proportional targets must use the same
  // inclusive WIB date range as the Dashboard custom-period view.
  const score=mediaDateRangeScore(s.id,from,to,
   posts.map(p=>({...p,school_id:s.id})),targets);
  const total=score.ig+score.tt,target=score.quotaIG+score.quotaTT;
  const percentage=target?Math.round(total/target*100):null;
  const status=percentage===null?'Tanpa Target':percentage>100?'Melampaui Ketercapaian':percentage===100?'Tercapai':'Belum Tercapai';
  const missing=[];
  if(score.neededIG)missing.push('Kurang IG '+score.neededIG);
  if(score.neededTT)missing.push('Kurang TikTok '+score.neededTT);
  const note=missing.length?missing.join('; '):percentage>100?'Publikasi melampaui target':'Target publikasi terpenuhi';
  return {school:s.name,regional:s.regional||'',pic,igWeeks,ttWeeks,ig:score.ig,tt:score.tt,
   targetIG:score.quotaIG,targetTT:score.quotaTT,percentage,status,note};
 });
 return {title:REPORT_NAME,from,to,weeks,rows:grouped};
}
const months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const indoDate=s=>{const [y,m,d]=s.split('-').map(Number);return d+' '+months[m-1]+' '+y;};
const ascii=v=>String(v??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[\u2013\u2014]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[^\x20-\x7E]/g,' ');
function cell(doc,text,x,y,width,height,{bold=false,align='left',size=7}={}){
 const value=ascii(text);
 doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(12,43,30);
 const lines=doc.splitTextToSize(value,Math.max(2,width-4)).slice(0,Math.max(1,Math.floor((height-2)/3.0)));
 doc.text(lines,x+(align==='center'?width/2:2),y+4,{align,baseline:'top',lineHeightFactor:1.1});
}
export function saveMediaRecapPdf(PDF,data,signatures={}){
 if(!data?.rows||!data?.weeks)throw Error('Data laporan kosong.');
 const doc=new PDF({orientation:'landscape',unit:'mm',format:'a3',compress:true});
 const W=420,H=297,margin=11,tableWidth=W-2*margin;
 const widths=[10,51,46,...Array(8).fill(10),20,20,19,19,21,31,81];
 const available=widths.reduce((a,b)=>a+b,0);
 const scaled=widths.map(w=>w*tableWidth/available);
 const x=[margin];for(const width of scaled)x.push(x.at(-1)+width);
 const groupSize=4,groups=[];
 for(let n=0;n<data.weeks.length;n+=groupSize)groups.push(data.weeks.slice(n,n+groupSize));
 if(!groups.length)groups.push([]);
 const rowsPerPage=13;
 let pageIndex=0;
 const totalPages=groups.length*Math.max(1,Math.ceil(data.rows.length/rowsPerPage));
 const make=(group,rows,groupIndex,last)=>{
  if(pageIndex++)doc.addPage('a3','landscape');
  doc.setFillColor(7,59,45);doc.rect(0,0,W,11,'F');
  doc.setFont('helvetica','bold');doc.setFontSize(12);doc.setTextColor(255,255,255);
  doc.text(REPORT_NAME,margin,7.6);
  doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(25,59,40);
  doc.text('Periode: '+indoDate(data.from)+' sampai dengan '+indoDate(data.to),margin,20);
  doc.text('Minggu '+(groupIndex*4+1)+'-'+(groupIndex*4+group.length)+' dari '+data.weeks.length,margin,26);
  doc.text('Halaman '+pageIndex+' / '+totalPages,W-margin,26,{align:'right'});
  const top=32,headH=19,rowH=13,colHeaders=[
   'No','Sekolah','Pengguna (PIC)',
   ...Array(4).fill(0).map((_,i)=>group[i]?'Week '+(groupIndex*4+i+1):'-'),
   ...Array(4).fill(0).map((_,i)=>group[i]?'Week '+(groupIndex*4+i+1):'-'),
   'Total IG','Total TikTok','Target IG','Target TikTok','Pencapaian','Status','Keterangan'
  ];
  doc.setFillColor(233,242,234);doc.rect(margin,top,tableWidth,headH,'F');
  doc.setDrawColor(142,157,145);doc.setLineWidth(.22);
  for(let i=0;i<scaled.length;i++){doc.rect(x[i],top,scaled[i],headH);cell(doc,colHeaders[i],x[i],top+8,scaled[i],headH-8,{bold:true,align:'center',size:i>=3&&i<=10?6.2:6.5});}
  const igStart=x[3],igW=x[7]-x[3],ttStart=x[7],ttW=x[11]-x[7];
  doc.setFont('helvetica','bold');doc.setFontSize(8);doc.setTextColor(7,59,45);
  doc.text('Jumlah Post Instagram',igStart+igW/2,top+5.3,{align:'center'});
  doc.text('Jumlah Post TikTok',ttStart+ttW/2,top+5.3,{align:'center'});
  rows.forEach((row,index)=>{
   const y=top+headH+index*rowH;
   if(index%2===1){doc.setFillColor(249,251,249);doc.rect(margin,y,tableWidth,rowH,'F');}
   const base=groupIndex*4;
   const vals=[
    String(groupIndex*0+index+1+(last.rowOffset||0)),row.school,row.pic,
    ...Array(4).fill(0).map((_,i)=>group[i]??false?row.igWeeks[base+i]||0:''),
    ...Array(4).fill(0).map((_,i)=>group[i]??false?row.ttWeeks[base+i]||0:''),
    row.ig,row.tt,row.targetIG,row.targetTT,row.percentage===null?'—':row.percentage+'%',
    row.status,row.note
   ];
   for(let col=0;col<scaled.length;col++){
    doc.rect(x[col],y,scaled[col],rowH);
    cell(doc,vals[col],x[col],y,scaled[col],rowH,{size:col===2||col===16?6.6:7,align:col>=3&&col<=14?'center':'left'});
   }
  });
  doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(87,102,91);
  doc.text('Capaian berdasarkan publikasi Verified pada tanggal terbit WIB. Target dihitung proporsional terhadap rentang tanggal.',margin,top+headH+rows.length*rowH+7);
  if(last.isLast){
   const sy=254,datestring=ascii((signatures.city||'[Nama Kota]')+', '+indoDate(data.to));
   doc.setTextColor(32,55,40);doc.setFontSize(9);doc.text(datestring,W-margin,sy,{align:'right'});
   const locations=[margin,margin+135,margin+270];
   const titles=['Disusun oleh','Diperiksa oleh','Disetujui oleh'];
   const names=[signatures.prepared_name,signatures.checked_name,signatures.approved_name];
   const roles=['Koordinator Media Sosial','Kepala Tata Usaha','Manajer ARF'];
   for(let n=0;n<3;n++){
    const xx=locations[n];doc.setFontSize(8.5);doc.setFont('helvetica','normal');
    doc.text(titles[n],xx,sy+5);
    doc.setFont('helvetica','bold');doc.text(ascii(names[n]||'[Nama Lengkap]'),xx,sy+26);
    doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text(roles[n],xx,sy+31);
   }
  }
 };
 groups.forEach((group,g)=>{
  const pages=Math.max(1,Math.ceil(data.rows.length/rowsPerPage));
  for(let p=0;p<pages;p++){
   const isLast=g===groups.length-1&&p===pages-1;
   make(group,data.rows.slice(p*rowsPerPage,(p+1)*rowsPerPage),g,{isLast,rowOffset:p*rowsPerPage});
  }
 });
 doc.save('Rekapitulasi_Capaian_Publikasi_Media_Sosial_'+data.from+'_sd_'+data.to+'.pdf');
}
