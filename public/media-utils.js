// Pure helpers for ARF Media Hub week boundaries and verified-only school KPI.
// Periods are Monday 00:00 to the following Monday 00:00 in Asia/Pontianak (WIB).
export const mediaStatuses=['draft','pending','verified','rejected','withdrawn'];
export const mediaRoleLabel=role=>({
 ARF_MANAGER:'ARF Manager',
 ARF_MEDIA_COORDINATOR:'Koordinator Media Sosial ARF',
 SCHOOL_MEDIA_COORDINATOR:'Koordinator Media Sosial Sekolah'
})[role]||'No Media Hub Role';
const wibParts=date=>{
 const format=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Pontianak',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const parts=Object.fromEntries(format.formatToParts(new Date(date)).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
 return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute;
};
export function mediaPeriodFor(input){
 if(!input)return '';
 const d=new Date(input);
 if(!Number.isFinite(d.getTime()))throw Error('Invalid timestamp');
 return wibParts(d);
}
const validISO=date=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&!Number.isNaN(Date.parse(date+'T00:00:00Z'));
export function mediaWeekStart(day=new Date()){
 let local;
 if(typeof day==='string'){
  local=day.slice(0,10);
  if(!validISO(local))throw Error('Invalid week date');
 }else local=mediaPeriodFor(day).slice(0,10);
 const d=new Date(local+'T00:00:00Z');
 const mondayDelta=(d.getUTCDay()+6)%7;
 d.setUTCDate(d.getUTCDate()-mondayDelta);
 return d.toISOString().slice(0,10);
}
export function mediaWeeklyScore(schoolId,weekStart,publications=[],targets=[]){
 const monday=mediaWeekStart(weekStart);
 const rates={Instagram:{quota:2,verified:0,pending:0},TikTok:{quota:2,verified:0,pending:0}};
 for(const platform of Object.keys(rates)){
  const applicable=(targets||[]).filter(t=>t.active!==false&&t.platform===platform&&
    (t.school_id==null||t.school_id===schoolId)&&t.effective_from<=monday&&
    (!t.effective_until||t.effective_until>=monday));
  // Global Foundation target takes precedence; legacy school targets remain historical fallback.
  const effective=applicable.sort((a,b)=>
    Number(a.school_id!=null)-Number(b.school_id!=null)||
    b.effective_from.localeCompare(a.effective_from))[0];
  if(effective)rates[platform].quota=Number(effective.quota);
 }
 for(const post of publications){
  if(post.school_id!==schoolId||!rates[post.platform]||!post.actual_at)continue;
  if(mediaWeekStart(new Date(post.actual_at))!==monday)continue;
  if(post.verification_status==='verified')rates[post.platform].verified++;
  if(post.verification_status==='pending')rates[post.platform].pending++;
 }
 const active=Object.values(rates).filter(p=>p.quota>0),eligible=active.length>0;
 const score=eligible?Math.round(active.reduce((a,p)=>a+Math.min(p.verified/p.quota,1),0)/active.length*100):null;
 return {school_id:schoolId,week:monday,eligible,score,
  ig:rates.Instagram.verified,tt:rates.TikTok.verified,
  quotaIG:rates.Instagram.quota,quotaTT:rates.TikTok.quota,
  neededIG:Math.max(0,rates.Instagram.quota-rates.Instagram.verified),
  neededTT:Math.max(0,rates.TikTok.quota-rates.TikTok.verified),
  pending:rates.Instagram.pending+rates.TikTok.pending};
}



/**
 * Build the atomic publication payload for exactly the selected platforms.
 * Existing pending/verified evidence is reused rather than submitted twice.
 * Both URLs are mandatory at the first transition to Published.
 */
