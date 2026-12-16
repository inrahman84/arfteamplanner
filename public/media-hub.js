
import {store,isConnected} from './store.js';
import {createLiveSync} from './live-sync.js';
import {safe,validAttachment} from './core.js';
import {createMediaPerformanceXlsx} from './media-export.js';
import {loadJsPDF} from './pdf-report.js';
import {moduleChoices} from './module-navigation.js';
import {buildMediaRecap,saveMediaRecapPdf} from './media-recap-report.js';
import {mediaWeekStart,mediaWeeklyScore,mediaMonthlyScore,mediaMonthMondays,mediaPeriodFor,mediaRoleLabel,mediaStatuses,mediaUsersForScope,mediaArfContributorScores,mediaContentStatusCounts,mediaPicsForScope,mediaBuildPublicationProofs,mediaMetricTimeline,mediaDateRangeScore,mediaAverageMetricTimeline,mediaSortRows,mediaMonthBounds,mediaRankMonthly,mediaReviewerQueue,mediaIsPendingReview,mediaReviewBlockingReason} from './media-utils.js';

const root=document.getElementById('media-root');
const PLATFORM=['Instagram','TikTok'];
const MEDIA_ICONS={
 'Dashboard':'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 'Content Workspace':'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M3 10h18"/>',
 'Content Calendar':'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>',
 'Content Table':'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
 'Published Content':'<path d="m4 12 4 4L20 4"/><path d="M20 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
 'Review & Feedback':'<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5A9 9 0 1 1 21 11.5Z"/><path d="M8 10h8M8 14h5"/>',
 'Performance Analytics':'<path d="M4 20V10M10 20V4M16 20v-8M22 20v-5"/>',
 'Administration':'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
 'User & Role Management':'<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 4a3 3 0 0 1 0 6M21 20v-2a6 6 0 0 0-4-5.7"/>',
 'Archive':'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>',
 'bell':'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>'
};
function mediaIcon(name){return '<svg aria-hidden="true" class="mh-icon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(MEDIA_ICONS[name]||'')+'</svg>';}
const platformLabels=c=>Array.isArray(c?.planned_platforms)&&c.planned_platforms.length?c.planned_platforms.join(' · '):'Platform belum dipilih';
function notificationCenter(){
 const unread=M.notifications.filter(n=>!n.read_at).length;
 return '<div class="mh-notifications"><button type="button" class="mh-notification-button" data-mh-action="notification-toggle" aria-label="Notifikasi'+(unread?' ('+unread+' belum dibaca)':'')+'" aria-expanded="'+String(M.notificationOpen)+'">'+mediaIcon('bell')+
 (unread?'<span class="mh-notification-badge">'+(unread>99?'99+':unread)+'</span>':'')+'</button>'+
 (M.notificationOpen?'<div class="mh-notification-panel" role="region" aria-label="Pusat notifikasi"><div class="mh-notification-head"><strong>Notifikasi</strong>'+button('Tandai semua dibaca','notifications-read-all')+'</div>'+
 (M.notifications.length?M.notifications.map(n=>'<button type="button" class="mh-notification-item '+(!n.read_at?'unread':'')+'" data-mh-action="notification-open" data-id="'+text(n.id)+'"><strong>'+text(n.message)+'</strong><span>'+text(M.contents.find(c=>c.id===n.content_id)?.title||'Konten')+'</span><small>'+fmt(n.created_at)+'</small></button>').join(''):'<p class="mh-note">Tidak ada notifikasi baru.</p>')+
 '</div>':'')+'</div>';
}

const MENU=['Dashboard','Content Workspace','Content Calendar','Content Table','Published Content','Review & Feedback','Performance Analytics','Administration','User & Role Management','Archive'];
const statusOptions=['Planned','In Production','In Review','Revision','Approved','Scheduled','Published'];
const M={comments:[],notifications:[],notificationOpen:false,availableModules:['media'],reportSettings:null,reviewAssignments:[],view:'Dashboard',member:null,profile:null,schools:[],accounts:[],targets:[],categories:[],contents:[],publications:[],metrics:[],reviews:[],members:[],people:[],school:'',platform:'',week:mediaWeekStart(),month:mediaPeriodFor(new Date()).slice(0,7),monthlyMode:'month',rangeFrom:mediaPeriodFor(new Date()).slice(0,7)+'-01',rangeTo:mediaPeriodFor(new Date()).slice(0,10),scope:'ALL',userFilter:'',metricContentFilter:'',tableSort:{content:{key:'planned_at',direction:'desc'},published:{key:'actual_at',direction:'desc'}},modal:null,editing:null,busy:false,error:'',toast:'',mobileMenu:false};
const central=()=>['ARF_MANAGER','ARF_MEDIA_COORDINATOR'].includes(M.member?.role);
const manager=()=>M.member?.role==='ARF_MANAGER';
const userSchool=()=>M.member?.role==='SCHOOL_MEDIA_COORDINATOR'?M.member.school_id:null;
const picCandidates=(scope,schoolId)=>{
 if(!central())return M.people.filter(p=>p.id===store.user?.id);
 if(scope==='SCHOOL'&&!schoolId)return [];
 return mediaUsersForScope(M.people,M.members,[],scope,scope==='SCHOOL'?schoolId:'');
};
const schoolBy=id=>M.schools.find(s=>s.id===id);
const personBy=id=>M.people.find(p=>p.id===id)?.full_name||M.members.find(m=>m.user_id===id)?.user_id?.slice(0,8)||'—';
const schoolName=id=>schoolBy(id)?.name||'ARF';
const accountLabel=a=>(a?.scope==='ARF'?'ARF':schoolName(a?.school_id))+' · '+(a?.platform||'');
const latestMetrics=id=>M.metrics.filter(m=>m.publication_id===id)
  .sort((a,b)=>new Date(b.observed_at)-new Date(a.observed_at)||
    new Date(b.updated_at)-new Date(a.updated_at))[0]||null;
const reviewFor=c=>{
 if(c?.author_role==='ARF_MEDIA_COORDINATOR')return 'ARF Manager';
 if(c?.scope==='SCHOOL'){
  const id=M.reviewAssignments.find(a=>a.school_id===c.school_id)?.coordinator_id;
  return id?'Koordinator ARF · '+personBy(id):'ARF Manager (sekolah belum ditugaskan)';
 }
 return 'ARF Manager';
};
const assignedSchoolReviewer=schoolId=>!!schoolId&&M.reviewAssignments.some(a=>
 a.school_id===schoolId&&a.coordinator_id===store.user?.id);
const canApproveSchool=schoolId=>manager()||central()&&(!schoolId||assignedSchoolReviewer(schoolId));
const canReview=c=>mediaIsPendingReview(c)&&central()&&canApproveSchool(c.school_id)&&
 !(c.created_by===store.user?.id&&c.author_role!=='ARF_MANAGER')&&
 (c.author_role!=='ARF_MEDIA_COORDINATOR'||manager());
const canVerify=p=>central()&&canApproveSchool(p?.school_id)&&p?.submitted_by!==store.user?.id;
const formatOptions=['Video Reels','Photo Feed Tunggal','Photo Feed Carousel'];
const text=safe;
const fmt=date=>date?new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Pontianak',day:'2-digit',month:'short',year:'numeric'}).format(new Date(date)):'—';
const escapeId=id=>encodeURIComponent(id);
const textLink=(url,label)=>validAttachment(url)&&url?'<a class="mh-link" href="'+text(url)+'" target="_blank" rel="noopener noreferrer">'+text(label||url)+'</a>':'—';
const button=(label,action,attrs='')=>'<button type="button" class="mh-btn" data-mh-action="'+action+'" '+attrs+'>'+label+'</button>';
const options=(data,selected,empty='',name='name')=>(empty?'<option value="">'+text(empty)+'</option>':'')+data.map(x=>'<option value="'+text(x.id)+'" '+(String(x.id)===String(selected||'')?'selected':'')+'>'+text(x[name])+'</option>').join('');
const input=(label,name,value='',type='text',extra='')=>'<label class="mh-field"><span>'+text(label)+'</span>'+(type==='password'?'<span class="mh-password-control"><input type="password" name="'+name+'" value="'+text(value||'')+'" '+extra+' /><button type="button" class="mh-password-toggle" data-mh-password-toggle aria-label="Tampilkan password" aria-pressed="false">Lihat</button></span>':'<input type="'+type+'" name="'+name+'" value="'+text(value||'')+'" '+extra+' />')+'</label>';
const select=(label,name,children,extra='')=>'<label class="mh-field"><span>'+text(label)+'</span><select name="'+name+'" '+extra+'>'+children+'</select></label>';
const fieldText=(label,name,value='',required=false)=>'<label class="mh-field"><span>'+text(label)+'</span><textarea name="'+name+'" rows="3" '+(required?'required':'')+'>'+text(value||'')+'</textarea></label>';
function busy(action){if(M.busy)return;M.busy=true;M.error='';M.toast='';render();Promise.resolve().then(action).catch(err=>{M.error=err.message||'Permintaan gagal.';M.toast='';console.error(err);render();}).finally(()=>{M.busy=false;render()});}
function notify(value){M.toast=value;M.error='';render();}
async function refresh(){
 const id=store.user?.id;if(!id)throw Error('Silakan login menggunakan akun WorkFlow Planner.');
 const own=await store.rest('media_members','GET','?select=*&user_id=eq.'+escapeId(id)+'&active=eq.true&limit=1');
 M.member=own[0]||null;
 if(!M.member){M.schools=[];M.contents=[];render();return;}
 const data=await Promise.all([
  store.getProfile(),store.rest('media_schools','GET','?select=*&order=name.asc&limit=500'),
  store.rest('media_accounts','GET','?select=*&order=platform.asc&limit=500'),
  store.rest('media_targets','GET','?select=*&order=effective_from.desc&limit=500'),
  store.rest('media_categories','GET','?select=*&order=name.asc'),
  store.rest('media_contents','GET','?select=*&order=created_at.desc&limit=1200'),
  store.rest('media_publications','GET','?select=*&order=created_at.desc&limit=2000'),
  store.rest('media_metrics','GET','?select=*&order=updated_at.desc&limit=2000'),
  store.rest('media_reviews','GET','?select=*&order=created_at.desc&limit=500'),
  store.rest('media_content_comments','GET','?select=*&order=created_at.asc&limit=1800'),
  store.rest('media_notifications','GET','?select=*&recipient_user_id=eq.'+escapeId(id)+'&order=created_at.desc&limit=120'),
  central()?store.rest('media_members','GET','?select=*&order=created_at.asc&limit=500'):Promise.resolve([]),
  central()?store.rest('profiles','GET','?select=id,username,full_name&order=full_name.asc&limit=500'):Promise.resolve([])
 ]);
 [M.profile,M.schools,M.accounts,M.targets,M.categories,M.contents,M.publications,M.metrics,M.reviews,M.comments,M.notifications,M.members,M.people]=data;
 // Legacy demonstration profiles are not assignable to new Media Hub work.
 M.people=M.people.filter(p=>!['admin','admin coba'].includes((p.full_name||'').trim().toLowerCase()));
 try{M.reportSettings=(await store.rest('media_report_settings','GET','?select=*&id=eq.1&limit=1'))[0]||null;}
 catch(error){M.reportSettings=null;console.warn('Report settings:',error?.message);}
 try{M.reviewAssignments=central()?await store.rest('media_school_review_assignments','GET',
  '?select=school_id,coordinator_id,updated_at&limit=500'):[];}
 catch(error){M.reviewAssignments=[];console.warn('School reviewer assignments:',error?.message);}
 if(!central())M.people=[{id:store.user.id,full_name:M.profile?.full_name||'My Account'}];
 if(!central())M.school=M.member.school_id;
 else if(M.school&&!M.schools.some(s=>s.id===M.school))M.school='';
 // Route availability is checked from the real memberships, not from a
 // generic Planner role. Never expose Petty Cash without an active grant.
 let memberships=[],pettyGrants=[];
 try{memberships=await store.rest('workspace_members','GET','?select=workspace_id,role&user_id=eq.'+escapeId(id)+'&limit=100');}catch(error){console.warn('Planner entitlement:',error?.message);}
 try{pettyGrants=await store.rest('pc_access','GET','?select=workspace_id,enabled&user_id=eq.'+escapeId(id)+'&enabled=eq.true&limit=100');}catch(error){console.warn('Petty Cash entitlement:',error?.message);}
 M.availableModules=['media',...(memberships.length?['planner']:[]),
  ...(pettyGrants.length||memberships.some(m=>['super_admin','admin'].includes(m.role))?['petty_cash']:[])];
 render();
}
const contentSchool=c=>c.scope==='ARF'?'ARF':schoolName(c.school_id);
const SCOPE_VIEWS=['Dashboard','Content Workspace','Content Calendar','Content Table','Published Content','Archive','Performance Analytics'];
const contentFiltered=()=>SCOPE_VIEWS.includes(M.view);
const scopedFilterUsers=()=>M.view==='Dashboard'
 ?mediaPicsForScope(M.people,M.contents,central()?M.scope:'SCHOOL',central()?M.school:userSchool())
 :mediaUsersForScope(M.people,M.members,M.contents,central()?M.scope:'SCHOOL',central()?M.school:userSchool());
const contentMatches=(c,includeArchived=false)=>{
 if(!c||(!includeArchived&&c.archived_at))return false;
 if(!central()&&c.school_id!==userSchool())return false;
 if(central()){
  if(contentFiltered()&&M.scope==='ARF'&&c.scope!=='ARF')return false;
  if(contentFiltered()&&M.scope==='SCHOOL'&&c.scope!=='SCHOOL')return false;
  if(M.school&&c.school_id!==M.school)return false;
 }
 if(contentFiltered()&&M.userFilter&&(M.view==='Dashboard'?c.assigned_to!==M.userFilter:(c.created_by!==M.userFilter&&c.assigned_to!==M.userFilter)))return false;
 return true;
};
const eligibleContents=()=>M.contents.filter(contentMatches);
const filteredPublications=()=>M.publications.filter(p=>
  (!M.platform||p.platform===M.platform)&&contentMatches(M.contents.find(c=>c.id===p.content_id)));
const publishedRecords=()=>filteredPublications().filter(p=>
 M.contents.some(c=>c.id===p.content_id&&c.status==='Published'&&!c.archived_at));
const targetPublications=()=>M.publications.filter(p=>{
 const content=M.contents.find(c=>c.id===p.content_id);
 if(central()&&contentFiltered()&&M.scope==='ARF'&&(!content||content.scope!=='ARF'||content.archived_at))return false;
 return !contentFiltered()||!M.userFilter||!!(content&&(M.view==='Dashboard'?content.assigned_to===M.userFilter:(content.created_by===M.userFilter||content.assigned_to===M.userFilter)));
});
const targetSchools=()=>{
 const schools=M.schools.filter(s=>s.active&&(!M.school||s.id===M.school)&&
   (!contentFiltered()||M.scope!=='ARF'));
 // ARF publications have a null school_id; keep their target distinct.
 if(central()&&contentFiltered()&&!M.school&&['ALL','ARF'].includes(M.scope))
  return [{id:null,name:'ARF',regional:'Yayasan'},...schools];
 return schools;
};
const arfContributorRows=(mode,period=mode==='week'?M.week:M.month)=>
 mediaArfContributorScores(M.people,M.members,M.contents,M.publications,M.targets,period,mode,M.userFilter);
const scores=()=>central()&&M.scope==='ARF'?arfContributorRows('week')
 :targetSchools().map(s=>({...mediaWeeklyScore(s.id,M.week,targetPublications(),M.targets),school:s}))
  .sort((a,b)=>(a.score??-1)-(b.score??-1));
const rangeSelected=()=>['Dashboard','Performance Analytics'].includes(M.view)&&M.monthlyMode==='range';
const reportingBounds=()=>rangeSelected()?{from:M.rangeFrom,to:M.rangeTo}:mediaMonthBounds(M.month);
const monthlyRangeError=()=>{
 if(!rangeSelected())return '';
 if(!M.rangeFrom||!M.rangeTo)return 'Pilih tanggal awal dan akhir.';
 const validDay=value=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
 };
 if(!validDay(M.rangeFrom)||!validDay(M.rangeTo))return 'Gunakan tanggal kalender yang valid.';
 const days=(Date.parse(M.rangeTo+'T00:00:00Z')-Date.parse(M.rangeFrom+'T00:00:00Z'))/86400000+1;
 if(!Number.isFinite(days)||days<1)return 'Tanggal akhir harus sama atau setelah tanggal awal.';
 if(days>366)return 'Rentang tanggal maksimal 366 hari.';
 return '';
};
const monthlyScores=()=>{
 const isRange=rangeSelected();
 if(isRange&&monthlyRangeError())return [];
 const period=isRange?{from:M.rangeFrom,to:M.rangeTo}:M.month;
 const rows=central()&&M.scope==='ARF'
  ?arfContributorRows(isRange?'range':'month',period)
  :targetSchools().map(s=>({
    ...(isRange?mediaDateRangeScore(s.id,period.from,period.to,targetPublications(),M.targets)
      :mediaMonthlyScore(s.id,M.month,targetPublications(),M.targets)),school:s
   }));
 return rows.sort((a,b)=>((a.school?.name||'').localeCompare(b.school?.name||'','id'))||
   (a.coordinator||'').localeCompare(b.coordinator||'','id'));
};
function shell(){
 const links=MENU.filter(n=>central()||!['Administration','User & Role Management'].includes(n)).map(label=>'<button type="button" class="mh-nav-link '+(label===M.view?'active':'')+'" data-mh-view="'+text(label)+'">'+mediaIcon(label)+'<span>'+text(label)+'</span></button>').join('');
 return '<div class="mh-shell"><aside class="mh-sidebar '+(M.mobileMenu?'show':'')+'"><div class="mh-brand"><span class="mh-mark">ARF</span><div>ARF <strong>Media Hub</strong><small>ONE FOUNDATION · ONE STANDARD</small></div></div><div class="mh-section-label">MODULES</div>'+
 moduleChoices(M.availableModules,'media').map(item=>
  '<a class="mh-module-link" href="'+item.href+'">'+text(item.icon)+' &nbsp; '+text(item.label)+'</a>').join('')+
 '<div class="mh-module-selected">◉ &nbsp; ARF Media Hub</div><div class="mh-section-label">MEDIA MANAGEMENT</div>'+links+'<div class="mh-side-foot"><span>'+text(M.profile?.full_name||'')+'</span><small>'+text(mediaRoleLabel(M.member?.role))+'</small><button type="button" class="mh-btn-outline" data-mh-action="logout">Sign out</button></div></aside><div class="mh-main"><header class="mh-top"><button class="mh-mobile-trigger" data-mh-action="menu">☰</button><div><span class="mh-overline">ARF MEDIA MANAGEMENT</span><h1>'+text(M.view)+'</h1></div><div class="mh-top-actions">'+notificationCenter()+'<a class="mh-top-module" href="/">Workflow Planner</a></div></header><div class="mh-body">'+(M.error?'<div class="mh-alert">'+text(M.error)+'</div>':'')+(M.toast?'<div class="mh-success">'+text(M.toast)+'</div>':'')+filters()+view()+'</div></div></div>'+modal();
}
function filters(){
 const supported=['Dashboard',...SCOPE_VIEWS,'Review & Feedback'];
 if(!supported.includes(M.view))return '';
 const isContent=contentFiltered();
 const availableUsers=isContent?scopedFilterUsers():[];
 const scopes=central()&&isContent
  ?select('Cakupan','filter_scope',
   '<option value="ALL" '+(M.scope==='ALL'?'selected':'')+'>Semua (ARF & Sekolah)</option>'+
   '<option value="ARF" '+(M.scope==='ARF'?'selected':'')+'>ARF</option>'+
   '<option value="SCHOOL" '+(M.scope==='SCHOOL'?'selected':'')+'>Sekolah/Institusi</option>')
  :!central()&&isContent?'<span class="mh-filter-chip">Cakupan: '+text(schoolName(userSchool()))+'</span>':'';
 const school=central()&&(!isContent||M.scope!=='ARF')
  ?select('Sekolah/Institusi','filter_school',options(M.schools,M.school,'Seluruh Sekolah/Institusi'))
  :(!central()&&!isContent?'<span class="mh-filter-chip">Sekolah/Institusi: '+text(schoolName(userSchool()))+'</span>':'');
 const user=isContent&&M.view!=='Performance Analytics'?select(M.view==='Dashboard'?'Pengguna (PIC)':'Pengguna (Pembuat/PIC)','filter_user',
  options(availableUsers,M.userFilter,'Semua Pengguna','full_name')):'';
 const platform=M.view==='Performance Analytics'?'':select('Platform','filter_platform','<option value="">Instagram & TikTok</option>'+
  PLATFORM.map(p=>'<option '+(p===M.platform?'selected':'')+'>'+p+'</option>').join(''));
 const dates=M.view==='Performance Analytics'?
  input('Bulan (1–akhir bulan)','analytics_month',M.month,'month')+
  input('Mulai Tanggal','analytics_from',reportingBounds().from,'date')+
  input('Sampai Tanggal','analytics_to',reportingBounds().to,'date'):'';
 return '<div class="mh-filterbar">'+scopes+school+user+platform+dates+'</div>';
}
function view(){
 if(M.view==='Dashboard')return dashboard();
 if(M.view==='Content Workspace')return workspace();
 if(M.view==='Content Calendar')return calendar();
 if(M.view==='Content Table')return contentTable();
 if(M.view==='Published Content')return publications();
 if(M.view==='Archive')return archiveView();
 if(M.view==='Review & Feedback')return review();
 if(M.view==='Performance Analytics')return analytics();
 if(M.view==='Administration')return administration();
 return users();
}
function heading(title,desc,action=''){return '<div class="mh-page-head"><div><h2>'+text(title)+'</h2><p>'+text(desc)+'</p></div>'+action+'</div>';}
function kpi(label,value,sub){return '<div class="mh-stat"><span>'+text(label)+'</span><strong>'+text(String(value))+'</strong><small>'+text(sub||'')+'</small></div>';}
function performanceSummary(list,label){
 const eligible=list.filter(x=>x.eligible);
 return '<div class="mh-stat-grid">'+
 kpi(central()&&M.scope==='ARF'?'Pengguna ARF':'Cakupan / Institusi',list.length,'Dalam pemantauan')+
 kpi('Memenuhi target',eligible.filter(x=>x.score===100).length,label)+
 kpi('Rata-rata capaian',eligible.length?Math.round(eligible.reduce((n,x)=>n+x.score,0)/eligible.length)+'%':'N/A','Maksimal 100%')+
 kpi('IG / TikTok Verified',list.reduce((n,x)=>n+x.ig,0)+' / '+list.reduce((n,x)=>n+x.tt,0),'Hanya Verified')+
 '</div>';
}
function monthlyPerformanceSection(){
 const isRange=rangeSelected();
 const invalid=monthlyRangeError();
 const rows=invalid?[]:monthlyScores();
 const periodLabel=isRange?'Rentang '+M.rangeFrom+' – '+M.rangeTo:'Bulan '+M.month;
 const bounds=reportingBounds();
 const monthlyControls=M.view==='Dashboard'?
  '<div class="mh-monthly-period">'+
   select('Jenis Periode','monthly_mode',
    '<option value="month" '+(!isRange?'selected':'')+'>Bulan penuh</option>'+
    '<option value="range" '+(isRange?'selected':'')+'>Rentang Tanggal</option>')+
   (!isRange?input('Bulan Pelaporan','monthly_month',M.month,'month'):'')+
   input('Dari Tanggal','monthly_from',bounds.from,'date',isRange?'':'readonly')+
   input('Sampai Tanggal','monthly_to',bounds.to,'date',isRange?'':'readonly')+
   '</div>':'';
 const periodDesc=isRange
  ?'Publikasi Verified berdasarkan tanggal terbit WIB antara '+M.rangeFrom+' sampai '+M.rangeTo+' (inklusif).'
  :'Publikasi Verified dihitung berdasarkan tanggal terbit aktual dalam bulan '+M.month+' (WIB).';
 const explanation=isRange
  ?'Target pada rentang khusus dihitung proporsional berdasarkan jumlah hari dari target mingguan yang berlaku (dibulatkan ke atas per platform). Publikasi hanya dihitung jika berstatus Verified dan tanggal terbitnya berada dalam rentang terpilih.'
  :'Publikasi masuk bulan sesuai tanggal terbit aktual WIB; minggu lintas bulan tidak menggeser bulan publikasi. Target bulanan berasal dari '+mediaMonthMondays(M.month).length+' minggu yang hari Seninnya berada dalam bulan terpilih.';
 return '<section class="mh-card">'+heading('Capaian Target Bulanan'+(central()&&M.scope==='ARF'?' ARF':''),
  periodDesc)+monthlyControls+
  (invalid?'<p class="mh-alert" role="alert">'+text(invalid)+'</p>':
   performanceSummary(rows,periodLabel)+
   '<p class="mh-note">'+text(explanation)+'</p>'+
   scoreTable(rows))+'</section>';
}