export function mediaBuildPublicationProofs(platforms,fields={},accounts=[],existingPosts=[],scope='ARF',schoolId=null,requireAll=false){
 const supported=['Instagram','TikTok'];
 if(!Array.isArray(platforms)||!platforms.length||new Set(platforms).size!==platforms.length||
    platforms.some(p=>!supported.includes(p)))throw Error('Pilih Platform Konten Instagram atau TikTok.');
 const payload=[];
 for(const platform of platforms){
  const alreadyRecorded=existingPosts.some(post=>post.platform===platform&&
    ['pending','verified'].includes(post.verification_status)&&Boolean(post.public_url));
  if(alreadyRecorded)continue;
  const url=String(fields['publish_url_'+platform]||'').trim();
  if(!url){
   if(requireAll)throw Error('URL publikasi '+platform+' wajib diisi sebelum status Published.');
   continue;
  }
  let address;
  try{address=new URL(url);}catch{throw Error('URL publikasi '+platform+' tidak valid.');}
  const host=address.hostname.toLowerCase(),domain=platform==='Instagram'?'instagram.com':'tiktok.com';
  if(address.protocol!=='https:'||(host!==domain&&!host.endsWith('.'+domain)))
   throw Error('URL publikasi '+platform+' harus HTTPS pada '+domain+'.');
  const account=accounts.find(item=>item.id===fields['publish_account_'+platform]&&
   item.active!==false&&item.platform===platform&&item.scope===scope&&
   (scope==='ARF'||item.school_id===schoolId));
  if(!account)throw Error('Pilih akun '+platform+' yang aktif dan sesuai cakupan.');
  payload.push({platform,account_id:account.id,url});
 }
 return payload;
}