function contentProgressDonut(){
 const {total,rows}=mediaContentStatusCounts(eligibleContents(),statusOptions);
 const palette=['#a4b6ad','#3f6276','#d7b56c','#bc7d55','#628e89','#c89b55','#009b4c'];
 let progress=0;
 const stops=rows.map((row,i)=>{
  const start=progress;progress+=total?100*row.count/total:0;
  return row.count?palette[i]+' '+start.toFixed(2)+'% '+progress.toFixed(2)+'%':null;
 }).filter(Boolean);
 const gradient=total?'conic-gradient('+stops.join(',')+')':'conic-gradient(#e8ece9 0% 100%)';
 const completed=rows.find(row=>row.status==='Published')?.count||0;
 const percent=total?Math.round(completed/total*100):0;
 const summary=rows.map(row=>row.status+': '+row.count).join(', ');
 return '<section class="mh-card">'+heading('Progress Content Workspace','Distribusi status konten aktif berdasarkan filter cakupan dan pengguna; arsip tidak termasuk.')+
  '<div class="mh-progress-wrap"><div class="mh-progress-donut" role="img" aria-label="'+text('Status konten: '+summary)+'" style="background:'+gradient+'">'+
  '<div class="mh-progress-center"><strong>'+percent+'%</strong><small>Published</small><span>'+total+' konten</span></div></div>'+
  '<div class="mh-progress-legend">'+rows.map((row,i)=>'<div class="mh-progress-legend-row"><span class="mh-progress-key" style="background:'+palette[i]+'"></span><span>'+text(row.status)+'</span><strong>'+row.count+'</strong></div>').join('')+
  '</div></div></section>';
}
function dashboardReviewQueue(){
 const invalid=monthlyRangeError();
 if(invalid)return '<section class="mh-card"><h3>Antrean Review & Verifikasi Koordinator</h3><p class="mh-alert">'+text(invalid)+'</p></section>';
 const {from,to}=reportingBounds();
 const data=mediaReviewerQueue({members:M.members,people:M.people,
  assignments:M.reviewAssignments,contents:M.contents,publications:M.publications,
  reviews:M.reviews,from,to,scope:central()?M.scope:'SCHOOL',
  schoolId:central()?M.school:userSchool()});
 const pendingReview=data.coordinators.reduce((n,r)=>n+r.pendingReview,0)+data.unassignedReview;
 const pendingVerification=data.coordinators.reduce((n,r)=>n+r.pendingVerification,0)+data.unassignedVerification;
 const top=data.higher.length?
  data.higher.map(r=>'<div class="mh-reviewer-activity"><strong>'+text(r.name)+'</strong>'+
   '<small>'+text(r.role==='ARF_MANAGER'?mediaRoleLabel(r.role):r.role)+'</small>'+
   '<span>Review '+r.reviewed+' · Verifikasi '+r.verified+'</span></div>').join(''):
  '<p class="mh-note">Belum ada review atau verifikasi yang dilakukan ARF Manager atau role di atas koordinator pada periode ini.</p>';
 const rows=data.coordinators.map(r=>
  '<div class="mh-reviewer-row"><div class="mh-reviewer-name"><strong>'+text(r.name)+'</strong>'+
  '<small>'+r.schools+' sekolah dalam penugasan</small></div>'+
  '<div><b>'+r.pendingReview+'</b><small>Belum review</small></div>'+
  '<div><b>'+r.pendingVerification+'</b><small>Belum verifikasi</small></div>'+
  '<div class="mh-reviewer-total">'+r.total+' antrean</div></div>').join('');
 return '<section class="mh-card mh-reviewer-queue">'+heading('Antrean Review & Verifikasi Koordinator',
  'Jumlah konten dan publikasi yang belum ditangani berdasarkan penugasan sekolah, '+from+' s.d. '+to+' (WIB).')+
  '<div class="mh-reviewer-kpis">'+
   kpi('Konten belum direview',pendingReview,'Periode pelaporan')+
   kpi('Publikasi belum diverifikasi',pendingVerification,'Periode pelaporan')+
  '</div>'+
  '<div class="mh-reviewer-list">'+
   (rows||'<p class="mh-note">Belum ada Koordinator Media Sosial ARF aktif.</p>')+
  '</div>'+
  ((data.unassignedReview+data.unassignedVerification)?
   '<p class="mh-note"><b>Perlu penanganan ARF Manager:</b> '+data.unassignedReview+
   ' konten menunggu review dan '+data.unassignedVerification+
   ' publikasi menunggu verifikasi (sekolah belum ditugaskan atau cakupan ARF).</p>':'')+
  '<details class="mh-higher-review"><summary>Review & Verifikasi oleh ARF Manager / role supervisi lainnya</summary>'+
   top+'</details></section>';
}
function dashboard(){
 const {from,to}=reportingBounds();
 const invalid=monthlyRangeError();
 const pending=invalid?[]:M.publications.filter(p=>{
  const c=M.contents.find(item=>item.id===p.content_id);
  if(!c||c.archived_at||p.verification_status!=='pending')return false;
  if(central()&&M.scope==='ARF'&&c.scope!=='ARF')return false;
  if(central()&&M.scope==='SCHOOL'&&c.scope!=='SCHOOL')return false;
  if(M.school&&c.school_id!==M.school)return false;
  const stamp=p.actual_at||p.submitted_at||p.created_at;
  const day=stamp?mediaPeriodFor(stamp).slice(0,10):'';
  return day>=from&&day<=to;
 });
 const actionQueue='<section class="mh-card">'+heading('Action Queue',
  'Tindak lanjut berdasarkan '+from+' sampai '+to+' (WIB).')+
  '<div class="mh-queue">'+
  kpi('Pending Verification',pending.length,'Perlu verifikasi dari penanggung jawab sekolah')+
  kpi('Menunggu review',M.contents.filter(c=>c.status==='In Review'&&!c.archived_at&&
   (!central()||M.scope==='ALL'||c.scope===M.scope)&&(!M.school||c.school_id===M.school)&&
   !!(c.planned_at||c.created_at)&&
   mediaPeriodFor(c.planned_at||c.created_at).slice(0,10)>=from&&
   mediaPeriodFor(c.planned_at||c.created_at).slice(0,10)<=to).length,
   'Konten menunggu keputusan reviewer')+
  kpi('Periode pelaporan',invalid?'Perlu perbaikan':M.monthlyMode==='month'?'Bulan penuh':'Rentang tanggal',
    invalid||'Publikasi Verified dihitung menurut periode')+'</div></section>';
 return heading('Pemantauan Publikasi Bulanan',
  'Capaian berdasarkan publikasi Verified; antrean review dan verifikasi mengikuti penugasan sekolah.',
  button('Tambah Konten','content-new'))+
  '<div class="mh-dashboard-grid mh-dashboard-top">'+contentProgressDonut()+actionQueue+'</div>'+
  '<div class="mh-dashboard-grid mh-dashboard-periods">'+dashboardReviewQueue()+monthlyPerformanceSection()+'</div>';
}

/**
 * One genuinely tabular school list per KPI section. Unlike the earlier
 * responsive card view, each school occupies exactly one <tr> on all screens.
 * PIC is displayed beneath the school name to conserve horizontal space.
 */