// Calendar months are grouped by the ACTUAL publication date in WIB, not
// by the Monday of the weekly period. A Dec 1 publication belongs to
// December, even when its weekly KPI belongs to Nov 30's week.
// Quotas retain the existing convention: sum of Monday-start weeks whose
// Monday falls in the selected month.
export function mediaMonthMondays(month){
 if(typeof month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Invalid month');
 const [year,m]=month.split('-').map(Number),days=new Date(Date.UTC(year,m,0)).getUTCDate(),weeks=[];
 for(let day=1;day<=days;day++){
  const iso=month+'-'+String(day).padStart(2,'0');
  if(new Date(iso+'T00:00:00Z').getUTCDay()===1)weeks.push(iso);
 }
 return weeks;
}
export function mediaMonthlyScore(schoolId,month,publications=[],targets=[]){
 const weeks=mediaMonthMondays(month);
 const result={school_id:schoolId,month,weeks:weeks.length,eligible:false,score:null,
  ig:0,tt:0,quotaIG:0,quotaTT:0,neededIG:0,neededTT:0,pending:0};
 // Quota: established weekly policy, calculated for every Monday in month.
 for(const week of weeks){
  const quota=mediaWeeklyScore(schoolId,week,[],targets);
  result.quotaIG+=quota.quotaIG;
  result.quotaTT+=quota.quotaTT;
 }
 // Numerator: publication's real local calendar month. Do not count Dec 1
 // in November simply because that week's Monday is November 30.
 for(const post of publications){
  if(post.school_id!==schoolId||!post.actual_at||
    !['Instagram','TikTok'].includes(post.platform)||
    mediaPeriodFor(post.actual_at).slice(0,7)!==month)continue;
  if(post.verification_status==='verified'){
   if(post.platform==='Instagram')result.ig++;
   else result.tt++;
  }else if(post.verification_status==='pending')result.pending++;
 }
 result.neededIG=Math.max(0,result.quotaIG-result.ig);
 result.neededTT=Math.max(0,result.quotaTT-result.tt);
 const platformScores=[
  ...(result.quotaIG>0?[Math.min(result.ig/result.quotaIG,1)]:[]),
  ...(result.quotaTT>0?[Math.min(result.tt/result.quotaTT,1)]:[])
 ];
 result.eligible=platformScores.length>0;
 result.score=result.eligible?Math.round(platformScores.reduce((n,x)=>n+x,0)/platformScores.length*100):null;
 return result;
}


/**
 * Chronological cumulative metrics from every observation retained for a
 * published post. For each WIB date keep only the last measurement per
 * publication, then sum across selected publications. An individual content
 * can include both its Instagram and TikTok posts without double counting
 * earlier snapshots.
 */
export function mediaMetricTimeline(publications=[],metrics=[],contentId=''){
 const selected=publications.filter(p=>!contentId||p.content_id===contentId);
 const ids=new Set(selected.map(p=>p.id));
 const entries=metrics.filter(m=>ids.has(m.publication_id)&&m.observed_at)
  .map(m=>({...m,day:mediaPeriodFor(m.observed_at).slice(0,10)}))
  .sort((a,b)=>new Date(a.observed_at)-new Date(b.observed_at)||
   new Date(a.updated_at||0)-new Date(b.updated_at||0));
 const days=[...new Set(entries.map(m=>m.day))].sort();
 const last=new Map(),result=[];
 let pos=0;
 for(const day of days){
  while(pos<entries.length&&entries[pos].day<=day){
   last.set(entries[pos].publication_id,entries[pos]);
   pos++;
  }
  const totals={day,views:0,likes:0,comments:0,shares:0};
  for(const m of last.values())for(const key of ['views','likes','comments','shares']){
   const n=Number(m[key]);
   if(Number.isFinite(n)&&n>=0)totals[key]+=n;
  }
  result.push(totals);
 }
 return result;
}


/**
 * Mean metric values per Published content over time for the selected scope.
 * A dual-platform content is one content in the denominator; its observed
 * Instagram + TikTok values are added before averaging across contents.
 * Only contents with at least one observation by the date are counted.
 * Per-platform history uses the last observed snapshot to avoid adding
 * successive cumulative measurements as if they were new engagements.
 */
export function mediaAverageMetricTimeline(publications=[],metrics=[]){
 const contentByPost=new Map(publications.filter(p=>p.id&&p.content_id).map(p=>[p.id,p.content_id]));
 const observations=metrics.filter(m=>contentByPost.has(m.publication_id)&&m.observed_at)
  .map(m=>({...m,day:mediaPeriodFor(m.observed_at).slice(0,10)}))
  .sort((a,b)=>new Date(a.observed_at)-new Date(b.observed_at)||
   new Date(a.updated_at||0)-new Date(b.updated_at||0));
 const days=[...new Set(observations.map(m=>m.day))].sort();
 const current=new Map(),rows=[];
 let index=0;
 for(const day of days){
  while(index<observations.length&&observations[index].day<=day){
   const row=observations[index++];
   current.set(row.publication_id,row);
  }
  const byContent=new Map();
  for(const [publicationId,observation] of current){
   const contentId=contentByPost.get(publicationId);
   if(!byContent.has(contentId))byContent.set(contentId,{views:0,likes:0,comments:0,shares:0});
   const total=byContent.get(contentId);
   for(const key of ['views','likes','comments','shares']){
    const value=Number(observation[key]);
    if(Number.isFinite(value)&&value>=0)total[key]+=value;
   }
  }
  const count=byContent.size;
  const result={day,contents:count,views:0,likes:0,comments:0,shares:0};
  for(const total of byContent.values()){
   for(const key of ['views','likes','comments','shares'])result[key]+=total[key];
  }
  for(const key of ['views','likes','comments','shares'])result[key]=count?
   Math.round(result[key]/count*100)/100:0;
  rows.push(result);
 }
 return rows;
}


/**
 * Calculate Verified post output for an inclusive local WIB calendar-date range.
 * Targets are pro-rated by each overlapping day's 1/7 share of that week's
 * effective quota, rounded UP to a whole published post per platform.
 * A seven-day window crossing two Monday-start weeks therefore still has
 * the expected weekly target when both weeks share the same quota.
 */
export function mediaDateRangeScore(schoolId,startDate,endDate,publications=[],targets=[]){
 const validDay=iso=>{
  if(typeof iso!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(iso))return false;
  const date=new Date(iso+'T00:00:00Z');
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===iso;
 };
 if(!validDay(startDate)||!validDay(endDate)||startDate>endDate)
  throw Error('Pilih rentang tanggal yang valid (dari tanggal tidak boleh melewati sampai tanggal).');
 const start=new Date(startDate+'T00:00:00Z'),end=new Date(endDate+'T00:00:00Z');
 const days=Math.round((end.getTime()-start.getTime())/86400000)+1;
 if(days>366)throw Error('Rentang tanggal maksimal 366 hari.');
 let rawIG=0,rawTT=0;
 const weekQuotas=new Map();
 for(let i=0;i<days;i++){
  const day=new Date(start.getTime()+i*86400000).toISOString().slice(0,10);
  const week=mediaWeekStart(day);
  if(!weekQuotas.has(week))weekQuotas.set(week,mediaWeeklyScore(schoolId,week,[],targets));
  const quota=weekQuotas.get(week);
  rawIG+=quota.quotaIG/7;
  rawTT+=quota.quotaTT/7;
 }
 const result={school_id:schoolId,from:startDate,to:endDate,days,weeks:weekQuotas.size,
  eligible:false,score:null,ig:0,tt:0,
  quotaIG:Math.ceil(rawIG-1e-9),quotaTT:Math.ceil(rawTT-1e-9),
  neededIG:0,neededTT:0,pending:0};
 for(const post of publications){
  if(post.school_id!==schoolId||!post.actual_at||
    !['Instagram','TikTok'].includes(post.platform))continue;
  const localDay=mediaPeriodFor(post.actual_at).slice(0,10);
  if(localDay<startDate||localDay>endDate)continue;
  if(post.verification_status==='verified'){
   if(post.platform==='Instagram')result.ig++;
   else result.tt++;
  }else if(post.verification_status==='pending')result.pending++;
 }
 result.neededIG=Math.max(0,result.quotaIG-result.ig);
 result.neededTT=Math.max(0,result.quotaTT-result.tt);
 const platformScores=[
  ...(result.quotaIG>0?[Math.min(result.ig/result.quotaIG,1)]:[]),
  ...(result.quotaTT>0?[Math.min(result.tt/result.quotaTT,1)]:[])
 ];
 result.eligible=platformScores.length>0;
 result.score=result.eligible
  ?Math.round(platformScores.reduce((total,score)=>total+score,0)/platformScores.length*100):null;
 return result;
}

/**
 * Stable, numeric-aware sorting for Media Hub tables.
 * Resolve sort values from the view-specific field map so display labels,
 * dates, statuses, and missing values are compared consistently.
 */
export function mediaSortRows(rows=[],key='',direction='asc',getters={}){
 if(!['asc','desc'].includes(direction))throw Error('Invalid sort direction.');
 if(typeof getters[key]!=='function')throw Error('Invalid sort column.');
 const collator=new Intl.Collator('id-ID',{numeric:true,sensitivity:'base'});
 return rows.map((item,index)=>({item,index})).sort((left,right)=>{
  const a=getters[key](left.item),b=getters[key](right.item);
  const absent=v=>v===undefined||v===null||v==='';
  if(absent(a)||absent(b)){
   if(absent(a)&&absent(b))return left.index-right.index;
   return absent(a)?1:-1;
  }
  const cmp=typeof a==='number'&&typeof b==='number'
   ?a-b:collator.compare(String(a),String(b));
  return cmp?(direction==='asc'?cmp:-cmp):left.index-right.index;
 }).map(x=>x.item);
}

// Users eligible for the Content Workspace/Calendar/Table, Published Content
// and Analytics filter. Membership is the source of each user's ARF versus
// school affiliation; the content they happened to edit does not change it.
// Legacy authors/PIC without a Media Hub membership are included only if they
// actually participated in content of the selected scope.
export function mediaUsersForScope(people=[],members=[],contents=[],scope='ALL',schoolId=''){
 if(!['ALL','ARF','SCHOOL'].includes(scope))throw Error('Invalid Media Hub scope');
 const byId=new Map(members.map(m=>[m.user_id,m]));
 const relevantMember=m=>{
  if(!m||m.active===false)return false;
  const central=m.role==='ARF_MANAGER'||m.role==='ARF_MEDIA_COORDINATOR';
  const school=m.role==='SCHOOL_MEDIA_COORDINATOR'&&Boolean(m.school_id);
  if(scope==='ARF')return central;
  if(scope==='SCHOOL')return school&&(!schoolId||m.school_id===schoolId);
  // ALL means both ARF and all institutions; selecting a specific school
  // narrows the user choices to that institution without changing the scope.
  return !schoolId?(central||school):(school&&m.school_id===schoolId);
 };
 const ids=new Set(members.filter(relevantMember).map(m=>m.user_id));
 for(const c of contents){
  if(c.archived_at)continue;
  if(scope==='ARF'&&c.scope!=='ARF')continue;
  if(scope==='SCHOOL'&&c.scope!=='SCHOOL')continue;
  if(schoolId&&c.school_id!==schoolId)continue;
  for(const id of [c.created_by,c.assigned_to]){
   // Keep old content filterable after a legacy member row is removed, but
   // never show an ARF-only member in the school list (or the reverse).
   if(id&&!byId.has(id))ids.add(id);
  }
 }
 return people.filter(p=>ids.has(p.id));
}


/**
 * Dashboard PIC choices are drawn ONLY from active Content Workspace records:
 * the designated assigned_to, never created_by alone. Supports ARF, schools,
 * and the combined scope without surfacing users from other institutions.
 */
export function mediaPicsForScope(people=[],contents=[],scope='ALL',schoolId=''){
 if(!['ALL','ARF','SCHOOL'].includes(scope))throw Error('Invalid Media Hub scope');
 const ids=new Set(contents.filter(c=>
  !c.archived_at&&
  (scope==='ALL'||c.scope===scope)&&
  (!schoolId||c.school_id===schoolId)&&
  c.assigned_to
 ).map(c=>c.assigned_to));
 return people.filter(p=>ids.has(p.id));
}

/**
 * ARF score rows are per actual PIC, not every member or content author.
 * A post contributes only to the PIC specified in Content Workspace.
 */
export function mediaArfContributorScores(people=[],members=[],contents=[],publications=[],targets=[],period='',mode='week',selectedUserId=''){
 if(!['week','month','range'].includes(mode))throw Error('Invalid ARF score period');
 const currentContents=contents.filter(c=>c.scope==='ARF'&&!c.archived_at);
 const contributors=mediaPicsForScope(people,currentContents,'ARF')
  .filter(p=>!selectedUserId||p.id===selectedUserId);
 return contributors.map(person=>{
  const contentIds=new Set(currentContents.filter(c=>c.assigned_to===person.id).map(c=>c.id));
  const userPosts=publications.filter(p=>p.school_id==null&&contentIds.has(p.content_id));
  const result=mode==='week'
   ?mediaWeeklyScore(null,period,userPosts,targets)
   :mode==='month'
    ?mediaMonthlyScore(null,period,userPosts,targets)
    :mediaDateRangeScore(null,period.from,period.to,userPosts,targets);
  return {...result,user_id:person.id,coordinator:person.full_name||'PIC ARF',
   school:{id:null,name:'ARF',regional:'Yayasan'}};
 }).sort((a,b)=>a.coordinator.localeCompare(b.coordinator,'id'));
}

export function mediaContentStatusCounts(contents=[],statuses=['Planned','In Production','In Review','Revision','Approved','Scheduled','Published']){
 const rows=statuses.map(status=>({status,count:contents.filter(c=>!c.archived_at&&c.status===status).length}));
 return {total:rows.reduce((total,row)=>total+row.count,0),rows};
}

/** Full WIB calendar month boundaries used by Analytics and Dashboard. */
export function mediaMonthBounds(month){
 mediaMonthMondays(month); // validates YYYY-MM.
 const [y,m]=month.split('-').map(Number);
 return {from:month+'-01',to:month+'-'+String(new Date(Date.UTC(y,m,0)).getUTCDate()).padStart(2,'0')};
}
/** Rank monthly achievements by RAW actual/target ratio so above-target
 * contributors appear ahead of those merely approaching 100%. */
export function mediaRankMonthly(rows=[]){
 const completion=row=>{
  const target=Number(row.quotaIG||0)+Number(row.quotaTT||0);
  return target>0?(Number(row.ig||0)+Number(row.tt||0))/target*100:null;
 };
 return [...rows].map(row=>({...row,rawCompletion:completion(row)}))
  .sort((a,b)=>{
   const av=a.rawCompletion??-1,bv=b.rawCompletion??-1;
   return bv-av||
    (b.ig+b.tt)-(a.ig+a.tt)||
    (a.school?.name||'').localeCompare(b.school?.name||'','id')||
    (a.coordinator||'').localeCompare(b.coordinator||'','id');
  }).map((row,i)=>({...row,rank:i+1}));
}
/** Coordinator queue always follows MANAGER assignments (one school -> one
 * central coordinator). The pending list is filtered by reporting period.
 * Higher-role actions are attribution to real actor IDs, never assigned to
 * coordinators who did not actually review or verify. */
export function mediaReviewerQueue({
 members=[],people=[],assignments=[],contents=[],publications=[],reviews=[],
 from='',to='',scope='ALL',schoolId=''
}={}){
 if(!['ALL','ARF','SCHOOL'].includes(scope))throw Error('Invalid media scope');
 const names=new Map(people.map(p=>[p.id,p.full_name||p.username||'Pengguna']));
 const roleById=new Map(members.map(m=>[m.user_id,m.role]));
 const schoolOwner=new Map(assignments.map(a=>[a.school_id,a.coordinator_id]));
 const live=contents.filter(c=>!c.archived_at).filter(c=>
  (scope==='ALL'||c.scope===scope)&&(!schoolId||c.school_id===schoolId));
 const contentById=new Map(live.map(c=>[c.id,c]));
 const assignedSchools=(userId)=>new Set(assignments.filter(a=>a.coordinator_id===userId)
  .map(a=>a.school_id).filter(id=>!schoolId||id===schoolId));
 const day=timestamp=>{
  if(!timestamp)return '';
  try{return mediaPeriodFor(timestamp).slice(0,10);}catch{return '';}
 };
 const inRange=timestamp=>{const d=day(timestamp);return !!d&&d>=from&&d<=to;};
 const pendingReviews=live.filter(c=>c.status==='In Review'&&inRange(c.planned_at||c.created_at));
 const pendingPublications=publications.filter(p=>p.verification_status==='pending'&&
  contentById.has(p.content_id)&&inRange(p.actual_at||p.submitted_at||p.created_at));
 const coordinators=members.filter(m=>m.active!==false&&m.role==='ARF_MEDIA_COORDINATOR')
  .map(m=>{
   const schools=assignedSchools(m.user_id);
   const review=pendingReviews.filter(c=>schools.has(c.school_id)).length;
   const verification=pendingPublications.filter(p=>schools.has(contentById.get(p.content_id)?.school_id)).length;
   return {userId:m.user_id,name:names.get(m.user_id)||m.user_id,schools:schools.size,
    pendingReview:review,pendingVerification:verification,total:review+verification};
  }).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'id'));
 const unassignedReview=pendingReviews.filter(c=>c.scope==='ARF'||
  (c.scope==='SCHOOL'&&!schoolOwner.has(c.school_id))).length;
 const unassignedVerification=pendingPublications.filter(p=>{
  const c=contentById.get(p.content_id);
  return c?.scope==='ARF'||(c?.scope==='SCHOOL'&&!schoolOwner.has(c.school_id));
 }).length;
 const higher=new Map();
 const add=(id,kind)=>{
  if(!id)return;
  const role=roleById.get(id)||'PERAN_LAIN';
  if(['ARF_MEDIA_COORDINATOR','SCHOOL_MEDIA_COORDINATOR'].includes(role))return;
  const entry=higher.get(id)||{userId:id,name:names.get(id)||id,role,
    reviewed:0,verified:0};
  if(kind==='review')entry.reviewed++;
  else entry.verified++;
  higher.set(id,entry);
 };
 for(const r of reviews)
  if(contentById.has(r.content_id)&&inRange(r.created_at))add(r.reviewer_id,'review');
 for(const p of publications)
  if(contentById.has(p.content_id)&&['verified','rejected'].includes(p.verification_status)&&
    inRange(p.verified_at))add(p.verified_by,'verification');
 return {coordinators,unassignedReview,unassignedVerification,
  higher:[...higher.values()].sort((a,b)=>(b.reviewed+b.verified)-(a.reviewed+a.verified)||
   a.name.localeCompare(b.name,'id'))};
}

/** Shared client-side review eligibility mirrors the server's strict gate.
 * Archived cards cannot be reviewed even if their last status was In Review. */
export function mediaReviewBlockingReason(content){
 if(!content)return 'Konten tidak lagi tersedia. Daftar review telah diperbarui.';
 if(content.archived_at)return 'Konten sudah diarsipkan. Pulihkan melalui menu Archive sebelum melakukan review.';
 if(content.status!=='In Review'||content.review_status!=='pending')
  return 'Status konten telah berubah menjadi '+String(content.status||'tidak tersedia')+
   '. Daftar review telah diperbarui.';
 return '';
}
export function mediaIsPendingReview(content){
 return mediaReviewBlockingReason(content)==='';
}