function dashboardSchoolTable(list){
 const contributors=central()&&M.scope==='ARF'&&list.some(r=>!!r.user_id);
 const sorted=[...list].sort((a,b)=>
  (a.school?.name||'').localeCompare(b.school?.name||'','id')||
  (a.coordinator||'').localeCompare(b.coordinator||'','id'));
 const body=sorted.map(row=>{
  const pic=row.coordinator||personBy(M.members.find(member=>
   row.school.id===null?member.role==='ARF_MEDIA_COORDINATOR'&&member.active
    :member.role==='SCHOOL_MEDIA_COORDINATOR'&&member.school_id===row.school.id&&member.active)?.user_id);
  const deficit=(row.neededIG?'IG '+row.neededIG+' ':'')+
    (row.neededTT?'TikTok '+row.neededTT:'')||'Memenuhi';
  const scoreText=row.eligible?row.score+'%':'N/A';
  return '<tr>'+
   '<td class="mh-school-primary"><button type="button" class="mh-institution-link" data-mh-action="dashboard-focus"'+
    ' data-scope="'+(row.school.id===null?'ARF':'SCHOOL')+'" data-school="'+text(row.school.id||'')+
    '" data-user="'+text(row.user_id||'')+'">'+text(row.school.name)+'</button>'+
    '<small>'+text(row.school.regional||'')+'</small>'+
    (pic&&pic!=='—'?'<small>PIC: '+text(pic)+'</small>':'')+
    '<span class="mh-school-mobile-detail">Pending: '+row.pending+' · '+text(deficit)+'</span></td>'+
   '<td class="mh-num">'+row.ig+'/'+row.quotaIG+'</td>'+
   '<td class="mh-num">'+row.tt+'/'+row.quotaTT+'</td>'+
   '<td class="mh-num mh-school-secondary">'+row.pending+'</td>'+
   '<td class="mh-num"><span class="mh-score '+(row.score===100?'complete':'')+'">'+text(scoreText)+'</span></td>'+
   '<td class="mh-school-secondary">'+text(deficit)+'</td></tr>';
 }).join('');
 return (contributors?'<p class="mh-note">Capaian ARF berdasarkan PIC yang ditugaskan, bukan pembuat konten.</p>':'')+
  '<div class="mh-school-table-wrap"><table class="mh-school-table" aria-label="Daftar capaian target per sekolah">'+
  '<thead><tr><th>Sekolah / Institusi</th><th>Instagram</th><th>TikTok</th><th class="mh-school-secondary">Pending</th><th>Skor</th><th class="mh-school-secondary">Kekurangan</th></tr></thead>'+
  '<tbody>'+body+(!sorted.length?'<tr><td colspan="6">Belum ada sekolah atau institusi untuk cakupan ini.</td></tr>':'')+
  '</tbody></table></div>';
}
function scoreTable(list){
 if(M.view==='Dashboard')return dashboardSchoolTable(list);
 const contributors=central()&&M.scope==='ARF'&&list.some(row=>!!row.user_id);
 const table='<div class="mh-table-wrap"><table class="mh-table"><thead><tr><th>Cakupan / Institusi</th><th>'+(M.view==='Dashboard'?'PIC':'Pengguna (Pembuat/PIC)')+'</th><th>Instagram</th><th>TikTok</th><th>Pending</th><th>Skor</th><th>Kekurangan</th></tr></thead><tbody>'+
  list.map(row=>'<tr><td>'+
    (M.view==='Dashboard'?
     '<button type="button" class="mh-institution-link" data-mh-action="dashboard-focus" data-scope="'+(row.school.id===null?'ARF':'SCHOOL')+
      '" data-school="'+text(row.school.id||'')+'" data-user="'+text(row.user_id||'')+'">'+text(row.school.name)+'</button>'
     :'<b>'+text(row.school.name)+'</b>')+
    '<small>'+text(row.school.regional||'')+'</small></td>'+
  '<td>'+text(row.coordinator||personBy(M.members.find(member=>row.school.id===null?member.role==='ARF_MEDIA_COORDINATOR'&&member.active:member.role==='SCHOOL_MEDIA_COORDINATOR'&&member.school_id===row.school.id&&member.active)?.user_id))+'</td>'+
  '<td>'+row.ig+'/'+row.quotaIG+'</td><td>'+row.tt+'/'+row.quotaTT+'</td><td>'+row.pending+'</td>'+
  '<td><span class="mh-score '+(row.score===100?'complete':'')+'">'+(row.eligible?row.score+'%':'N/A')+'</span></td>'+
  '<td>'+text((row.neededIG?'IG '+row.neededIG+' ':'')+(row.neededTT?'TikTok '+row.neededTT:'')||'Memenuhi')+'</td></tr>').join('')+
  (!list.length?'<tr><td colspan="7">Belum ada data untuk cakupan ini.</td></tr>':'')+'</tbody></table></div>';
 return (contributors?'<p class="mh-note">Capaian per PIC hanya memperhitungkan konten yang ditugaskan kepada pengguna tersebut di Content Workspace. Pembuat konten yang bukan PIC tidak dihitung.</p>':'')+table;
}
const contentAction=()=>button('+ Tambah Konten','content-new');
const platformChips=c=>'<div class="mh-platform-chips">'+(c.planned_platforms?.length
 ?c.planned_platforms.map(platform=>'<span class="mh-platform-chip">'+text(platform)+'</span>').join('')
 :'<span class="mh-platform-chip unknown">Belum ditentukan</span>')+'</div>';
function workspace(){
 const data=eligibleContents();const states=['Planned','In Production','In Review','Revision','Approved','Scheduled','Published'];
 return heading('Content Workspace','Kelola brief, caption, aset dan siklus produksi; satu brief dapat digunakan untuk IG dan TikTok.',contentAction())+
 '<div class="mh-board">'+states.map(state=>'<section class="mh-column"><header>'+text(state)+' <span>'+data.filter(c=>c.status===state).length+'</span></header>'+
 data.filter(c=>c.status===state).map(c=>'<article class="mh-workcard"><small>'+text(contentSchool(c))+'</small><strong>'+text(c.title)+'</strong>'+platformChips(c)+'<p>'+text(c.brief).slice(0,170)+'</p><div class="mh-flex"><span>'+fmt(c.planned_at)+'</span><button data-mh-action="content-edit" data-id="'+text(c.id)+'">Open</button></div></article>').join('')+'</section>').join('')+'</div>';
}

function archiveView(){
 const archived=M.contents.filter(c=>c.archived_at&&contentMatches(c,true))
  .sort((a,b)=>new Date(b.archived_at)-new Date(a.archived_at));
 return heading('Archive','Konten diarsipkan tidak muncul di Content Workspace atau perhitungan konten aktif. Pulihkan kapan saja; penghapusan permanen dibatasi untuk arsip tanpa bukti publikasi atau review.')+
  '<section class="mh-card"><div class="mh-table-wrap"><table class="mh-table"><thead><tr><th>Konten</th><th>Cakupan</th><th>PIC</th><th>Status terakhir</th><th>Diarsipkan</th><th>Aksi</th></tr></thead><tbody>'+
  archived.map(c=>{
   const hasHistory=M.publications.some(p=>p.content_id===c.id)||M.reviews.some(r=>r.content_id===c.id);
   return '<tr><td><b>'+text(c.title)+'</b></td><td>'+text(contentSchool(c))+'</td><td>'+text(personBy(c.assigned_to))+'</td>'+
    '<td>'+text(c.status)+'</td><td>'+fmt(c.archived_at)+'</td><td><div class="mh-actions-cell">'+
    button('Pulihkan','archive-restore','data-id="'+text(c.id)+'"')+
    (manager()?(hasHistory?'<span class="mh-note">Riwayat audit dilindungi</span>':button('Hapus Permanen','archive-delete','data-id="'+text(c.id)+'"')):'')+
    '</div></td></tr>';
  }).join('')+(!archived.length?'<tr><td colspan="6">Belum ada konten di Archive untuk filter ini.</td></tr>':'')+
  '</tbody></table></div></section>';
}
const TABLE_SORT_KEYS={
 content:['title','school','platform','category','pic','status','planned_at'],
 published:['title','school','platform','actual_at','public_url','verification_status','rejection_reason']
};
function sortTableHeader(label,table,key){
 const state=M.tableSort[table],active=state.key===key;
 const direction=active?state.direction:null;
 const aria=direction==='asc'?'ascending':direction==='desc'?'descending':'none';
 const icon=direction==='asc'?'↑':direction==='desc'?'↓':'↕';
 return '<th aria-sort="'+aria+'"><button type="button" class="mh-sort-header" data-mh-action="table-sort" data-table="'+table+'" data-key="'+key+'" aria-label="'+text('Urutkan '+label+(active?' '+(direction==='asc'?'menaik':'menurun'):'') )+'">'+text(label)+' <span aria-hidden="true" class="mh-sort-icon">'+icon+'</span></button></th>';
}
function mobileSortControls(table,columns){
 const selected=M.tableSort[table];
 return '<div class="mh-mobile-sort-controls">'+
  select('Urutkan menurut','sort_key_'+table,
   columns.map(([label,key])=>'<option value="'+key+'" '+(selected.key===key?'selected':'')+'>'+text(label)+'</option>').join(''))+
  select('Arah','sort_dir_'+table,
   '<option value="asc" '+(selected.direction==='asc'?'selected':'')+'>A–Z / Terlama</option>'+
   '<option value="desc" '+(selected.direction==='desc'?'selected':'')+'>Z–A / Terbaru</option>')+
  '</div>';
}
function sortedContentRows(rows){
 const state=M.tableSort.content;
 const getters={
  title:c=>c.title||'',school:c=>contentSchool(c),platform:c=>platformLabels(c),
  category:c=>M.categories.find(x=>x.id===c.category_id)?.name||'',
  pic:c=>personBy(c.assigned_to),status:c=>statusOptions.indexOf(c.status),
  planned_at:c=>c.planned_at?new Date(c.planned_at).getTime():null
 };
 return mediaSortRows(rows,state.key,state.direction,getters);
}
function sortedPublicationRows(rows){
 const state=M.tableSort.published;
 const getters={
  title:p=>M.contents.find(c=>c.id===p.content_id)?.title||'',
  school:p=>schoolName(p.school_id),platform:p=>p.platform||'',
  actual_at:p=>p.actual_at?new Date(p.actual_at).getTime():null,
  public_url:p=>p.public_url||'',verification_status:p=>p.verification_status||'',
  rejection_reason:p=>p.rejection_reason||''
 };
 return mediaSortRows(rows,state.key,state.direction,getters);
}
function contentTable(){
 const content=sortedContentRows(eligibleContents().filter(c=>!M.platform||c.status!=='Published'||M.publications.some(p=>p.content_id===c.id&&p.platform===M.platform)));
 const columns=[
  ['Konten','title'],['Sekolah','school'],['Platform','platform'],
  ['Kategori','category'],['PIC','pic'],['Status','status'],['Jadwal','planned_at']
 ];
 return heading('Content Table','Daftar lengkap konten dan proses produksi. Klik judul kolom untuk mengurutkan data.',contentAction())+
 '<section class="mh-card">'+mobileSortControls('content',columns)+
 '<div class="mh-table-wrap"><table class="mh-table mh-sortable-table"><thead><tr>'+
 columns.map(([label,key])=>sortTableHeader(label,'content',key)).join('')+'<th>Aksi</th></tr></thead><tbody>'+
 content.map(c=>'<tr><td><b>'+text(c.title)+'</b></td><td>'+text(contentSchool(c))+'</td><td>'+text(platformLabels(c))+'</td><td>'+text(M.categories.find(x=>x.id===c.category_id)?.name||'—')+'</td><td>'+text(personBy(c.assigned_to))+'</td><td>'+text(c.status)+'</td><td>'+fmt(c.planned_at)+'</td><td>'+button('Detail','content-edit','data-id="'+text(c.id)+'"')+'</td></tr>').join('')+
 (!content.length?'<tr><td colspan="8">Belum ada konten.</td></tr>':'')+'</tbody></table></div></section>';
}

function calendar(){
 const [year,month]=M.month.split('-').map(Number),start=new Date(Date.UTC(year,month-1,1)),weekday=(start.getUTCDay()+6)%7,days=new Date(Date.UTC(year,month,0)).getUTCDate();
 const cells=Array.from({length:Math.ceil((weekday+days)/7)*7},(_,i)=>{
  const day=i-weekday+1,full=year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
  const matching=eligibleContents().filter(c=>c.planned_at&&mediaPeriodFor(c.planned_at).slice(0,10)===full);
  return '<div class="mh-cal-cell '+(day<1||day>days?'disabled':'')+'"><b>'+(day>0&&day<=days?day:'')+'</b>'+matching.map(c=>'<button data-mh-action="content-edit" data-id="'+text(c.id)+'" title="'+text(c.title)+'">'+text(c.title)+'</button>').join('')+'</div>';
 }).join('');
 return heading('Content Calendar','Perencanaan konten berdasarkan jadwal WIB; klik konten untuk melihat detail.',contentAction())+
 '<div class="mh-cal-actions"><label>Periode <input type="month" data-mh-filter="month" value="'+text(M.month)+'"></label></div><section class="mh-card"><div class="mh-cal-week">'+['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(d=>'<strong>'+d+'</strong>').join('')+'</div><div class="mh-cal">'+cells+'</div></section>';
}
function publications(){
 const data=sortedPublicationRows(publishedRecords());
 const columns=[
  ['Konten','title'],['Sekolah','school'],['Platform','platform'],
  ['Terbit WIB','actual_at'],['Bukti Publikasi','public_url'],
  ['Verifikasi','verification_status'],['Keterangan','rejection_reason']
 ];
 return heading('Published Content','Bukti publikasi per platform. Status Pending belum masuk skor resmi. Klik judul kolom untuk mengurutkan data.',button('+ Submit Publication','publication-new')+button('Unduh Rekapitulasi PDF','report-recap'))+
 '<section class="mh-card">'+mobileSortControls('published',columns)+
 '<div class="mh-table-wrap"><table class="mh-table mh-sortable-table"><thead><tr>'+
 columns.map(([label,key])=>sortTableHeader(label,'published',key)).join('')+'<th>Aksi</th></tr></thead><tbody>'+
 data.map(p=>'<tr><td>'+text(M.contents.find(c=>c.id===p.content_id)?.title||'—')+'</td><td>'+text(schoolName(p.school_id))+'</td><td>'+text(p.platform)+'</td><td>'+fmt(p.actual_at)+'</td><td>'+textLink(p.public_url,'Buka Post')+'</td><td><span class="mh-status '+text(p.verification_status)+'">'+text(p.verification_status)+'</span></td><td>'+text(p.rejection_reason||'—')+'</td><td>'+(['draft','rejected'].includes(p.verification_status)?button('Perbaiki','publication-edit','data-id="'+text(p.id)+'"'):(p.verification_status==='verified'&&manager()?button('Withdraw','publication-withdraw','data-id="'+text(p.id)+'"'):'—'))+'</td></tr>').join('')+
 (!data.length?'<tr><td colspan="8">Belum ada publikasi.</td></tr>':'')+'</tbody></table></div></section>';
}

function review(){
 const pubs=filteredPublications().filter(p=>p.verification_status==='pending'&&
  (!central()||manager()||canVerify(p)));
 const pending=eligibleContents().filter(c=>mediaIsPendingReview(c)&&
  (!central()||manager()||canReview(c)));
 const reviewCards=pending.map(c=>{
  const last=M.reviews.find(r=>r.content_id===c.id);
  const allowed=canReview(c);
  return '<article class="mh-review-card" aria-label="Konten menunggu review: '+text(c.title)+'">'+
   '<div class="mh-review-card-top"><span class="mh-review-card-kind">Menunggu Review</span><span class="mh-review-card-version">V'+text(c.version||1)+'</span></div>'+
   '<h4 title="'+text(c.title)+'">'+text(c.title)+'</h4>'+
   '<p class="mh-review-card-origin">'+text(contentSchool(c))+'</p>'+
   '<div class="mh-review-card-info"><span>Platform: '+text(platformLabels(c))+'</span><span>Reviewer: '+text(reviewFor(c))+'</span></div>'+
   '<p class="mh-review-card-excerpt">'+text(c.caption||c.brief||'Belum ada caption/brief.')+'</p>'+
   (last?.decision==='revision'?'<p class="mh-review-card-alert">Revisi: '+text(last.feedback)+'</p>':'')+
   '<div class="mh-review-card-actions">'+button('Buka Kartu','review-open','data-id="'+text(c.id)+'"')+
   (allowed?button('Setujui','content-approve','data-id="'+text(c.id)+'"')+
      button('Revisi','content-revision','data-id="'+text(c.id)+'"'):'<span class="mh-review-card-await">Menunggu '+text(reviewFor(c))+'</span>')+
   '</div></article>';
 }).join('');
 const verificationCards=pubs.map(p=>{
  const content=M.contents.find(c=>c.id===p.content_id);
  return '<article class="mh-review-card" aria-label="Verifikasi publikasi: '+text(content?.title||'Konten')+'">'+
   '<div class="mh-review-card-top"><span class="mh-review-card-kind verification">Verifikasi Publikasi</span><span class="mh-review-card-platform">'+text(p.platform)+'</span></div>'+
   '<h4 title="'+text(content?.title||'Konten')+'">'+text(content?.title||'Konten')+'</h4>'+
   '<p class="mh-review-card-origin">'+text(schoolName(p.school_id))+'</p>'+
   '<div class="mh-review-card-info"><span>Terbit: '+fmt(p.actual_at)+'</span><span>Status: Pending</span></div>'+
   '<div class="mh-review-card-evidence">'+textLink(p.public_url,'Buka Bukti Publikasi')+'</div>'+
   '<div class="mh-review-card-actions">'+
   (content?button('Buka Kartu','publication-preview','data-id="'+text(p.id)+'"'):'')+
   (canVerify(p)?button('Verifikasi','publication-verify','data-id="'+text(p.id)+'"')+
    button('Tolak','publication-reject','data-id="'+text(p.id)+'"'):'<span class="mh-review-card-await">Menunggu koordinator yang ditugaskan</span>')+
   '</div></article>';
 }).join('');
 return heading('Review & Feedback','Periksa kartu konten dan bukti publikasi sebelum mengambil keputusan. Grid 4 kartu per baris pada layar desktop.')+
  '<section class="mh-card mh-review-section"><div class="mh-review-section-head"><h3>Konten Menunggu Review</h3><span>'+pending.length+' konten</span></div>'+
  '<div class="mh-review-card-grid">'+(reviewCards||'<p class="mh-review-empty">Tidak ada konten menunggu review.</p>')+'</div></section>'+
  '<section class="mh-card mh-review-section"><div class="mh-review-section-head"><h3>Verifikasi Publikasi</h3><span>'+pubs.length+' publikasi</span></div>'+
  '<div class="mh-review-card-grid">'+(verificationCards||'<p class="mh-review-empty">Tidak ada publikasi menunggu verifikasi.</p>')+'</div></section>';
}

const METRIC_SERIES=[
 ['views','Views','#3f6276'],['likes','Likes','#009b4c'],
 ['comments','Comments','#c89b55'],['shares','Shares','#6c79a7']
];
function metricsLineMarks(rows,key,label,color){
 const format=n=>Number(n).toLocaleString('id-ID');
 const last=rows.at(-1)?.[key]??0;
 if(!rows.length)return '<article class="mh-metric-tile"><div class="mh-metric-tile-head"><h3>'+text(label)+'</h3><strong>—</strong></div><p class="mh-metric-empty">Belum ada pengamatan metrik.</p></article>';
 const w=420,h=180,l=44,r=14,t=15,b=35;
 const max=Math.max(1,...rows.map(row=>Number(row[key]||0)));
 const points=rows.map((row,i)=>({
  x:l+(rows.length===1?.5:i/(rows.length-1))*(w-l-r),
  y:t+(1-Number(row[key]||0)/max)*(h-t-b),
  day:row.day,value:row[key]||0
 }));
 const path=points.map((p,i)=>(i?'L':'M')+p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ');
 const dots=points.map(p=>'<circle cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="4.3" fill="'+color+'" stroke="white" stroke-width="2"><title>'+text(p.day+': '+format(p.value))+'</title></circle>').join('');
 const dates=rows.length===1
  ?'<text x="'+points[0].x+'" y="'+(h-8)+'" text-anchor="middle">'+text(rows[0].day)+'</text>'
  :'<text x="'+l+'" y="'+(h-8)+'">'+text(rows[0].day)+'</text><text x="'+(w-r)+'" y="'+(h-8)+'" text-anchor="end">'+text(rows.at(-1).day)+'</text>';
 const plot='<path d="M'+l+','+t+'V'+(h-b)+'H'+(w-r)+'" stroke="#d8e4db" fill="none"/>'+
  '<path d="M'+l+','+(t+(h-t-b)/2)+'H'+(w-r)+'" stroke="#e6eee6" stroke-dasharray="4 5"/>'+
  '<text x="'+(l-6)+'" y="'+(t+4)+'" text-anchor="end">'+format(max)+'</text>'+
  '<text x="'+(l-6)+'" y="'+(h-b+4)+'" text-anchor="end">0</text>'+
  '<path d="'+path+'" stroke="'+color+'" fill="none" stroke-width="2.6" stroke-linejoin="round"/>'+dots+dates;
 return '<article class="mh-metric-tile"><div class="mh-metric-tile-head"><h3>'+text(label)+'</h3><strong>'+format(last)+'</strong></div>'+
  '<svg viewBox="0 0 '+w+' '+h+'" class="mh-metric-svg" role="img" aria-label="'+text('Line and Marks '+label+' dari '+rows.length+' tanggal pengamatan')+'">'+plot+'</svg></article>';
}
function analyticsTargetChart(rows){
 const ranked=mediaRankMonthly(rows);
 const {from,to}=reportingBounds();
 const oneBar=(actual,quota,label,colour)=>{
  const percent=quota>0?Math.round(actual/quota*100):0;
  const fraction=Math.min(100,Math.max(0,percent));
  return '<div class="mh-target-channel">'+
   '<div class="mh-target-channel-head"><span>'+label+'</span><strong>'+actual+'/'+quota+
    (percent>100?' · '+percent+'%':'')+'</strong></div>'+
   '<div class="mh-target-track" role="progressbar" aria-label="'+text(label+' '+actual+' dari '+quota)+
    '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+fraction+'">'+
   '<span class="mh-target-fill" style="width:'+fraction+'%;background:'+colour+'"></span></div></div>';
 };
 return '<section class="mh-card mh-analytics-target-card">'+
  heading('Capaian Target Bulanan','Peringkat otomatis dari capaian tertinggi, termasuk di atas 100% · '+from+' s.d. '+to+' (WIB).')+
  '<div class="mh-target-chart-key"><span><i class="ig"></i>Instagram</span>'+
   '<span><i class="tt"></i>TikTok</span>'+
   '<small>Peringkat berdasarkan jumlah post Verified / target. Bar maksimal 100%, kelebihan output tetap terlihat.</small></div>'+
  '<div class="mh-analytics-target-list">'+
  (ranked.length?ranked.map(row=>{
   const name=row.school?.name||'Institusi',pic=row.coordinator?' · PIC: '+row.coordinator:'';
   const completion=row.rawCompletion===null?'N/A':(Number.isInteger(row.rawCompletion)?
    String(row.rawCompletion):row.rawCompletion.toFixed(1))+'%';
   return '<div class="mh-analytics-target-row"><div class="mh-target-location">'+
    '<strong><span class="mh-target-rank">'+row.rank+'</span> '+text(name)+'</strong>'+
    '<small>'+text((row.school?.regional||'')+pic)+'</small>'+
    '<span class="mh-target-score">'+completion+(row.rawCompletion>100?' · Melampaui target':'')+'</span></div>'+
    '<div class="mh-target-channel-pair">'+
     oneBar(row.ig,row.quotaIG,'Instagram','#009b4c')+
     oneBar(row.tt,row.quotaTT,'TikTok','#3f6276')+
    '</div></div>';
  }).join(''):'<p class="mh-metric-empty">Belum ada capaian pada cakupan dan periode ini.</p>')+
  '</div></section>';
}
function analytics(){
 const invalid=monthlyRangeError(),list=invalid?[]:monthlyScores(),eligible=list.filter(r=>r.eligible);
 // Chart and table use ONLY institutional scope (ARF / school). No per-content
 // dropdown, creator or platform filter affects the average graph.
 const posts=M.publications.filter(p=>{
  const content=M.contents.find(c=>c.id===p.content_id);
  if(!content||content.status!=='Published'||content.archived_at)return false;
  if(!central())return content.school_id===userSchool();
  if(M.scope==='ARF'&&content.scope!=='ARF')return false;
  if(M.scope==='SCHOOL'&&content.scope!=='SCHOOL')return false;
  if(M.school&&content.school_id!==M.school)return false;
  return true;
 });
 const selectedContent=M.contents.find(c=>c.id===M.metricContentFilter&&
  posts.some(p=>p.content_id===c.id));
 const timeline=selectedContent?
  mediaMetricTimeline(posts.filter(p=>p.content_id===selectedContent.id),M.metrics):
  mediaAverageMetricTimeline(posts,M.metrics);
 const avgScope=central()?(M.school?schoolName(M.school):M.scope==='ARF'?'ARF':M.scope==='SCHOOL'?'Seluruh Sekolah':'ARF dan Seluruh Sekolah'):schoolName(userSchool());
 const graphTitle=selectedContent?'Grafik Metrik: '+selectedContent.title:'Grafik Rata-Rata Metrik Konten Published';
 return heading('Performance Analytics','Visualisasi capaian target dan rata-rata metrik publikasi, berdasarkan cakupan ARF atau sekolah.',button('Export XLSX','export-xlsx')+button('Export PDF','export-pdf'))+
  '<div class="mh-stat-grid">'+kpi('Rata-rata sekolah',eligible.length?Math.round(eligible.reduce((n,r)=>n+r.score,0)/eligible.length)+'%':'N/A','Target publikasi terverifikasi')+
  kpi('Compliance Rate',eligible.length?Math.round(eligible.filter(r=>r.score===100).length/eligible.length*100)+'%':'N/A','Capaian mencapai 100%')+
  kpi('IG Verified',list.reduce((n,r)=>n+r.ig,0),'Target Instagram')+kpi('TikTok Verified',list.reduce((n,r)=>n+r.tt,0),'Target TikTok')+'</div>'+
  '<section class="mh-card" id="mh-analytics-metric-graph">'+heading(graphTitle,
   selectedContent?'Metrik Instagram dan/atau TikTok untuk konten yang dipilih dari tabel di bawah.':
   'Rata-rata per konten yang memiliki pengamatan pada cakupan '+avgScope+'.')+
  '<div class="mh-analytics-chart-toolbar"><span class="mh-analytics-chart-mode">'+
  (selectedContent?'Konten terpilih · '+text(selectedContent.title):'Rata-rata · '+text(avgScope))+'</span>'+
  (selectedContent?button('Kembali ke Grafik Rata-Rata','analytics-average'):'')+'</div>'+
  '<div class="mh-metric-chart-grid">'+METRIC_SERIES.map(([key,label,color])=>metricsLineMarks(timeline,key,label,color)).join('')+'</div>'+
  '<p class="mh-note">'+(selectedContent?
   'Grafik ini menampilkan metrik aktual konten terpilih, termasuk kedua platform apabila tersedia.':
   'Rata-rata dihitung berdasarkan jumlah konten Published yang memiliki data pengamatan; metrik Instagram dan TikTok dari konten yang sama digabung sebelum dirata-ratakan. Tidak termasuk konten tanpa data pengamatan.')+
  ' Titik menggunakan tanggal pengamatan WIB dan menyimpan riwayat.</p></section>'+
  '<section class="mh-card">'+heading('Metrik Konten Published','Arahkan mouse ke baris konten, lalu klik untuk menampilkan grafiknya. Pada keyboard, tekan Enter atau Spasi. Grafik rata-rata mengikuti cakupan dan sekolah.')+
  '<div class="mh-table-wrap"><table class="mh-table"><thead><tr><th>Konten</th><th>Platform</th><th>Tanggal Isian Metrik</th><th>Views</th><th>Likes</th><th>Comments</th><th>Shares</th><th>Aksi</th></tr></thead><tbody>'+
  posts.map(p=>{const m=latestMetrics(p.id),c=M.contents.find(c=>c.id===p.content_id);
   const active=selectedContent?.id===p.content_id;
   return '<tr class="mh-metric-click-row '+(active?'mh-metric-selected-row':'')+'" data-mh-plot-row data-id="'+text(p.content_id)+'" role="button" tabindex="0" aria-pressed="'+String(active)+'" aria-label="'+text('Tampilkan grafik metrik konten '+(c?.title||'Konten'))+'"><td><b>'+text(c?.title||'—')+'</b><small>'+text(contentSchool(c||{scope:'ARF'}))+'</small></td>'+
    '<td>'+text(p.platform)+'</td><td>'+fmt(m?.observed_at)+'</td>'+
    ['views','likes','comments','shares'].map(k=>'<td>'+text(m?.[k]??'—')+'</td>').join('')+
    '<td><div class="mh-metric-row-actions">'+button(m?'Tambah Pengamatan':'Isi Metriks','metric-edit','data-id="'+text(p.id)+'"')+'</div></td></tr>';
  }).join('')+(!posts.length?'<tr><td colspan="8">Belum ada konten Published pada cakupan ini.</td></tr>':'')+'</tbody></table></div></section>'+
  (invalid?'<p class="mh-alert" role="alert">'+text(invalid)+'</p>':
    '<div class="mh-analytics-target-grid mh-analytics-month-only">'+analyticsTargetChart(list)+'</div>');
}

function reviewerAssignmentSection(){
 const coordinators=M.members.filter(m=>m.role==='ARF_MEDIA_COORDINATOR'&&m.active!==false);
 const activeSchools=[...M.schools.filter(s=>s.active)].sort((a,b)=>
  (a.regional||'').localeCompare(b.regional||'','id')||a.name.localeCompare(b.name,'id'));
 const owner=id=>M.reviewAssignments.find(a=>a.school_id===id)?.coordinator_id||'';
 const assignedCount=M.reviewAssignments.length,unassigned=activeSchools.filter(s=>!owner(s.id)).length;
 const list=coordinators.map(m=>{
  const own=activeSchools.filter(s=>owner(s.id)===m.user_id);
  if(!manager())return '<article class="mh-assignment-card"><h4>'+text(personBy(m.user_id))+'</h4>'+
   '<p class="mh-note">'+own.length+' sekolah · '+text(own.map(s=>s.name).join(', ')||'Belum ditugaskan')+'</p></article>';
  const schoolItems=activeSchools.map(s=>{
   const assigned=owner(s.id),other=assigned&&assigned!==m.user_id?personBy(assigned):'';
   return '<label class="mh-school-assignment-choice"><input type="checkbox" name="school_id" value="'+text(s.id)+'" '+
    (assigned===m.user_id?'checked':'')+'><span><strong>'+text(s.name)+'</strong><small>'+
    text(s.regional||'')+(other?' · Saat ini: '+text(other):'')+'</small></span></label>';
  }).join('');
  return '<form id="mh-review-assignment-'+text(m.user_id)+'" data-coordinator="'+text(m.user_id)+
   '" class="mh-assignment-card mh-assignment-form"><div class="mh-assignment-card-head"><h4>'+
   text(personBy(m.user_id))+'</h4><span>'+own.length+' sekolah ditugaskan</span></div>'+
   '<div class="mh-assignment-list">'+schoolItems+'</div>'+
   '<div class="mh-assignment-actions"><button class="mh-btn" type="submit">Simpan Penugasan Sekolah</button></div></form>';
 }).join('');
 return '<section class="mh-card mh-admin-wide">'+heading('Penugasan Review & Verifikasi Sekolah',
  'ARF Manager menetapkan sekolah yang boleh direview dan diverifikasi oleh masing-masing Koordinator Media Sosial ARF.')+
  '<p class="mh-note"><b>'+assignedCount+' sekolah ditugaskan · '+unassigned+' sekolah belum ditugaskan.</b> Satu sekolah memiliki satu koordinator penanggung jawab. Sekolah yang belum ditugaskan tetap dapat diproses oleh ARF Manager. Memindahkan centang sekolah ke koordinator lain memindahkan tanggung jawab review dan verifikasinya.</p>'+
  '<div class="mh-assignment-grid">'+
  (list||'<p class="mh-note">Belum ada Koordinator Media Sosial ARF aktif.</p>')+'</div></section>';
}
function administration(){
 if(!central())return '<p>Tidak memiliki akses Administration.</p>';
 const operations=(edit,remove,id,active)=>button('Edit',edit,'data-id="'+text(id)+'"')+
  button(active?'Hapus':'Aktifkan',remove,'data-id="'+text(id)+'"');
 return heading('Administration','Master data, akun platform dan target mingguan berlaku untuk semua sekolah.')+
 '<div class="mh-admin-grid"><section class="mh-card mh-admin-wide">'+heading('Master Sekolah','Sekolah yang dihapus dinonaktifkan agar riwayatnya tetap aman.',button('+ Sekolah','school-new'))+
 '<div class="mh-table-wrap"><table class="mh-table"><thead><tr><th>Kode</th><th>Nama</th><th>Regional</th><th>Jenjang</th><th>Status</th><th>Aksi</th></tr></thead><tbody>'+
 M.schools.map(x=>'<tr><td>'+text(x.code)+'</td><td><b>'+text(x.name)+'</b></td><td>'+text(x.regional)+'</td><td>'+text(x.level)+'</td><td>'+text(x.active?'Aktif':'Arsip')+'</td><td>'+operations('school-edit','school-toggle',x.id,x.active)+'</td></tr>').join('')+
 (!M.schools.length?'<tr><td colspan="6">Belum ada sekolah.</td></tr>':'')+'</tbody></table></div></section>'+
 '<section class="mh-card mh-admin-wide">'+heading('Instagram & TikTok Accounts','Akun diidentifikasi dengan platform dan cakupan, tanpa isian Handle.',button('+ Akun','account-new'))+
 '<div class="mh-table-wrap"><table class="mh-table"><thead><tr><th>Cakupan</th><th>Sekolah</th><th>Platform</th><th>Link Profil</th><th>Status</th><th>Aksi</th></tr></thead><tbody>'+
 M.accounts.map(x=>'<tr><td>'+text(x.scope)+'</td><td>'+text(x.scope==='ARF'?'—':schoolName(x.school_id))+'</td><td><b>'+text(x.platform)+'</b></td><td>'+textLink(x.profile_url,'Buka profil')+'</td><td>'+text(x.active?'Aktif':'Arsip')+'</td><td>'+operations('account-edit','account-toggle',x.id,x.active)+'</td></tr>').join('')+
 (!M.accounts.length?'<tr><td colspan="6">Belum ada akun platform.</td></tr>':'')+'</tbody></table></div></section>'+
 reviewerAssignmentSection()+
  '<section class="mh-card">'+heading('Target Mingguan','Target global Instagram dan TikTok yang berlaku untuk seluruh sekolah.',manager()?button('+ Atur Target','target-new'):'')+
 '<p>Secara default masing-masing platform ditargetkan 2 publikasi terverifikasi per minggu. Perubahan dan penghapusan hanya oleh ARF Manager.</p>'+
 '<div class="mh-table-wrap"><table class="mh-table"><thead><tr><th>Platform</th><th>Target/minggu</th><th>Berlaku Sejak</th><th>Berlaku Sampai</th><th>Status</th><th>Aksi</th></tr></thead><tbody>'+
 M.targets.filter(t=>t.school_id===null).map(x=>'<tr><td><b>'+text(x.platform)+'</b></td><td>'+text(x.quota)+'</td><td>'+text(x.effective_from)+'</td><td>'+text(x.effective_until||'—')+'</td><td>'+text(x.active?'Aktif':'Arsip')+'</td><td>'+(manager()?operations('target-edit','target-toggle',x.id,x.active):'—')+'</td></tr>').join('')+
 (!M.targets.some(t=>t.school_id===null)?'<tr><td colspan="6">Belum ada perubahan target global. Default 2 per platform.</td></tr>':'')+'</tbody></table></div></section>'+
 '<section class="mh-card mh-admin-wide">'+heading('Pengaturan Nama Laporan Rekapitulasi','Nama Lengkap penandatangan dan kota untuk Rekapitulasi Capaian Publikasi Media Sosial.')+
  (manager()?'<form id="mh-report-settings-form" class="mh-form"><div class="mh-report-signatures-grid">'+
   input('Nama Kota','city',M.reportSettings?.city||'','text','required maxlength="120"')+
   input('Disusun oleh · Koordinator Media Sosial','prepared_name',M.reportSettings?.prepared_name||'','text','required maxlength="120"')+
   input('Diperiksa oleh · Kepala Tata Usaha','checked_name',M.reportSettings?.checked_name||'','text','required maxlength="120"')+
   input('Disetujui oleh · Manajer ARF','approved_name',M.reportSettings?.approved_name||'','text','required maxlength="120"')+
   '</div><button class="mh-btn" type="submit">Simpan Nama Laporan</button></form>':
   '<p class="mh-note">Kota: '+text(M.reportSettings?.city||'Belum diatur')+' · Disusun: '+text(M.reportSettings?.prepared_name||'Belum diatur')+
   ' · Diperiksa: '+text(M.reportSettings?.checked_name||'Belum diatur')+' · Disetujui: '+text(M.reportSettings?.approved_name||'Belum diatur')+'</p>')+
   '</section>'+
 '<section class="mh-card"><h3>Guidelines & Assets</h3><p>Gunakan tautan arsip digital ARF. Jangan menyimpan password Instagram/TikTok dalam Media Hub.</p><p>Kategori: '+text(M.categories.map(c=>c.name).join(' · '))+'</p></section></div>';
}
function users(){
 if(!central())return '<p>Tidak memiliki izin User & Role Management.</p>';
 return heading('User & Role Management','Koordinator ARF dan ARF Manager dapat mengelola akun Media Hub. Akun Planner tetap terpisah.',
 button('Assign Existing User','member-new')+button('Create School Account','school-account-new'))+
 '<section class="mh-card"><p class="mh-note">Edit dapat memperbarui nama pengguna dan username login (berlaku juga untuk akses WorkFlow Planner dengan akun sama). Hapus hanya menonaktifkan akses Media Hub, bukan menghapus riwayat atau akun Planner. Demi keamanan, password ARF Manager direset melalui akun itu sendiri.</p>'+
 '<div class="mh-table-wrap"><table class="mh-table mh-users-table"><thead><tr>'+
 '<th>Pengguna</th><th>Role Media Hub</th><th>Sekolah/Institusi</th><th>Status</th>'+
 '<th>Izin Workspace Baru</th><th>Aksi</th></tr></thead><tbody>'+
 M.members.map(m=>{
  const p=M.people.find(p=>p.id===m.user_id)||{};
  return '<tr><td><b>'+text(personBy(m.user_id))+'</b><small>@'+text(p.username||'—')+'</small></td>'+
   '<td>'+text(mediaRoleLabel(m.role))+'</td><td>'+text(schoolName(m.school_id))+'</td>'+
   '<td><span class="mh-status '+(m.active?'verified':'rejected')+'">'+(m.active?'Aktif':'Nonaktif')+'</span></td>'+
   '<td><div class="mh-permission-cell"><span class="mh-permission-status '+(m.planner_enabled?'enabled':'restricted')+'">'+
    (m.planner_enabled?'Diizinkan':'Memerlukan Izin')+'</span>'+
    button(m.planner_enabled?'Cabut Izin':'Izinkan','planner-toggle','data-id="'+text(m.user_id)+'"')+
    '</div></td>'+
   '<td><div class="mh-actions-cell">'+button('Edit','member-edit','data-id="'+text(m.user_id)+'"')+
    button(m.active?'Hapus Akses':'Aktifkan','member-toggle','data-id="'+text(m.user_id)+'"')+
    (m.role!=='ARF_MANAGER'?button('Reset Password','account-reset','data-id="'+text(m.user_id)+'"'):'')+
    '</div></td></tr>';
 }).join('')+(!M.members.length?'<tr><td colspan="6">Belum ada pengguna.</td></tr>':'')+
 '</tbody></table></div></section>';
}

const commentPersonName=(id,content)=>M.people.find(p=>p.id===id)?.full_name||
 (id===content?.created_by?'Pembuat Konten':id===content?.assigned_to?'PIC Konten':personBy(id));
function contentCommentsPanel(content){
 const rows=content.id?M.comments.filter(comment=>comment.content_id===content.id):[];
 const mentionIds=[...new Set([content.assigned_to,content.created_by||store.user?.id].filter(Boolean))];
 const mentionOptions='<option value="">Tanpa tag</option>'+mentionIds.map(id=>
  '<option value="'+text(id)+'">'+
  text((id===content.assigned_to?'PIC':'Pembuat')+' · '+commentPersonName(id,content))+
  '</option>').join('');
 const commentRows=rows.map(comment=>'<article class="mh-comment"><div class="mh-comment-meta"><strong>'+text(commentPersonName(comment.author_id,content))+'</strong><small>'+fmt(comment.created_at)+'</small></div>'+
 (comment.mention_user_id?'<span class="mh-comment-mention">@'+text(commentPersonName(comment.mention_user_id,content))+'</span>':'')+
 '<p>'+text(comment.body)+'</p></article>').join('');
 return '<aside class="mh-comments-panel" aria-label="Komentar konten"><div class="mh-comments-head"><h3>Komentar & Diskusi</h3><small>'+(content.id?rows.length+' komentar':'Konten baru')+'</small></div>'+
 '<div class="mh-comment-list">'+(rows.length?commentRows:'<p class="mh-note">Belum ada komentar pada konten ini.</p>')+'</div>'+
 '<div class="mh-comment-composer"><label for="mh-comment-text">Tulis komentar</label><textarea id="mh-comment-text" class="mh-comment-draft" rows="3" maxlength="2000" placeholder="Catatan review, arahan persetujuan, atau revisi untuk PIC..."></textarea>'+
 '<label for="mh-comment-mention">Tag Pembuat / PIC</label><select id="mh-comment-mention" class="mh-comment-tag">'+mentionOptions+'</select>'+
 (content.id?button('Kirim Komentar','comment-send'):'<p class="mh-note">Komentar akan dikirim setelah Anda menyimpan konten baru.</p>')+
 '</div></aside>';
}
async function saveComment(contentId,body,mentionUserId){
 const value=(body||'').trim();
 const content=M.contents.find(c=>c.id===contentId);
 if(content?.archived_at)throw Error('Konten arsip tidak dapat dikomentari.');
 // New content can receive its first comment directly after POST, before
 // the in-memory contents cache refreshes. Server-side RLS validates mentions.
 if(content&&mentionUserId&&![content.assigned_to,content.created_by].includes(mentionUserId))
  throw Error('Tag hanya dapat diberikan kepada PIC atau pembuat konten.');
 if(!value)return;
 if(value.length>2000)throw Error('Komentar maksimal 2000 karakter.');
 await store.rest('media_content_comments','POST','',{content_id:contentId,author_id:store.user.id,
  body:value,mention_user_id:mentionUserId||null});
}

function reviewPreviewModal(c){
 const category=M.categories.find(x=>x.id===c.category_id)?.name||'—';
 const fields=[
  ['Cakupan',contentSchool(c)],['Platform Konten',platformLabels(c)],
  ['Kategori',category],['Format',c.content_format||'—'],
  ['PIC',personBy(c.assigned_to)],['Jadwal',fmt(c.planned_at)],
  ['Status',c.status],['Versi',String(c.version||1)]
 ];
 const history=M.reviews.filter(r=>r.content_id===c.id).slice(0,5);
 return '<div class="mh-modal-shade" data-mh-action="close-modal"><div class="mh-dialog mh-content-dialog mh-review-dialog" role="dialog" aria-modal="true" aria-label="Pratinjau Konten">'+
  '<div class="mh-dialog-head"><div><h2>Review Konten: '+text(c.title)+'</h2><small>Periksa konten, diskusikan dengan PIC melalui komentar, lalu pilih persetujuan atau revisi.</small></div>'+
  '<button type="button" data-mh-action="close-modal" aria-label="Tutup">✕</button></div>'+
  '<div class="mh-dialog-grid"><section class="mh-review-details">'+
  '<div class="mh-review-details-grid">'+fields.map(([label,value])=>
    '<div><small>'+text(label)+'</small><strong>'+text(value)+'</strong></div>').join('')+'</div>'+
  '<h3>Brief / Objective</h3><p class="mh-review-prose">'+text(c.brief||'—')+'</p>'+
  '<h3>Caption / Script</h3><p class="mh-review-prose">'+text(c.caption||'—')+'</p>'+
  '<h3>Dokumen / Asset</h3><p>'+textLink(c.asset_url,'Buka Lampiran Konten')+'</p>'+
  '<h3>Checklist Kelayakan</h3><div class="mh-review-checks">'+[
    ['Izin foto/video',c.consent_checked],['Hak cipta',c.copyright_checked],
    ['Akurasi informasi',c.accuracy_checked],['Standar identitas ARF',c.brand_checked]
   ].map(([label,checked])=>'<span>'+text(checked?'✓ ':'○ ')+text(label)+'</span>').join('')+'</div>'+
  (history.length?'<h3>Riwayat Review</h3>'+
   history.map(r=>'<p class="mh-review-history"><strong>'+text(r.decision)+'</strong> · '+fmt(r.created_at)+' — '+text(r.feedback||'Tanpa catatan')+'</p>').join(''):'')+
  '<footer class="mh-review-preview-footer">'+button('Tutup','close-modal')+
  (canReview(c)&&c.status==='In Review'?
   button('Setujui → Scheduled','content-approve','data-id="'+text(c.id)+'"')+
   button('Minta Revisi','content-revision','data-id="'+text(c.id)+'"'):'')+'</footer>'+
  '</section>'+contentCommentsPanel(c)+'</div></div></div>';
}
function modal(){
 if(!M.modal)return '';
 const c=M.editing||{},scope=userSchool()?'SCHOOL':(c.scope||'SCHOOL'),schoolId=userSchool()||c.school_id||'';
 if(M.modal==='review-preview')return reviewPreviewModal(c);
 let body='',title='',form='';
 if(M.modal==='report-recap'){
  title='Rekapitulasi Capaian Publikasi Media Sosial';form='mh-recap-form';
  const day=mediaPeriodFor(new Date()).slice(0,10);
  const start=day.slice(0,7)+'-01';
  body='<p class="mh-note">Unduh PDF landscape sesuai contoh resmi ARF: Jumlah Post Instagram dan TikTok (Week 1–5 bila diperlukan), Target Post, Pencapaian, Status, Keterangan, dan tanda tangan.</p>'+
   input('Tanggal Mulai','report_from',start,'date','required')+
   input('Tanggal Pelaporan','report_to',day,'date','required')+
   '<p class="mh-note">Jika periode melebihi lima minggu atau daftar sekolah panjang, PDF otomatis dilanjutkan ke halaman berikutnya. Target dan persentase tetap mengikuti seluruh rentang pelaporan.</p>';
 }else
 if(M.modal==='content'){
  title=c.id?'Edit Content':'New Content';form='mh-content-form';
  const existingPosts=M.publications.filter(p=>p.content_id===c.id);
  const lastRevision=M.reviews.find(r=>r.content_id===c.id&&r.decision==='revision');
  const evidenceFields=PLATFORM.map(platform=>{
   const recorded=existingPosts.find(post=>post.platform===platform&&
    ['pending','verified'].includes(post.verification_status)&&post.public_url);
   const available=M.accounts.filter(a=>a.active&&a.platform===platform&&a.scope===scope&&
    (scope==='ARF'||a.school_id===schoolId)).map(a=>({...a,name:accountLabel(a)}));
   return '<div class="mh-evidence-platform" data-publish-evidence="'+platform+'" hidden>'+
    '<h4>'+platform+'</h4>'+
    (recorded?
     input('URL Publikasi '+platform+' (sudah tercatat)','publish_url_'+platform,recorded.public_url,'url','readonly')+
     '<p class="mh-note">Tautan '+platform+' sudah tercatat ('+text(recorded.verification_status)+'). Tidak dikirim ulang.</p>'
     :select('Akun '+platform,'publish_account_'+platform,options(available,'','Pilih akun '+platform))+
      input('URL Publikasi '+platform+' (HTTPS)','publish_url_'+platform,'','url','placeholder="https://..."'))+
    '</div>';
  }).join('');
  body=(userSchool()?'<label class="mh-field"><span>Cakupan</span><input value="'+text(schoolName(userSchool()))+'" readonly aria-label="Cakupan sekolah" /><input type="hidden" name="scope" value="SCHOOL" /></label>':select('Cakupan','scope','<option value="SCHOOL" '+(scope==='SCHOOL'?'selected':'')+'>Sekolah/Institusi</option>'+
   (central()?'<option value="ARF" '+(scope==='ARF'?'selected':'')+'>ARF</option>':'')))+
   (central()?'<div data-mh-school>'+select('Sekolah/Institusi','school_id',options(M.schools.filter(s=>s.active||s.id===schoolId),schoolId,'Pilih sekolah'))+'</div>':
    '<input type="hidden" name="school_id" value="'+text(schoolId)+'">')+
   input('Judul Konten','title',c.title,'text','required minlength="3" maxlength="220"')+
   select('Kategori','category_id',options(M.categories,c.category_id,'Pilih kategori'),'required')+
   fieldText('Brief / Objective','brief',c.brief,true)+fieldText('Caption / Script','caption',c.caption)+
   input('Link Asset (HTTPS)','asset_url',c.asset_url,'url','placeholder="https://drive.google.com/..."')+
   select('Format','content_format',formatOptions.map(x=>'<option '+(x===(c.content_format||'Video Reels')?'selected':'')+'>'+x+'</option>').join(''))+
   '<fieldset class="mh-platform-fieldset"><legend>Platform Konten</legend><div class="mh-platform-select">'+
   PLATFORM.map(platform=>'<label><input type="checkbox" name="planned_platforms" value="'+platform+'" '+(c.planned_platforms?.includes(platform)?'checked':'')+' /><span>'+platform+'</span></label>').join('')+
   '</div><small>Pilih Instagram, TikTok, atau keduanya sesuai rencana publikasi.</small></fieldset>'+
   select('PIC','assigned_to',options(picCandidates(scope,schoolId),c.assigned_to||(scope==='ARF'?store.user?.id:''),'Pilih PIC','full_name'),'required')+
   input('Jadwal Publikasi (WIB)','planned_at',c.planned_at?mediaPeriodFor(c.planned_at).slice(0,16):'','datetime-local','required')+
   select('Status Produksi','status',statusOptions.map(x=>'<option '+(x===(c.status||'Planned')?'selected':'')+
    (['Approved','Revision'].includes(x)&&x!==(c.status||'Planned')?' disabled':'')+'>'+x+'</option>').join(''))+
   (c.status==='Revision'&&lastRevision?'<div class="mh-alert"><b>Revision:</b> '+text(lastRevision.feedback)+'</div>':'')+
   '<div data-mh-publish hidden><div class="mh-card mh-publish-box"><h3>Bukti konten sudah terbit</h3><p>Isi URL publikasi untuk setiap platform yang dipilih. Jika memilih Instagram dan TikTok, keduanya harus disertai bukti saat pertama kali diterbitkan.</p>'+
   '<div class="mh-evidence-list">'+evidenceFields+'</div>'+
   input('Tanggal & Jam Terbit (WIB)','publish_actual_at',mediaPeriodFor(new Date()).slice(0,16),'datetime-local')+
   '</div></div>'+
   (existingPosts.length?'<section class="mh-card"><h3>Link yang sudah dipublikasi</h3>'+existingPosts.map(p=>'<p><b>'+text(p.platform)+'</b>: '+textLink(p.public_url,'Buka konten')+' <small>('+text(p.verification_status)+')</small></p>').join('')+'</section>':'')+
   '<fieldset class="mh-checklist"><legend>Checklist kelayakan publikasi</legend>'+
   [['consent_checked','Izin penggunaan foto/video telah dipastikan'],['copyright_checked','Musik dan aset memiliki izin penggunaan'],
    ['accuracy_checked','Narasi dan informasi sudah diperiksa'],['brand_checked','Sesuai standar identitas dan privasi ARF']].map(([name,label])=>
    '<label class="mh-check"><input type="checkbox" name="'+name+'" '+(c[name]?'checked':'')+'> '+label+'</label>').join('')+
   '</fieldset>'+
   '<label class="mh-check"><input type="checkbox" name="strategic" '+(c.strategic?'checked':'')+'> Konten strategis (review tetap mengikuti pembuat konten)</label>'+
   '<label class="mh-check"><input type="checkbox" name="sensitive_flag" '+(c.sensitive_flag?'checked':'')+'> Materi sensitif / eskalasi ke pusat</label>'+
   (c.id?'<div class="mh-content-actions"><button type="button" class="mh-btn-outline" data-mh-action="content-archive" data-id="'+text(c.id)+'">Archive Content</button></div>':'');
 }else if(M.modal==='publication'){
  title=c.id?'Perbaiki Bukti Publikasi':'Submit Publication';form='mh-publication-form';
  body=select('Konten','content_id',options(eligibleContents().filter(x=>x.status==='Published'||x.status==='Scheduled'),c.content_id,'Pilih konten','title'),'required')+
   select('Platform','platform',PLATFORM.map(x=>'<option '+(x===(c.platform||'Instagram')?'selected':'')+'>'+x+'</option>').join(''))+
   select('Akun Media','account_id',options(M.accounts.filter(a=>a.active).map(a=>({...a,name:accountLabel(a)})),c.account_id,'Pilih akun media'),'required')+
   select('Format','format',formatOptions.map(x=>'<option '+(x===(c.format||'Video Reels')?'selected':'')+'>'+x+'</option>').join(''))+
   input('Tanggal & Jam Terbit (WIB)','actual_at',c.actual_at?mediaPeriodFor(c.actual_at).slice(0,16):mediaPeriodFor(new Date()).slice(0,16),'datetime-local','required')+
   input('URL Post Instagram / TikTok (HTTPS)','public_url',c.public_url,'url','required placeholder="https://..."')+
   input('Tautan Bukti Pendukung (opsional)','evidence_url',c.evidence_url,'url','placeholder="https://..."');
 }else if(M.modal==='school'){
  title=c.id?'Edit Master Sekolah':'Tambah Sekolah';form='mh-school-form';
  body=input('Kode Sekolah','code',c.code,'text','required maxlength="30" pattern="[A-Za-z0-9_-]{2,30}"')+
   input('Nama Sekolah','name',c.name,'text','required')+input('Regional','regional',c.regional)+
   select('Jenjang','level',['TPA','PAUD','TK','SD','SMP','SMA','SMK'].map(x=>'<option '+(x===(c.level||'SD')?'selected':'')+'>'+x+'</option>').join(''));
 }else if(M.modal==='account'){
  title=c.id?'Edit Akun Platform':'Tambah Akun Media';form='mh-account-form';
  body=select('Cakupan','scope','<option value="SCHOOL" '+(c.scope!=='ARF'?'selected':'')+'>Sekolah</option><option value="ARF" '+(c.scope==='ARF'?'selected':'')+'>ARF</option>')+
   '<div data-mh-school>'+select('Sekolah','school_id',options(M.schools.filter(s=>s.active||s.id===c.school_id),c.school_id,'Pilih sekolah'))+'</div>'+
   select('Platform','platform',PLATFORM.map(p=>'<option '+(p===(c.platform||'Instagram')?'selected':'')+'>'+p+'</option>').join(''))+
   input('Link Profil (HTTPS, opsional)','profile_url',c.profile_url,'url','placeholder="https://..."');
 }else if(M.modal==='target'){
  title=c.id?'Edit Target Global':'Target Mingguan Semua Sekolah';form='mh-target-form';
  body='<p class="mh-note">Target ini berlaku untuk <b>seluruh sekolah</b>, bukan sekolah tertentu.</p>'+
   select('Platform','platform',PLATFORM.map(p=>'<option '+(p===(c.platform||'Instagram')?'selected':'')+'>'+p+'</option>').join(''))+
   input('Kuota / minggu','quota',String(c.quota??2),'number','required min="0" max="100"')+
   input('Berlaku sejak','effective_from',c.effective_from||M.week,'date','required')+
   input('Berlaku sampai (opsional)','effective_until',c.effective_until||'','date')+
   fieldText('Alasan perubahan','reason',c.reason);
 }else if(M.modal==='member'){
  title=c.user_id?'Edit Pengguna & Hak Akses':'Assign Existing User';form='mh-member-form';
  const profile=M.people.find(p=>p.id===c.user_id)||{};
  body=(c.user_id?'<p class="mh-note">Perubahan nama/username memengaruhi login akun yang sama pada WorkFlow Planner.</p><input type="hidden" name="user_id" value="'+text(c.user_id)+'">':
    select('User akun existing','user_id',options(M.people,'','Pilih pengguna','full_name'),'required'))+
   (c.user_id?input('Nama Pengguna','full_name',profile.full_name||'', 'text','required minlength="2" maxlength="100"')+
    input('Username Login','username',profile.username||'', 'text','required pattern="[a-z][a-z0-9_]{2,29}" maxlength="30" autocomplete="off"'):'')+
   select('Media Role','role',['ARF_MANAGER','ARF_MEDIA_COORDINATOR','SCHOOL_MEDIA_COORDINATOR'].map(x=>'<option value="'+x+'" '+(x===c.role?'selected':'')+'>'+text(mediaRoleLabel(x))+'</option>').join(''))+
   '<div data-mh-member-school>'+select('Sekolah/Institusi','school_id',options(M.schools.filter(s=>s.active||s.id===c.school_id),c.school_id,'Pilih sekolah/institusi'))+'</div>'+
   select('Status Akun Media','active','<option value="true" '+(c.active!==false?'selected':'')+'>Aktif</option><option value="false" '+(c.active===false?'selected':'')+'>Nonaktif</option>');
 }else if(M.modal==='password'){
  title='Reset Password Pengguna';form='mh-password-form';
  body='<p class="mh-note">Reset password untuk <b>'+text(personBy(c.user_id))+'</b>. Password baru digunakan pada semua modul dengan akun yang sama, termasuk WorkFlow Planner.</p>'+
   input('Password Baru (minimal 12 karakter)','password','','password','required minlength="12" maxlength="128" autocomplete="new-password"');
 }else if(M.modal==='metrics'){
  title='Edit Metriks Konten';form='mh-metrics-form';
  const metric=latestMetrics(c.id),content=M.contents.find(x=>x.id===c.content_id);
  body='<p class="mh-note"><b>'+text(content?.title||'—')+'</b> · '+text(c.platform)+'. Setiap Simpan membuat pengamatan baru dan mempertahankan riwayat metrik sebelumnya.</p>'+
   input('Tanggal Pengamatan (WIB)','observed_at',metric?.observed_at?mediaPeriodFor(metric.observed_at).slice(0,16):mediaPeriodFor(new Date()).slice(0,16),'datetime-local','required')+
   ['views','likes','comments','shares'].map(k=>input(k==='views'?'Views':k==='likes'?'Likes':k==='comments'?'Comments':'Shares',k,String(metric?.[k]??0),'number','required min="0" step="1"')).join('');
 }else if(M.modal==='revision'){
  title='Permintaan Revision';form='mh-revision-form';
  body='<p class="mh-note"><b>'+text(c.title||'')+'</b> · Reviewer: '+text(reviewFor(c))+'</p>'+
   fieldText('Apa saja yang harus direvisi?','feedback','',true);
 }else if(M.modal==='schoolAccount'){
  title='Create School Account';form='mh-school-account-form';
  body=select('Sekolah penugasan','school_id',options(M.schools.filter(s=>s.active),'','Pilih sekolah'),'required')+
   input('Nama lengkap','full_name','','text','required minlength="2" maxlength="100"')+
   input('Username','username','','text','required pattern="[a-z][a-z0-9_]{2,29}" maxlength="30" autocomplete="off"')+
   input('Password awal (min. 12 karakter)','password','','password','required minlength="12" autocomplete="new-password"')+
   '<p class="mh-note">Akun menggunakan autentikasi WorkFlow Planner, tetapi tidak otomatis memiliki akses Planner atau One School.</p>';
 }
 const isContent=M.modal==='content';
 return '<div class="mh-modal-shade" data-mh-action="close-modal"><div class="mh-dialog '+(isContent?'mh-content-dialog':'')+'" role="dialog" aria-modal="true" aria-label="'+text(title)+'"><div class="mh-dialog-head"><h2>'+text(title)+'</h2><button type="button" data-mh-action="close-modal" aria-label="Tutup dialog">✕</button></div>'+
 (isContent?'<div class="mh-dialog-grid">':'')+
 '<form id="'+form+'" class="mh-form"><div class="mh-modal-body">'+body+'</div><footer><button type="button" class="mh-btn-outline" data-mh-action="close-modal">Batal</button><button type="submit" class="mh-btn" '+(M.busy?'disabled':'')+'>Simpan</button></footer></form>'+
 (isContent?contentCommentsPanel(c)+'</div>':'')+'</div></div>';
}
function syncModalFields(form){
 if(!form)return;
 const field=n=>form.querySelector('[name="'+n+'"]');
 const scope=field('scope')?.value||'SCHOOL';
 const school=field('school_id')?.value||userSchool()||'';
 const wrapper=form.querySelector('[data-mh-school]');
 if(wrapper){
  const visible=scope!=='ARF';
  wrapper.hidden=!visible;
  if(field('school_id'))field('school_id').required=visible;
 }
 if(form.id==='mh-content-form'){
  const pic=field('assigned_to');
  if(pic){
   const previous=pic.value||M.editing?.assigned_to||'';
   const eligible=picCandidates(scope,school);
   pic.innerHTML=options(eligible,previous,'Pilih PIC','full_name');
   if(!eligible.some(p=>p.id===previous))pic.value='';
   pic.disabled=scope==='SCHOOL'&&!school;
   pic.required=true;
  }
  const tagged=form.closest('.mh-dialog')?.querySelector('.mh-comment-tag');
  if(tagged){
   const selected=tagged.value;
   const ids=[field('assigned_to')?.value,M.editing?.created_by||store.user?.id].filter(Boolean);
   const unique=[...new Set(ids)];
   tagged.innerHTML='<option value="">Tanpa tag</option>'+unique.map(id=>
    '<option value="'+text(id)+'" '+(id===selected?'selected':'')+'>'+
    text(id===field('assigned_to')?.value?'PIC · '+commentPersonName(id,M.editing||{assigned_to:id}):'Pembuat · '+commentPersonName(id,M.editing||{created_by:id}))+'</option>').join('');
  }
  // Each planned platform owns a separate publication URL and account.
  // Changing the checkboxes never requires an unselected platform.
  const planned=[...form.querySelectorAll('[name="planned_platforms"]:checked')].map(input=>input.value);
  const isPublished=field('status')?.value==='Published';
  const isFirstPublish=M.editing?.status!=='Published';
  form.querySelectorAll('[data-publish-evidence]').forEach(panel=>{
   const platform=panel.dataset.publishEvidence;
   const active=isPublished&&planned.includes(platform);
   panel.hidden=!active;
   const url=panel.querySelector('[name="publish_url_'+platform+'"]');
   const account=panel.querySelector('[name="publish_account_'+platform+'"]');
   if(url)url.required=active&&isFirstPublish&&!url.readOnly;
   if(account)account.required=active&&isFirstPublish;
  });
 }
 const memberSchool=form.querySelector('[data-mh-member-school]');
 if(memberSchool){
  const visible=field('role')?.value==='SCHOOL_MEDIA_COORDINATOR';
  memberSchool.hidden=!visible;
  if(field('school_id'))field('school_id').required=visible;
 }
 const published=form.querySelector('[data-mh-publish]');
 if(published){
  const visible=field('status')?.value==='Published';
  published.hidden=!visible;
  const isNewPublished=M.editing?.status!=='Published';
  if(field('publish_actual_at'))field('publish_actual_at').required=visible&&isNewPublished;
 }
 const acc=field('account_id');
 if(acc&&form.id==='mh-publication-form'){
  if(form.id==='mh-publication-form'){
   const content=M.contents.find(c=>c.id===field('content_id')?.value);
   const choices=content?.planned_platforms?.length?content.planned_platforms:PLATFORM;
   const selectPlatform=field('platform');
   if(selectPlatform){
    const chosen=selectPlatform.value;
    selectPlatform.innerHTML=choices.map(x=>'<option>'+x+'</option>').join('');
    if(!choices.includes(chosen))selectPlatform.value=choices[0];
   }
  }
  const p=field('platform')?.value;
  const selectedContent=M.contents.find(c=>c.id===field('content_id')?.value);
  const actualScope=selectedContent?.scope||(userSchool()?'SCHOOL':scope);
  const actualSchool=selectedContent?.school_id||(actualScope==='SCHOOL'?school:null);
  const eligible=M.accounts.filter(a=>a.active&&a.platform===p&&a.scope===actualScope&&
   (actualScope==='ARF'||a.school_id===actualSchool));
  const previous=acc.value||M.editing?.account_id||'';
  acc.innerHTML=options(eligible.map(a=>({...a,name:accountLabel(a)})),previous,'Pilih akun platform');
  if(!eligible.some(a=>a.id===previous))acc.value='';
  acc.required=true;
 }
}
function render(){
 if(!store.user){root.innerHTML='<main class="mh-empty-access"><h1>ARF Media Hub</h1><p>Login menggunakan akun WorkFlow Planner untuk mengakses modul ini.</p><a class="mh-btn" href="/?next=media-hub">Login</a></main>';return;}
 if(!M.member){root.innerHTML='<main class="mh-empty-access"><h1>Akses ARF Media Hub diperlukan</h1><p>Akun ini belum memiliki keanggotaan Media Hub. Izin Planner tidak otomatis memberi akses Media Hub.</p><a class="mh-btn-outline" href="/">Kembali ke WorkFlow Planner</a></main>';return;}
 // A scope/school change may invalidate a previously selected creator/PIC.
 // Clear it before deriving content and analytics so no stale user silently
 // empties the tables or leaves a hidden selection active.
 if(contentFiltered()&&M.userFilter&&!scopedFilterUsers().some(p=>p.id===M.userFilter))
  M.userFilter='';
 root.innerHTML=shell();
 syncModalFields(document.querySelector('.mh-form'));
 // Provide column labels when tables stack vertically on small screens.
 document.querySelectorAll('.mh-table').forEach(table=>{
  const headings=[...table.querySelectorAll('thead th')].map(h=>h.textContent.trim());
  table.querySelectorAll('tbody tr').forEach(row=>
   [...row.querySelectorAll('td')].forEach((cell,i)=>cell.dataset.label=headings[i]||''));
 });
}
function startModal(type,item=null){M.modal=type;M.editing=item;M.error='';render();}
function formData(form){return Object.fromEntries(new FormData(form).entries());}
const toIso=value=>value?new Date(value+':00+07:00').toISOString():null;
async function createOrUpdate(table,record,id){
 if(id)return store.rest(table,'PATCH','?id=eq.'+escapeId(id),record);
 return store.rest(table,'POST','',record);
}
async function handleSubmit(form,draftComment=null){
 if(form.id?.startsWith('mh-review-assignment-')){
  if(!manager())throw Error('Hanya ARF Manager dapat mengatur penugasan review dan verifikasi.');
  const coordinator=form.dataset.coordinator;
  if(!M.members.some(m=>m.user_id===coordinator&&m.role==='ARF_MEDIA_COORDINATOR'&&m.active))
   throw Error('Koordinator Media Sosial ARF tidak aktif atau tidak ditemukan.');
  const selected=[...new Set(new FormData(form).getAll('school_id').map(String))];
  await store.rpc('media_assign_coordinator_schools',{p_coordinator:coordinator,p_schools:selected});
  M.toast='Penugasan sekolah untuk '+personBy(coordinator)+' berhasil disimpan.';
  await refresh();return;
 }

 if(form.id==='mh-recap-form'){
  const values=Object.fromEntries(new FormData(form));
  const data=buildMediaRecap({from:values.report_from,to:values.report_to,schools:M.schools,
   contents:M.contents,publications:M.publications,members:M.members,people:M.people,
   targets:M.targets,onlySchool:userSchool()});
  const PDF=await loadJsPDF();
  saveMediaRecapPdf(PDF,data,M.reportSettings||{});
  M.modal=null;M.editing=null;M.toast='PDF Rekapitulasi Capaian Publikasi Media Sosial telah dibuat.';render();return;
 }
 if(form.id==='mh-report-settings-form'){
  if(!manager())throw Error('Hanya ARF Manager dapat mengubah identitas penandatangan laporan.');
  const fields=Object.fromEntries(new FormData(form));
  const payload={city:String(fields.city||'').trim(),prepared_name:String(fields.prepared_name||'').trim(),
   checked_name:String(fields.checked_name||'').trim(),approved_name:String(fields.approved_name||'').trim(),
   updated_by:store.user.id,updated_at:new Date().toISOString()};
  if(Object.values(payload).slice(0,4).some(s=>!s||s.length>120))
   throw Error('Isi kota dan ketiga Nama Lengkap, maksimal 120 karakter.');
  if(M.reportSettings)await store.rest('media_report_settings','PATCH','?id=eq.1',payload);
  else await store.rest('media_report_settings','POST','',{id:1,...payload});
  M.toast='Nama penandatangan laporan tersimpan.';await refresh();return;
 }
 const values=formData(form);
 if(form.id==='mh-content-form'){
  const current=M.editing,scope=userSchool()?'SCHOOL':values.scope;
  const schoolId=scope==='SCHOOL'?(userSchool()||values.school_id||null):null;
  if(scope==='SCHOOL'&&!schoolId)throw Error('Pilih sekolah.');
  if(current?.id&&(scope!==current.scope||schoolId!==(current.school_id||null)))throw Error('Cakupan dan sekolah konten lama tidak dapat diubah; buat konten baru.');
  if(!picCandidates(scope,schoolId).some(p=>p.id===values.assigned_to))throw Error('PIC harus pengguna aktif sesuai cakupan dan sekolah/institusi.');
  if(!values.status)throw Error('Pilih status produksi.');
  const planned=[...form.querySelectorAll('[name="planned_platforms"]:checked')].map(input=>input.value);
  if(!planned.length||planned.some(p=>!PLATFORM.includes(p)))throw Error('Pilih minimal satu Platform Konten: Instagram atau TikTok.');
  if(M.publications.some(post=>post.content_id===current?.id&&!planned.includes(post.platform)))
   throw Error('Platform yang telah memiliki riwayat publikasi tidak boleh dihapus dari rencana konten.');
  if(draftComment?.mentionUserId&&![values.assigned_to,current?.created_by||store.user.id].includes(draftComment.mentionUserId))
   throw Error('Tag hanya dapat diberikan kepada pembuat atau PIC konten.');
  if(values.asset_url&&!validAttachment(values.asset_url))throw Error('Link asset harus menggunakan HTTPS.');
  if(!values.category_id||!values.assigned_to||!values.planned_at||!values.brief?.trim())throw Error('Kategori, PIC, Brief dan Jadwal wajib diisi.');
  if(['Approved','Revision'].includes(values.status)&&(!current||current.status!==values.status))
   throw Error('Approved dan Revision hanya diputuskan melalui Review & Feedback.');
  const wantsPublish=values.status==='Published';
  if(wantsPublish&&!current?.id)throw Error('Simpan dan ajukan konten untuk review sebelum Published.');
  const needsProof=wantsPublish&&current.status!=='Published';
  // A single media_publish_content RPC atomically records Instagram and TikTok.
  // The server inserts one publication row per platform; the PIC KPI counts each
  // after verification, rather than interpreting the checked boxes as posts.
  const existingPosts=M.publications.filter(post=>post.content_id===current?.id);
  const publishPosts=wantsPublish?mediaBuildPublicationProofs(
   planned,values,M.accounts,existingPosts,scope,schoolId,needsProof):[];
  if(needsProof&&!publishPosts.length)
   throw Error('Isi bukti publikasi Instagram/TikTok sebelum status Published.');
  if(publishPosts.length){
   if(!current||!['Scheduled','Published'].includes(current.status)||current.review_status!=='approved')
    throw Error('Publikasi hanya dapat dilakukan setelah disetujui dan menjadi Scheduled.');
   if(!values.publish_actual_at)throw Error('Tanggal dan jam publikasi wajib diisi.');
  }
  const payload={title:values.title.trim(),category_id:values.category_id,brief:values.brief.trim(),caption:(values.caption||'').trim(),
   asset_url:values.asset_url||null,assigned_to:values.assigned_to,
   planned_at:toIso(values.planned_at),status:needsProof?current.status:values.status,
   content_format:values.content_format||'Video Reels',planned_platforms:planned,strategic:!!values.strategic,
   consent_checked:!!values.consent_checked,copyright_checked:!!values.copyright_checked,
   accuracy_checked:!!values.accuracy_checked,brand_checked:!!values.brand_checked,
   sensitive_flag:!!values.sensitive_flag};
  if(['In Review','Approved','Scheduled','Published'].includes(values.status)&&
      !(payload.consent_checked&&payload.copyright_checked&&payload.accuracy_checked&&payload.brand_checked))
   throw Error('Selesaikan checklist izin, hak cipta, akurasi dan standar ARF.');
  if(!current?.id){payload.scope=scope;payload.school_id=schoolId;payload.created_by=store.user.id;}
  const saved=await createOrUpdate('media_contents',payload,current?.id);
  const contentId=current?.id||saved?.[0]?.id;
  if(draftComment?.body?.trim()){
   try{
    if(!contentId)throw Error('ID konten tidak ditemukan.');
    await saveComment(contentId,draftComment.body,draftComment.mentionUserId);
   }catch(error){
    M.editing=saved?.[0]||current;
    await refresh();
    throw Error('Konten berhasil disimpan, tetapi komentar belum terkirim: '+error.message);
   }
  }
  if(publishPosts.length){
   try{
    await store.rpc('media_publish_content',{
     p_content:current.id,
     p_posts:publishPosts,
     p_actual_at:toIso(values.publish_actual_at)
    });
   }catch(error){
    await refresh();
    throw Error('Perubahan konten tersimpan, tetapi bukti publikasi belum tercatat: '+error.message);
   }
  }
 }else if(form.id==='mh-publication-form'){
  const current=M.editing,content=M.contents.find(c=>c.id===values.content_id);
  if(!content)throw Error('Konten belum dipilih.');
  const url=(values.public_url||'').trim();if(!validAttachment(url))throw Error('Gunakan URL HTTPS.');
  if(content.planned_platforms?.length&&!content.planned_platforms.includes(values.platform))
   throw Error('Platform publikasi tidak termasuk dalam rencana konten ini.');
  const account=M.accounts.find(a=>a.id===values.account_id);
  if(!account||!account.active||account.platform!==values.platform||
      account.school_id!==content.school_id||account.scope!==content.scope)
   throw Error('Pilih akun sesuai platform dan cakupan konten.');
  if(!values.actual_at)throw Error('Tanggal publikasi wajib diisi.');
  if(current?.id){
   await createOrUpdate('media_publications',{platform:values.platform,account_id:values.account_id,
    format:values.format,public_url:url,evidence_url:values.evidence_url||null,
    actual_at:toIso(values.actual_at),verification_status:'pending'},current.id);
  }else{
   await store.rpc('media_publish_content',{p_content:content.id,
    p_posts:[{platform:values.platform,account_id:values.account_id,url}],
    p_actual_at:toIso(values.actual_at)});
  }
 }else if(form.id==='mh-school-form'){
  const record={code:values.code.trim(),name:values.name.trim(),regional:(values.regional||'').trim(),level:values.level};
  await createOrUpdate('media_schools',record,M.editing?.id);
 }else if(form.id==='mh-account-form'){
  const scope=values.scope==='ARF'?'ARF':'SCHOOL';
  if(scope==='SCHOOL'&&!values.school_id)throw Error('Pilih sekolah.');
  if(values.profile_url&&!validAttachment(values.profile_url))throw Error('Link profil harus menggunakan HTTPS.');
  const record={scope,school_id:scope==='ARF'?null:values.school_id,
    platform:values.platform,profile_url:values.profile_url||null};
  await createOrUpdate('media_accounts',record,M.editing?.id);
 }else if(form.id==='mh-target-form'){
  if(!manager())throw Error('Hanya ARF Manager dapat mengubah target.');
  if(values.effective_until&&values.effective_until<values.effective_from)throw Error('Tanggal akhir harus setelah tanggal mulai.');
  const record={school_id:null,platform:values.platform,quota:Number(values.quota),
    effective_from:values.effective_from,effective_until:values.effective_until||null,
    reason:(values.reason||'').trim()};
  if(!M.editing?.id)record.created_by=store.user.id;
  await createOrUpdate('media_targets',record,M.editing?.id);
 }else if(form.id==='mh-member-form'){
  if(!central())throw Error('Hanya Koordinator ARF atau ARF Manager dapat mengubah hak akses.');
  if(!values.user_id)throw Error('Pilih pengguna.');
  if(values.role==='SCHOOL_MEDIA_COORDINATOR'&&!values.school_id)throw Error('Sekolah wajib dipilih.');
  const record={role:values.role,school_id:values.role==='SCHOOL_MEDIA_COORDINATOR'?values.school_id:null,active:values.active!=='false'};
  if(M.editing?.user_id){
   const profile=M.people.find(p=>p.id===M.editing.user_id)||{};
   const fullName=(values.full_name||'').trim(),username=(values.username||'').trim().toLowerCase();
   if(!fullName||!username)throw Error('Nama pengguna dan username wajib diisi.');
   if(fullName!==profile.full_name||username!==profile.username){
     await callProvision({action:'update',user_id:values.user_id,full_name:fullName,username});
   }
  }
  if(M.members.some(m=>m.user_id===values.user_id))
   await store.rest('media_members','PATCH','?user_id=eq.'+escapeId(values.user_id),record);
  else await store.rest('media_members','POST','',{user_id:values.user_id,...record});
 }else if(form.id==='mh-password-form'){
  if(!central()||!M.editing?.user_id)throw Error('Tidak memiliki izin mengelola password.');
  if((values.password||'').length<12)throw Error('Password minimal 12 karakter.');
  await callProvision({action:'reset',user_id:M.editing.user_id,password:values.password});
 }else if(form.id==='mh-metrics-form'){
  const post=M.publications.find(p=>p.id===M.editing?.id),content=M.contents.find(c=>c.id===post?.content_id);
  if(!post||content?.status!=='Published')throw Error('Metrik hanya untuk konten Published.');
  const record={observed_at:toIso(values.observed_at)};
  for(const k of ['views','likes','comments','shares']){
   if(!/^\d+$/.test(String(values[k]||'')))throw Error(k+' harus bilangan bulat positif atau nol.');
   record[k]=Number(values[k]);if(!Number.isSafeInteger(record[k]))throw Error(k+' terlalu besar.');
  }
  // New observation: retain previous measurements for the timeline.
  await store.rest('media_metrics','POST','',{publication_id:post.id,...record,updated_by:store.user.id});
 }else if(form.id==='mh-revision-form'){
  if(!M.editing?.id||!canReview(M.editing))throw Error('Tidak berhak memberikan revisi.');
  const feedback=(values.feedback||'').trim();if(feedback.length<3)throw Error('Catatan revisi wajib diisi.');
  await store.rpc('media_review_content',{p_content:M.editing.id,p_decision:'revision',p_feedback:feedback});
 }else if(form.id==='mh-school-account-form'){
  await callProvision({action:'create',school_id:values.school_id,username:values.username.trim(),
   full_name:values.full_name.trim(),password:values.password});
 }else return;
 M.modal=null;M.editing=null;M.toast='Data berhasil disimpan.';await refresh();
}
async function callProvision(payload){
 const root=(window.__WORKFLOW_CONFIG__?.supabaseUrl||'').replace(/\/$/,'');
 const key=window.__WORKFLOW_CONFIG__?.supabaseAnonKey||'';
 if(!root||!isConnected)throw Error('Pembuatan akun membutuhkan layanan Supabase.');
 await store.ensureToken();
 const r=await fetch(root+'/functions/v1/media-school-accounts',{method:'POST',headers:{'Content-Type':'application/json','apikey':key,'Authorization':'Bearer '+store.session.access_token},body:JSON.stringify(payload)});
 const response=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(response.message||'Tidak dapat mengelola akun');
 return response;
}
async function exportReport(format){
 const invalid=monthlyRangeError();
 if(invalid)throw Error(invalid);
 const rows=mediaRankMonthly(monthlyScores());
 const {from,to}=reportingBounds(),period=from+' sampai '+to;
 if(format==='xlsx'){
  const blob=new Blob([createMediaPerformanceXlsx(rows,period)],
   {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  download(blob,'arf-media-hub-capaian-'+from+'_sd_'+to+'.xlsx');
 }else{
  const PDF=await loadJsPDF(),doc=new PDF({orientation:'landscape',unit:'mm',format:'a4'});
  let y=18;
  doc.setFontSize(14);
  doc.text('ARF Media Hub - Capaian Target Bulanan',12,y);y+=10;
  doc.setFontSize(9);
  doc.text('Periode: '+period+' | Verified IG / TikTok | Peringkat capaian',12,y);y+=10;
  const header=()=>{
   doc.setFillColor(230,239,232);doc.rect(11,y-5,274,8,'F');
   doc.text('#',13,y);doc.text('Cakupan / Sekolah',25,y);
   doc.text('Instagram',148,y);doc.text('TikTok',181,y);
   doc.text('Capaian',225,y);y+=8;
  };
  header();
  for(const x of rows){
   if(y>188){doc.addPage();y=19;header();}
   const label=x.school.name+(x.coordinator?' - '+x.coordinator:'');
   doc.text(String(x.rank),13,y);
   doc.text(label.slice(0,67),25,y);
   doc.text(x.ig+'/'+x.quotaIG,148,y);
   doc.text(x.tt+'/'+x.quotaTT,181,y);
   doc.text(x.rawCompletion===null?'N/A':x.rawCompletion.toFixed(1)+'%',225,y);
   y+=7;
  }
  doc.save('arf-media-hub-capaian-'+from+'_sd_'+to+'.pdf');
 }
}
function download(blob,name){const href=URL.createObjectURL(blob),link=document.createElement('a');link.href=href;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);}
async function handleAction(action,element,reviewDraft=null){
 if(action==='menu'){M.mobileMenu=!M.mobileMenu;render();return;}
 if(action==='table-sort'){
  const table=element.dataset.table,key=element.dataset.key;
  if(!TABLE_SORT_KEYS[table]?.includes(key))throw Error('Kolom pengurutan tidak dikenal.');
  const state=M.tableSort[table];
  M.tableSort[table]={key,direction:state.key===key&&state.direction==='asc'?'desc':'asc'};
  render();return;
 }
 if(action==='dashboard-focus'){
  if(M.view!=='Dashboard')return;
  const nextScope=element.dataset.scope;
  const nextSchool=element.dataset.school||'';
  if(!['SCHOOL','ARF'].includes(nextScope))throw Error('Cakupan tidak valid.');
  if(!central()&&(nextScope!=='SCHOOL'||nextSchool!==userSchool()))throw Error('Tidak berhak melihat institusi lain.');
  if(nextScope==='SCHOOL'&&!M.schools.some(s=>s.id===nextSchool))throw Error('Sekolah tidak ditemukan.');
  M.scope=nextScope;M.school=nextScope==='SCHOOL'?nextSchool:'';
  M.userFilter=nextScope==='ARF'?element.dataset.user||'':'';
  M.toast='Menampilkan data '+(nextScope==='ARF'?'ARF':schoolName(nextSchool))+'.';
  render();
  document.querySelector('.mh-filterbar')?.scrollIntoView({block:'start',behavior:'smooth'});
  return;
 }
 if(action==='notification-toggle'){M.notificationOpen=!M.notificationOpen;render();return;}
 if(action==='notification-open'){
  const message=M.notifications.find(n=>n.id===element.dataset.id);
  if(!message)return;
  if(!message.read_at)await store.rest('media_notifications','PATCH','?id=eq.'+escapeId(message.id),{read_at:new Date().toISOString()});
  M.notificationOpen=false;
  const item=M.contents.find(c=>c.id===message.content_id);
  if(item&&!item.archived_at){M.modal='content';M.editing=item;}
  M.toast='';await refresh();return;
 }
 if(action==='notifications-read-all'){
  await store.rest('media_notifications','PATCH','?recipient_user_id=eq.'+escapeId(store.user.id)+'&read_at=is.null',{read_at:new Date().toISOString()});
  M.notificationOpen=false;await refresh();return;
 }
 if(action==='logout'){await store.logout();window.location.href='/';return;}
 if(action==='close-modal'){M.modal=null;M.editing=null;render();if(mediaLiveSync.getStatus().pending)mediaLiveSync.queueRefresh();return;}
 if(action==='review-open'){
  const content=M.contents.find(c=>c.id===element.dataset.id);
  if(!mediaIsPendingReview(content)){await refresh();throw Error(mediaReviewBlockingReason(content));}
  return startModal('review-preview',content);
 }
 if(action==='publication-preview'){
  const publication=M.publications.find(p=>p.id===element.dataset.id);
  const content=M.contents.find(c=>c.id===publication?.content_id);
  if(!publication||publication.verification_status!=='pending'||!content||
    content.archived_at||!contentMatches(content))throw Error('Bukti publikasi tidak ditemukan.');
  return startModal('review-preview',content);
 }
 if(action==='report-recap')return startModal('report-recap');
 if(action==='content-new')return startModal('content');
 if(action==='content-edit')return startModal('content',M.contents.find(c=>c.id===element.dataset.id)||null);
 if(action==='publication-new')return startModal('publication');
 if(action==='publication-edit')return startModal('publication',M.publications.find(p=>p.id===element.dataset.id)||null);
 if(action==='school-new'&&central())return startModal('school');
 if(action==='school-edit'&&central())return startModal('school',M.schools.find(s=>s.id===element.dataset.id));
 if(action==='school-toggle'&&central()){
  const school=M.schools.find(s=>s.id===element.dataset.id);
  if(!school)throw Error('Sekolah tidak ditemukan.');
  if(!confirm((school.active?'Hapus/nonaktifkan':'Aktifkan')+' Master Sekolah '+school.name+'? Riwayat konten tetap disimpan.'))return;
  await store.rest('media_schools','PATCH','?id=eq.'+escapeId(school.id),{active:!school.active});
  M.toast='Status Master Sekolah diperbarui.';await refresh();return;
 }
 if(action==='account-new'&&central())return startModal('account');
 if(action==='account-edit'&&central())return startModal('account',M.accounts.find(a=>a.id===element.dataset.id));
 if(action==='account-toggle'&&central()){
  const account=M.accounts.find(a=>a.id===element.dataset.id);if(!account)throw Error('Akun media tidak ditemukan.');
  if(!confirm((account.active?'Hapus/nonaktifkan':'Aktifkan')+' akun '+accountLabel(account)+'?'))return;
  await store.rest('media_accounts','PATCH','?id=eq.'+escapeId(account.id),{active:!account.active});
  M.toast='Status akun platform diperbarui.';await refresh();return;
 }
 if(action==='target-new'&&manager())return startModal('target');
 if(action==='target-edit'&&manager())return startModal('target',M.targets.find(t=>t.id===element.dataset.id));
 if(action==='target-toggle'&&manager()){
  const target=M.targets.find(t=>t.id===element.dataset.id);if(!target)throw Error('Target tidak ditemukan.');
  if(!confirm((target.active?'Hapus/nonaktifkan':'Aktifkan')+' target global '+target.platform+'?'))return;
  await store.rest('media_targets','PATCH','?id=eq.'+escapeId(target.id),{active:!target.active});
  M.toast='Status target diperbarui.';await refresh();return;
 }
 if(action==='member-new'&&central())return startModal('member');
 if(action==='member-edit'&&central())return startModal('member',M.members.find(m=>m.user_id===element.dataset.id));
 if(action==='analytics-average'){
  if(M.view!=='Performance Analytics')return;
  M.metricContentFilter='';render();
  document.getElementById('mh-analytics-metric-graph')?.scrollIntoView({block:'start',behavior:'smooth'});
  return;
 }
 if(action==='analytics-plot-content'){
  if(M.view!=='Performance Analytics')return;
  const contentId=element.dataset.id;
  const content=M.contents.find(c=>c.id===contentId);
  if(!content||content.status!=='Published'||content.archived_at)
   throw Error('Konten Published tidak ditemukan.');
  const available=M.publications.some(p=>{
   if(p.content_id!==contentId)return false;
   if(!central())return content.school_id===userSchool();
   if(M.scope==='ARF'&&content.scope!=='ARF')return false;
   if(M.scope==='SCHOOL'&&content.scope!=='SCHOOL')return false;
   return !M.school||content.school_id===M.school;
  });
  if(!available)throw Error('Konten tidak tersedia untuk cakupan yang dipilih.');
  M.metricContentFilter=contentId;render();
  document.getElementById('mh-analytics-metric-graph')?.scrollIntoView({block:'start',behavior:'smooth'});
  return;
 }
 if(action==='metric-edit'){
  const p=publishedRecords().find(x=>x.id===element.dataset.id);
  if(!p)throw Error('Konten Published tidak ditemukan.');
  return startModal('metrics',p);
 }
 if(action==='school-account-new'&&central())return startModal('schoolAccount');
 if(action==='content-archive'){
  const c=M.contents.find(c=>c.id===element.dataset.id);
  if(!c||c.archived_at)throw Error('Konten tidak ditemukan.');
  if(!confirm('Arsipkan konten '+c.title+'? Riwayat bukti publikasi tetap tersimpan.'))return;
  await store.rest('media_contents','PATCH','?id=eq.'+escapeId(c.id),{archived_at:new Date().toISOString()});
  M.modal=null;M.toast='Konten diarsipkan, bukti publikasi tetap tersimpan.';await refresh();return;
 }

 if(action==='archive-restore'){
  const content=M.contents.find(c=>c.id===element.dataset.id);
  if(!content?.archived_at||!contentMatches(content,true))throw Error('Konten arsip tidak ditemukan.');
  if(!confirm('Pulihkan konten "'+content.title+'" ke Content Workspace?'))return;
  const updated=await store.rest('media_contents','PATCH','?id=eq.'+escapeId(content.id),{archived_at:null});
  if(!Array.isArray(updated)||!updated.some(c=>c.id===content.id))throw Error('Tidak dapat memulihkan konten. Periksa akses pengguna.');
  M.toast='Konten berhasil dipulihkan.';await refresh();return;
 }
 if(action==='archive-delete'){
  if(!manager())throw Error('Hanya ARF Manager dapat menghapus arsip permanen.');
  const content=M.contents.find(c=>c.id===element.dataset.id);
  if(!content?.archived_at||!contentMatches(content,true))throw Error('Konten arsip tidak ditemukan.');
  if(M.publications.some(p=>p.content_id===content.id)||M.reviews.some(r=>r.content_id===content.id))
   throw Error('Arsip memiliki riwayat publikasi atau review dan tidak dapat dihapus permanen.');
  if(!confirm('HAPUS PERMANEN konten "'+content.title+'"? Tindakan ini tidak dapat dibatalkan.'))return;
  if(prompt('Ketik HAPUS untuk mengonfirmasi penghapusan permanen:')!=='HAPUS')return;
  const removed=await store.rest('media_contents','DELETE','?id=eq.'+escapeId(content.id)+'&archived_at=not.is.null&select=id');
  if(!Array.isArray(removed)||!removed.some(item=>item.id===content.id))
   throw Error('Arsip tidak terhapus. Hanya ARF Manager boleh menghapus konten yang tidak memiliki riwayat publikasi atau review.');
  M.toast='Konten arsip telah dihapus permanen.';await refresh();return;
 }
 if(action==='content-approve'||action==='content-revision'){
  const content=M.contents.find(c=>c.id===element.dataset.id);
  const localBlock=mediaReviewBlockingReason(content);
  if(localBlock){await refresh();throw Error(localBlock);}
  if(!canReview(content))throw Error('Konten ini harus direview oleh '+reviewFor(content)+'.');
  // Check the latest server state before accepting the decision or saving
  // comments. Another user may have already archived or approved the card.
  const latest=(await store.rest('media_contents','GET',
   '?select=id,title,school_id,scope,status,review_status,archived_at,created_by,author_role,version&id=eq.'+
   escapeId(content.id)+'&limit=1'))[0];
  const liveBlock=mediaReviewBlockingReason(latest);
  if(liveBlock){
   M.modal=null;M.editing=null;await refresh();
   throw Error(liveBlock);
  }
  if(!canReview(latest)){
   await refresh();
   throw Error('Penugasan reviewer telah berubah. Konten harus direview oleh '+reviewFor(latest)+'.');
  }
  // Reviewer comments and optional @PIC/@Pembuat mention are saved before
  // moving the content to Approved or opening the revision form.
  if(reviewDraft?.body?.trim())await saveComment(content.id,reviewDraft.body,reviewDraft.mentionId);
  if(action==='content-revision')return startModal('revision',latest);
  try{
   await store.rpc('media_review_content',{p_content:latest.id,p_decision:'approved',p_feedback:''});
  }catch(error){
   // The authoritative RPC remains the final guard for racing approvals.
   if(/Only content In Review can be reviewed|not assigned to review/i.test(error?.message||'')){
    M.modal=null;M.editing=null;await refresh();
    throw Error('Status atau penugasan konten berubah saat persetujuan. Daftar review telah diperbarui; periksa status terbaru.');
   }
   throw error;
  }
  M.modal=null;M.editing=null;M.toast='Konten disetujui dan otomatis masuk Scheduled.';await refresh();return;
 }
 if(action==='publication-withdraw'){
  if(!manager())throw Error('Hanya ARF Manager boleh menarik publikasi terverifikasi.');
  const reason=prompt('Alasan pencabutan publikasi (minimal 8 karakter, wajib dicatat):')||'';
  if(reason.trim().length<8)throw Error('Alasan harus minimal 8 karakter.');
  await store.rpc('media_withdraw_publication',{p_publication:element.dataset.id,p_reason:reason});
  M.toast='Publikasi ditarik dengan catatan audit; skor mingguan diperbarui.';await refresh();return;
 }
 if(action==='publication-verify'||action==='publication-reject'){
  const publication=M.publications.find(p=>p.id===element.dataset.id);
  if(!publication||!canVerify(publication))
   throw Error('Verifikasi hanya untuk sekolah penugasan; publikasi sendiri tidak boleh diverifikasi.');
  const reason=action==='publication-reject'?prompt('Alasan penolakan (wajib):')||'':'';
  if(action==='publication-reject'&&reason.trim().length<3)throw Error('Alasan minimal 3 karakter.');
  await store.rpc('media_verify_publication',{p_publication:element.dataset.id,p_decision:action==='publication-verify'?'verified':'rejected',p_reason:reason});
  M.toast='Verifikasi tercatat.';await refresh();return;
 }
 if(action==='member-toggle'){
  if(!central())throw Error('Hanya Koordinator ARF atau ARF Manager dapat mengubah akses Media Hub.');
  const member=M.members.find(m=>m.user_id===element.dataset.id);
  if(!member)throw Error('Pengguna tidak ditemukan.');
  if(!confirm((member.active?'Hapus akses Media Hub untuk ':'Aktifkan kembali ')+personBy(member.user_id)+'? Hak akses WorkFlow Planner tetap aman.'))return;
  await store.rest('media_members','PATCH','?user_id=eq.'+escapeId(member.user_id),{active:!member.active});
  M.toast='Akses Media Hub diperbarui tanpa menghapus akun Planner.';await refresh();return;
 }
 if(action==='planner-toggle'){
  if(!central())throw Error('Hanya Koordinator ARF atau ARF Manager dapat mengubah izin Workspace baru.');
  const member=M.members.find(m=>m.user_id===element.dataset.id);
  if(!member)throw Error('Anggota tidak ditemukan.');
  await store.rest('media_members','PATCH','?user_id=eq.'+escapeId(member.user_id),{planner_enabled:!member.planner_enabled});
  M.toast='Izin bergabung ke Planner diperbarui; keanggotaan Workspace tetap harus diberikan secara terpisah.';
  await refresh();return;
 }
 if(action==='account-reset'){
  if(!central())throw Error('Akses ditolak.');
  const member=M.members.find(m=>m.user_id===element.dataset.id);
  if(!member||member.role==='ARF_MANAGER')throw Error('Password ARF Manager hanya dapat direset oleh pemilik akun.');
  return startModal('password',member);
 }
 if(action==='export-xlsx'||action==='export-pdf')return exportReport(action==='export-xlsx'?'xlsx':'pdf');
}
document.addEventListener('click',e=>{
 const visibility=e.target.closest('[data-mh-password-toggle]');
 if(visibility){
  e.preventDefault();
  const password=visibility.closest('.mh-password-control')?.querySelector('input');
  if(password){
   const showing=password.type==='password';
   password.type=showing?'text':'password';
   visibility.textContent=showing?'Sembunyikan':'Lihat';
   visibility.setAttribute('aria-pressed',String(showing));
   visibility.setAttribute('aria-label',showing?'Sembunyikan password':'Tampilkan password');
  }
  return;
 }
 const button=e.target.closest('[data-mh-action]');if(button){
  if(button.dataset.mhAction==='comment-send'){
   e.preventDefault();
   const contentId=M.editing?.id;
   const panel=button.closest('.mh-comments-panel');
   const body=panel?.querySelector('.mh-comment-draft')?.value||'';
   const mentionId=panel?.querySelector('.mh-comment-tag')?.value||null;
   if(!contentId){M.error='Simpan konten terlebih dahulu sebelum berdiskusi.';render();return;}
   busy(async()=>{
    if(!body.trim())throw Error('Tulis komentar sebelum mengirim.');
    await saveComment(contentId,body,mentionId);
    M.toast='Komentar terkirim.';await refresh();
   });
   return;
  }
  // The modal backdrop closes only on a direct backdrop click, never from
  // clicking inputs, labels, links, or blank space inside the dialog.
  if(button.classList.contains('mh-modal-shade')&&e.target!==button)return;
  e.preventDefault();
  const draftPanel=['content-approve','content-revision'].includes(button.dataset.mhAction)
   ?button.closest('.mh-review-dialog')?.querySelector('.mh-comments-panel'):null;
  const reviewDraft=draftPanel?{
   body:draftPanel.querySelector('.mh-comment-draft')?.value||'',
   mentionId:draftPanel.querySelector('.mh-comment-tag')?.value||null
  }:null;
  busy(()=>handleAction(button.dataset.mhAction,button,reviewDraft));return;
 }
 const nav=e.target.closest('[data-mh-view]');if(nav){M.view=nav.dataset.mhView;if(M.view==='Performance Analytics'){M.userFilter='';M.platform='';M.metricContentFilter='';}M.mobileMenu=false;M.toast='';M.error='';render();return;}
 const row=e.target.closest('[data-mh-plot-row]');
 if(row&&!e.target.closest('button,a,input,select,textarea,label,[data-mh-action]')){
  e.preventDefault();busy(()=>handleAction('analytics-plot-content',row));return;
 }
});
document.addEventListener('keydown',e=>{
 const row=e.target.closest('[data-mh-plot-row]');
 if(row&&e.target===row&&(e.key==='Enter'||e.key===' ')){
  e.preventDefault();busy(()=>handleAction('analytics-plot-content',row));
 }
});
document.addEventListener('change',e=>{
 const n=e.target.name||e.target.dataset.mhFilter;
 if(n&&(/^(sort_key_|sort_dir_)/).test(n)){
  const [kind,table]=n.startsWith('sort_key_')?['key',n.slice('sort_key_'.length)]:['direction',n.slice('sort_dir_'.length)];
  if(TABLE_SORT_KEYS[table]){
   const value=e.target.value;
   if(kind==='key'&&TABLE_SORT_KEYS[table].includes(value))M.tableSort[table]={...M.tableSort[table],key:value};
   if(kind==='direction'&&['asc','desc'].includes(value))M.tableSort[table]={...M.tableSort[table],direction:value};
   render();
  }
  return;
 }
 if(n==='filter_school'){M.school=e.target.value;M.userFilter='';M.metricContentFilter='';render();}
 if(n==='filter_scope'){
  M.scope=e.target.value;
  // Each scope starts from its full collection. A previous institution/user
  // must not silently narrow ALL, ARF, or SCHOOL after switching scope.
  M.school='';M.userFilter='';M.metricContentFilter='';render();
 }
 if(n==='filter_user'){M.userFilter=e.target.value;render();}
 if(n==='filter_platform'){M.platform=e.target.value;render();}
 if(n==='filter_week'){M.week=mediaWeekStart(e.target.value);render();}
 if(n==='monthly_mode'){M.monthlyMode=e.target.value==='range'?'range':'month';render();}
 if(n==='monthly_month'){M.month=e.target.value;render();}
 if(n==='monthly_from'){M.rangeFrom=e.target.value;render();}
 if(n==='monthly_to'){M.rangeTo=e.target.value;render();}
 if(n==='month'||n==='filter_month'){M.month=e.target.value;M.monthlyMode='month';render();}
 if(n==='analytics_month'){
  M.month=e.target.value;M.monthlyMode='month';
  const bounds=mediaMonthBounds(M.month);
  M.rangeFrom=bounds.from;M.rangeTo=bounds.to;render();
 }
 if(n==='analytics_from'){
  if(M.monthlyMode!=='range')M.rangeTo=mediaMonthBounds(M.month).to;
  M.monthlyMode='range';M.rangeFrom=e.target.value;render();
 }
 if(n==='analytics_to'){
  if(M.monthlyMode!=='range')M.rangeFrom=mediaMonthBounds(M.month).from;
  M.monthlyMode='range';M.rangeTo=e.target.value;render();
 }
 if(e.target.closest('.mh-form')&&['scope','status','school_id','assigned_to','planned_platforms','publish_platform','platform','content_id','role'].includes(n))syncModalFields(e.target.closest('.mh-form'));
});
document.addEventListener('submit',e=>{
 if(!e.target.id?.startsWith('mh-'))return;e.preventDefault();
 const draft=e.target.id==='mh-content-form'?{
  body:document.querySelector('.mh-comment-draft')?.value||'',
  mentionUserId:document.querySelector('.mh-comment-tag')?.value||null
 }:null;
 busy(()=>handleSubmit(e.target,draft));
});
// Publish/approve/review changes from another user appear in the active
// session via one RLS-limited revision channel. Preserve drafts and open cards.
const mediaLiveSync=createLiveSync({
 store,module:'media',workspaceId:()=>null,
 blocked:()=>M.busy||!!M.modal||
  !!document.querySelector('#media-root form[data-live-dirty="true"]')||
  !!document.activeElement?.closest?.('#media-root form'),
 refresh:async()=>{
  if(!store.user||!M.member)return;
  const y=window.scrollY,scroll=document.querySelector('.mh-main')?.scrollTop||0;
  await refresh();
  window.scrollTo(0,y);
  const main=document.querySelector('.mh-main');if(main)main.scrollTop=scroll;
 }
});
root.addEventListener('input',e=>{
 const form=e.target.closest?.('form');
 if(form)form.dataset.liveDirty='true';
});
root.addEventListener('change',e=>{
 const form=e.target.closest?.('form');
 if(form)form.dataset.liveDirty='true';
});
(async()=>{try{await store.initialize();await refresh();}catch(err){M.error=err.message||'Gagal membuka ARF Media Hub';render();}mediaLiveSync.start();})();
// Keep the top-right inbox current without interrupting an open content form.
setInterval(async()=>{
 if(!store.user||!M.member)return;
 try{
  const messages=await store.rest('media_notifications','GET','?select=*&recipient_user_id=eq.'+escapeId(store.user.id)+'&order=created_at.desc&limit=120');
  if(JSON.stringify(messages)!==JSON.stringify(M.notifications)){
   M.notifications=messages;
   if(!M.modal)render();
  }
 }catch(error){console.warn('Notification sync unavailable:',error?.message);}
},45000);
