import {store,isConnected} from './store.js';
import {createLiveSync} from './live-sync.js';
import {safe} from './core.js';
import {ledger,denominations,localDay,lastSaturday,physicalAmount,missingSaturdays,partitionMembers,financeSummary,financeColumnWeights,cashExpenseTrend,cashOpnamePrintReconciliation,monitoringPrintLedger,MONITORING_PRINT_COLUMNS} from './petty-cash-utils.js';
import {moduleChoices} from './module-navigation.js';
const root=document.getElementById('pc-root');
// Shared, exact Abdul Rasyid Foundation artwork for both printed reports.
const ARF_PRINT_LOGO_SRC='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAAA0BAMAAAD/Fi5LAAAAJFBMVEX///////7+//7z+vfR5duW1rVNvoQ8n2wAnksAm0wAm0oAmkk2RjWSAAAGJUlEQVR42u2XQW8bxxXHfzPLoA4ac4dLN3BqOFruygGC1jHJpU9tUUWUe+mlVpzci+Zr9APk0E9Q5NiTrcA1WiCAJUJFe2gjLrluCh9a73LFoq0Ti9wl7TSxpd3pgZRESxRgGzkUaN9plrvzmzfz3vvPI/zf/pdt5cWmyZNeFJarXy/Qq9tfL7DSL4PRbGKsrKxgNDGW5Yr94kBDaQdkrVwVb+MuiTqiQl29OFC4CBv0CC6tdxqAAIIXB9bfwrHBej0AOhagn+0MC+Ca6fQhjw9+t2LG7ibJaPXW/Jglh+OZaVAAq7b/oKONfcdtlVIBffPnt+Z6V/YOx7qXt2aBSSSvTHIu66q1KdBN0RJKdg9kvaNHdSMBT+2vONRec5+RBUPr3v7xGjCM4kY+3Lh7977lkk3cd69+Ba/tlF8mPDeuqHZSfvNU+ODNc8XudN4/oydOkmS/vXv3X73KOVd8+xu9AyDI75zlzq+6p8pfnlUT5y/XvhI8efjZx68Er3189jcpvdKjP4odEd4/2Ntn3zsl/vBL33+c3H/y6hO5MLy/v+WDs71d/mlcX9oEKI/M1Bqd8QnwDVbIW+uQxbOnL4AdoI2baNNcSIKjQFirqb4CKFSLLdVZKakUCj9zzHRgKMjXwFidfjv4PeSTYRiLRnG7MXFFHqwGZD2kCyBEZ0jScm0w3l/YWouradmbxHXk1bTheU/FPVsLFeMrh4mtp6/zVE3QtYsDiU6wwVtq37j9YbzV8qoZkMW2fyNyL91rzRL3PtxG15cOgPlwWqQ9NU2afGwqmffL4Jgd2N0mXPv7IoCT+XSP5WUWwbZzYumJBZLRqJimDoalYyAh65lWFQy3FUN6dEbeURgnA6XVFVqPzbxmi5KwAR9aPccGeT6cW4rdmNypzgFmKVC/VNNC5qno2+hRHYgg70kXmtnmXGDeA6nmeTgAKimWLoqSkm6ejhpL0xQwy7ZhR/NFJksV6XGgYhiDodL+QKR6hKjkQ7V4eUJs3bFsuRCeIFupmlTdU4lNaZwHICrIZk/Lup3Wq1G/+AZpAOxGS+6X+eYJwGiewBqlrA3UbWFefmd0eVkwVm1f5d4kZzvSaUTPpdjSCW8Clhp0k76z0PFHqZ2vddXY+wlAJy6fP2nH9O4cARpgrF68DUiVhOsts8K9db+8yO7GnYWHDYC9QD4lzk+ZPhTYibnvIq6tbwLS0+0gUJVBO/jUE3a8JZRyqgEg0PGzbllc8bxGmgDIvBew110IA3Lh2NDuaKEABs9zjbaThNytArVSDmxs+JBHjxTkN0ZT3X+OzkG31zcinBpQURGgOwHkyWkX2Osxq3JzzdFHPMz8dkeNF6sU3GIEZBsAPWkBJM/gWpXT6ZG06dzRro0wu4di0lH1JcCaXN3qsKKOmYLiUeBepMYNe1m/fthx6N9tu1CodAKA0nSl2pwuwkpFN9gHyvLkyyjWi3ZJmTNrhMKtFq59d/3wigTEnORRaR4dnKGYruj3GHuRI68s73/WKDvOj96vrk3yk0q9WQevVBdu/UhLU0OFx8Qh612NzxSvUxkcJMHujUopbbcngfzmdSzVwSpexxKfMr3RpsEVYXpcbVpNs3zpF8iDxvKTTxZtPW0/8sgH14TodIBrAvowOKu2/lNwHLjbuToqV4M8onCVrQtm+1u7hfVm4ftf2A82jR/8410eFNYv21sFe3Gn89LsxAv10U44rz8Mt7XjTY5VF6pG1VKWZwlb0rClq6WiZCzJulE1QIPYz/RC0y6Gm/OAfsTYnbRiO9vhR24KWv4w5UFfLZfu9R5sIodrDhc0CNBGE0A23lnO/Y2n1WZSEeSRYzqNAKjkEgTpq+TO56gRxb4NIFLQffU5lUsxZzwr364IqxkObsczQLmAcO0YYMNaTVZoB/zt5kslEvVY7ejtl3lY3rH79r8BrYQWAy9cWZQO2L6+oIyL3WgrmNHD96w6nN/Wt2PIbpgr6pp0b0Eur4ZfVJWvfv1j3PzPb0dv/QXIjVWfvUA6+XVAXIPso78O/Ximg2U4/GCmNtZDQOcxWdfcNMy8Z2fxo2hHtzvFwWOirKM2F195pP1pFIEke4Z/B/899h8xrYugntWi+QAAAABJRU5ErkJggg==';
const navPaths=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M3 6h18v14H3zM3 6l14-3 2 3M21 11h-6v5h6','M3 6h18v12H3zM6 9h1m10 6h1M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6','M5 4h14v17H5zM9 4V2h6v2M8 13l3 3 5-6','M3 3h18v18H3zM3 9h18M3 15h18M10 9v12','M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M12 6a6 6 0 1 0 0 12 6 6 0 1 0 0-12','M9 4a4 4 0 1 0 0 8 4 4 0 1 0 0-8M2 21v-2a7 7 0 0 1 14 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5'];
const navIcon=t=>'<svg class="pc-nav-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(navPaths[[...MENU,'Administration','User & Access Management'].indexOf(t)]||'')+'"/></svg>';
const DEMO=new URLSearchParams(location.search).get('demo')==='1';
const DEMO_KEY='arf-petty-cash-sandbox-v1';
const M={view:'Dashboard',ws:'',workspaces:[],members:[],people:[],grants:[],account:null,entries:[],counts:[],admin:false,access:false,busy:false,error:'',notice:'',from:'',to:'',mediaMembership:null,accessibleModules:[],jobTitles:[],monitoringRoles:null,monitorSignoffs:[],monitorDigest:'',monitorFrom:'',monitorTo:'',monitorApprovalExpanded:false};
const q=x=>encodeURIComponent(x);
const stages=['prepared','reviewed'], labels=['Disusun Oleh','Diperiksa Oleh'], keys=['officer_id','manager_id'];
const configured=()=>keys.every(k=>!!M.approvalRoles?.[k]);
const demoRoles={officer_id:'demo-officer',manager_id:'demo-admin',external_approver_name:'Direktur Yayasan (Simulasi)',external_approver_title:'Direktur Yayasan'},demoNames={'demo-officer':'Admin ARF (Simulasi)','demo-admin':'ARF Manager (Simulasi)','demo-director':'Foundation Director (Simulasi)'};
M.approvalRoles=null;M.approvals=[];M.monitoringRoles=null;M.monitorSignoffs=[];M.monitorDigest='';M.demoActor='demo-admin';M.demoUsers=[];
const actor=()=>DEMO?M.demoActor:store.user?.id;
const approvals=id=>M.approvals.filter(a=>a.count_id===id&&stages.includes(a.stage)).sort((a,b)=>stages.indexOf(a.stage)-stages.indexOf(b.stage));
const nextActor=id=>M.approvalRoles?.[keys[approvals(id).length]];
const person=id=>DEMO?(M.people.find(p=>p.id===id)?.full_name||demoNames[id]||id):
 M.people.find(p=>p.id===id)?.full_name||M.members.find(m=>m.user_id===id)?.display_name||id;
const userJobTitle=id=>{
 const saved=M.jobTitles.find(row=>row.user_id===id);
 return saved?String(saved.job_title||'').trim():
   M.people.find(p=>p.id===id)?.job_title?.trim()||'';
};
const userOptionLabel=id=>person(id)+(userJobTitle(id)?' — '+userJobTitle(id):'');
const validLink=x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password&&!!u.hostname;}catch{return false;}};
const proof=x=>validLink(x.evidence_url)?'<a href="'+e(x.evidence_url)+'" target="_blank" rel="noopener noreferrer">'+e(x.evidence_name||'Bukti')+'</a>':'—';
const totals=(credit,saldo,extra='')=>'<div class="pc-totals"><div><small>Total Kredit</small><strong>'+rp(credit)+'</strong></div><div><small>Total Saldo</small><strong>'+rp(saldo)+'</strong></div>'+extra+'</div>';
const rp=n=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);
const e=x=>safe(String(x??''));
const field=(name,label,type='text',value='',extra='')=>'<label>'+e(label)+'<input name="'+name+'" type="'+type+'" value="'+e(value)+'" '+extra+'></label>';
const num=(name,label,value=0)=>field(name,label,'text',value,'inputmode="numeric" pattern="[0-9]+" required');
const amount=f=>{if(!/^\d+$/.test(String(f)))throw Error('Masukkan jumlah rupiah dalam angka tanpa pemisah.');const n=Number(f);if(!Number.isSafeInteger(n)||n<0)throw Error('Jumlah tidak valid');return n;};
const inlineForm=(id,fields,button)=>'<form id="'+id+'"><div class="grid">'+fields+'</div><button type="submit">'+button+'</button></form>';
const MENU=['Dashboard','Monitoring Dana Kas/Petty Cash','Pengembalian Dana','Cash Opname','Rekapitulasi'];
const menuKeys=['dashboard','monitoring','refund','opname','recap'];
const titles={expense:'Tambah Penggunaan Dana',refund:'Tambah Pengembalian Dana',count:'Buat Laporan Cash Opname',opening:'Tetapkan Saldo Awal','approval-roles':'Atur Petugas Approval',user:'Pengelolaan Pengguna',filter:'Filter Rekapitulasi','monitor-filter':'Periode Monitoring','monitoring-roles':'Approval Cetak Monitoring Dana Kas'};
let forms={},activeModal='',previousFocus=null;
const form=(id,fields,button)=>{forms[id]={title:titles[id]||button,html:inlineForm(id,fields,button)};return '<button type="button" data-modal="'+e(id)+'">+ '+e(titles[id]||button)+'</button>';};
function showForm(id){const f=forms[id];if(!f)return;const dialog=document.getElementById('pc-dialog');if(!dialog)return;previousFocus=document.activeElement;activeModal=id;dialog.innerHTML='<div class="pc-modal-head"><h2 id="pc-dialog-title">'+e(f.title)+'</h2><button type="button" data-close-modal aria-label="Tutup">×</button></div><div class="pc-modal-body">'+f.html+'</div>';if(!dialog.open)dialog.showModal();}
function closeForm(){const d=document.getElementById('pc-dialog');if(d?.open)d.close();activeModal='';previousFocus?.focus?.();if(pettyLiveSync.getStatus().pending)pettyLiveSync.queueRefresh();}
const panel=(title,content)=>'<section class="panel"><h2>'+title+'</h2>'+content+'</section>';
const table=(headers,rows)=>{
 const finance=financeViews.includes(M.view),weights=financeColumnWeights(headers),total=weights.reduce((s,n)=>s+n,0);
 return '<div class="scroll'+(finance?' pc-fluid-table'+(headers.length>8?' pc-wide-table':''):'')+'"><table'+(finance?' class="pc-transaction-table"':'')+'>'+(finance?'<colgroup>'+weights.map(w=>'<col style="width:'+((w/total)*100).toFixed(3)+'%">').join('')+'</colgroup>':'')+'<thead><tr>'+headers.map(h=>'<th scope="col">'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(row=>'<tr>'+row.map((x,i)=>'<td'+(finance?' data-label="'+e(headers[i])+'" class="'+(['Kredit','Debit','Dikembalikan','Sisa','Saldo'].includes(headers[i])?'pc-money':headers[i]==='Aksi'?'pc-row-action':'')+'"':'')+'><span class="pc-cell-content">'+x+'</span></td>').join('')+'</tr>').join(''):'<tr class="pc-empty-row"><td colspan="'+headers.length+'" class="empty">Belum ada data</td></tr>')+'</tbody></table></div>';
};
const opt=(val,label,selected)=>'<option value="'+e(val)+'" '+(val===selected?'selected':'')+'>'+e(label)+'</option>';
const noteField=(name,label,value='')=>'<label class="pc-field-full">'+e(label)+'<textarea name="'+name+'" rows="4">'+e(value)+'</textarea></label>';
const get=(table,query='')=>store.rest(table,'GET','?select=*'+query);
async function all(table,query){let result=[];for(let offset=0;;offset+=500){const rows=await get(table,query+'&limit=500&offset='+offset);result.push(...rows);if(rows.length<500)return result;}}
function demoSeed(){const day=lastSaturday(localDay());return {account:{opening_date:day,opening_balance:50000000},entries:[{id:'demo-expense',kind:'expense',tx_date:day,created_at:day+'T08:00:00Z',description:'Contoh pengeluaran ATK',amount:2500000,reference:'DEMO-01',notes:'Transaksi simulasi'}],counts:[],grants:[]};}
function loadDemo(){let d;try{d=JSON.parse(localStorage.getItem(DEMO_KEY));}catch{}d=d||demoSeed();M.ws='demo';M.workspaces=[{id:'demo',name:'ARF Management — SIMULASI'}];M.admin=true;M.access=true;M.members=[{user_id:'demo-admin',role:'super_admin'},{user_id:'demo-officer',role:'officer'}];M.people=[{id:'demo-admin',full_name:'Super Admin (simulasi)'},{id:'demo-officer',full_name:'Petugas Kas (simulasi)'}];Object.assign(M,d);M.demoUsers=d.demoUsers||[{id:'demo-admin',full_name:'ARF Manager (Simulasi)',username:'arf_manager',role:'super_admin'},{id:'demo-officer',full_name:'Admin ARF (Simulasi)',username:'arf_officer',role:'officer'},{id:'demo-director',full_name:'Foundation Director (Simulasi)',username:'foundation_director',role:'officer'}];M.people=M.demoUsers;M.members=M.demoUsers.map(p=>({user_id:p.id,role:p.role}));M.approvalRoles=d.approvalRoles||demoRoles;M.approvals=d.approvals||[];M.jobTitles=d.jobTitles||[];M.monitoringRoles=d.monitoringRoles||{prepared_id:'demo-officer',reviewed_id:'demo-admin',external_approver_name:'Direktur Yayasan (Simulasi)',external_approver_title:'Direktur Yayasan'};M.monitorSignoffs=d.monitorSignoffs||[];M.monitorFrom=d.monitorFrom||M.account?.opening_date||lastSaturday(localDay());M.monitorTo=d.monitorTo||localDay();if(!d.grants?.some(g=>g.user_id==='demo-officer'))M.grants.push({user_id:'demo-officer',enabled:true,menus:[...menuKeys]});}
function persistDemo(){localStorage.setItem(DEMO_KEY,JSON.stringify({account:M.account,entries:M.entries,counts:M.counts,grants:M.grants,approvals:M.approvals,demoUsers:M.demoUsers,jobTitles:M.jobTitles,approvalRoles:M.approvalRoles,monitoringRoles:M.monitoringRoles,monitorSignoffs:M.monitorSignoffs,monitorFrom:M.monitorFrom,monitorTo:M.monitorTo}));}
function demoSave(table,p){const now=localDay(),l=ledger(M.account.opening_balance,M.entries);
 if(table==='pc_entries'){
  if(!p.description?.trim()||!Number.isSafeInteger(p.amount)||p.amount<=0||p.tx_date<M.account.opening_date||p.tx_date>now||M.counts.some(c=>c.report_date>=p.tx_date)||M.entries.some(x=>x.tx_date>p.tx_date))throw Error('Tanggal atau nominal transaksi tidak valid / periode ditutup.');
  if(p.kind==='expense'&&p.amount>l.balance)throw Error('Saldo tidak mencukupi.');
  if(p.kind==='refund'){if(!p.evidence_name?.trim()||!validLink(p.evidence_url))throw Error('Nama dan link bukti HTTPS wajib diisi.');const ex=l.active.find(x=>x.id===p.expense_id);if(!ex||p.amount>ex.remaining||!p.reference?.trim())throw Error('Pengembalian melebihi sisa atau bukti belum diisi.');}
  M.entries.push({...p,id:crypto.randomUUID(),created_at:new Date().toISOString()});
 }else if(table==='pc_counts'){
  const expected=missingSaturdays(M.account.opening_date,now,M.counts.map(c=>c.report_date))[0];if(!expected||p.report_date!==expected)throw Error('Lengkapi laporan Sabtu secara berurutan.');
  const history=ledger(M.account.opening_balance,M.entries.filter(x=>x.tx_date<=p.report_date));const physical=physicalAmount(p.denominations)+p.damaged_cash;const difference=physical-history.balance;
  if((difference!==0||p.stamps>0||p.cash_advance>0)&&p.notes.trim().length<5)throw Error('Jelaskan selisih atau pos rekonsiliasi.');
  if(actor()!==M.approvalRoles.officer_id)throw Error('Hanya Officer yang menyusun laporan.');M.counts.unshift({...p,id:crypto.randomUUID(),book_balance:history.balance,physical_total:physical,difference,pending_reimbursement:history.outstanding});
 }else throw Error('Saldo awal contoh sudah ditetapkan.');
 persistDemo();M.notice='Data simulasi disimpan pada browser ini.';
}
async function load(){if(DEMO){loadDemo();M.accessibleModules=['planner','petty_cash'];return;}
 M.mediaMembership=null;
 try{
  const media=await store.rest('media_members','GET','?select=role&user_id=eq.'+q(store.user.id)+'&active=eq.true&limit=1');
  M.mediaMembership=media[0]||null;
 }catch(error){console.warn('Media access check:',error?.message);}
 M.accessibleModules=['planner','petty_cash',...(M.mediaMembership?['media']:[])];
 M.access=false;M.admin=false;M.account=null;M.entries=[];M.counts=[];M.grants=[];M.members=[];M.people=[];M.jobTitles=[];M.approvalRoles=null;M.approvals=[];M.monitoringRoles=null;M.monitorSignoffs=[];M.monitorDigest='';
 if(!M.ws)return;
 const filter='&workspace_id=eq.'+q(M.ws);
 const own=await get('workspace_members',filter+'&user_id=eq.'+q(store.user.id));
 const profile=await store.getProfile();if(excludedProfile(profile))return;
 M.admin=['super_admin','admin'].includes(own[0]?.role);
 M.grants=await get('pc_access',filter);
 M.access=!!own.length&&(M.admin||M.grants.some(g=>g.user_id===store.user.id&&g.enabled));
 if(!M.access)return;
 if(M.admin){M.members=await get('workspace_members',filter);const ids=M.members.map(m=>m.user_id);if(ids.length)M.people=await store.rest('profiles','GET','?select=id,full_name,username,job_title&id=in.('+ids.map(q).join(',')+')');const excluded=new Set(M.people.filter(excludedProfile).map(p=>p.id));M.members=M.members.filter(m=>!excluded.has(m.user_id));M.people=M.people.filter(p=>!excluded.has(p.id));}
 M.jobTitles=await get('pc_user_titles',filter);
 M.account=(await get('pc_accounts',filter))[0]||null;
 M.approvalRoles=(await get('pc_approval_roles',filter))[0]||null;
 M.monitoringRoles=(await get('pc_monitoring_approval_roles',filter))[0]||null;
 if(M.account){
  [M.entries,M.counts,M.approvals]=await Promise.all([
   all('pc_entries',filter+'&order=tx_date.asc,created_at.asc,id.asc'),
   all('pc_counts',filter+'&order=report_date.desc,id.asc'),
   all('pc_approvals',filter+'&order=created_at.asc,id.asc')
  ]);
  M.monitorFrom=M.monitorFrom||M.account.opening_date;
  M.monitorTo=M.monitorTo||localDay();
  await refreshMonitorSignoffs();
 }
}
const monitorPeriod=()=>({
 from:M.monitorFrom||M.account?.opening_date||localDay(),
 to:M.monitorTo||localDay()
});
async function refreshMonitorSignoffs(){
 if(!M.account){M.monitorDigest='';M.monitorSignoffs=[];return;}
 const {from,to}=monitorPeriod();
 if(from>to)throw Error('Rentang tanggal Monitoring Dana Kas tidak valid.');
 if((new Date(to+'T00:00:00Z')-new Date(from+'T00:00:00Z'))/86400000>366)
  throw Error('Rentang Monitoring Dana Kas maksimal 366 hari.');
 if(DEMO){
  M.monitorDigest='demo-'+from+'-'+to+'-'+M.entries.length;
  M.monitorSignoffs=(M.monitorSignoffs||[]).filter(a=>
   a.date_from===from&&a.date_to===to&&a.fingerprint===M.monitorDigest);
  return;
 }
 M.monitorDigest=await store.rpc('pc_monitoring_fingerprint',{
  p_workspace:M.ws,p_from:from,p_to:to
 });
 M.monitorSignoffs=await get('pc_monitoring_signoffs',
  '&workspace_id=eq.'+q(M.ws)+'&date_from=eq.'+q(from)+
  '&date_to=eq.'+q(to)+'&fingerprint=eq.'+q(M.monitorDigest)+'&order=approved_at.asc');
}
const monitoringApprovalStage=stage=>(M.monitorSignoffs||[]).find(a=>a.stage===stage&&
 a.actor_id===(stage==='prepared'?M.monitoringRoles?.prepared_id:M.monitoringRoles?.reviewed_id));
const personTitle=id=>userJobTitle(id)||'Jabatan belum diisi';
const formatApprovalDate=iso=>iso?new Intl.DateTimeFormat('id-ID',{
 dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Pontianak'
}).format(new Date(iso))+' WIB':'';
function digitalStamp(approval){
 return approval?'<div class="pc-digital-stamp"><strong>Digital Approved</strong><small>'+
  e(formatApprovalDate(approval.approved_at||approval.created_at))+'</small></div>':
  '<div class="pc-signature-pending">Belum disetujui secara digital</div>';
}
function signatureColumns(prepared,reviewed,manual){
 const blocks=[
  {title:'Disusun Oleh',name:prepared?.name,titleRole:prepared?.titleRole,approval:prepared?.approval},
  {title:'Diperiksa Oleh',name:reviewed?.name,titleRole:reviewed?.titleRole,approval:reviewed?.approval},
  {title:'Disetujui Oleh',name:manual?.name,titleRole:manual?.titleRole,approval:null,manual:true}
 ];
 return '<div class="signatures">'+blocks.map(x=>'<div class="pc-signature-col"><b>'+x.title+'</b>'+
  (x.manual?'<div class="pc-manual-signature" aria-hidden="true"></div>':digitalStamp(x.approval))+

  '<b class="pc-signer-name">'+e(x.name||'[Nama Lengkap]')+'</b>'+
  '<small class="pc-signer-position">'+e(x.titleRole||'[Jabatan]')+'</small></div>').join('')+'</div>';
}
const financeViews=['Dashboard','Monitoring Dana Kas/Petty Cash','Pengembalian Dana','Rekapitulasi'];
function summaryBar(l){const values=financeSummary(M.view,M.account.opening_balance,l,M.from,M.to);return '<section class="pc-finance-summary" aria-label="Ringkasan Keuangan"><div class="pc-summary-heading"><h2>'+e(M.view)+'</h2><span>Ringkasan Keuangan</span></div><div class="pc-summary-grid" style="--pc-kpi-count:'+values.length+'">'+values.map(([label,value])=>'<div class="pc-summary-card"><small>'+e(label)+'</small><strong>'+rp(value)+'</strong></div>').join('')+'</div></section>';}
function cashExpenseChart(entries){
 const rows=cashExpenseTrend(entries),count=rows.length;
 if(!count)return panel('Grafik Penggunaan Dana','<p class="muted">Belum ada penggunaan dana tercatat.</p>');
 const w=920,h=240,left=70,right=18,top=24,bottom=47;
 const max=Math.max(...rows.map(r=>r.amount),1),plotW=w-left-right,plotH=h-top-bottom;
 const money=n=>Number(n).toLocaleString('id-ID');
 const points=rows.map((row,i)=>({
  x:left+(count===1?plotW/2:i*plotW/(count-1)),
  y:top+plotH-(row.amount/max)*plotH,
  date:row.date,amount:row.amount
 }));
 const path=points.map((p,i)=>(i?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2)).join(' ');
 const dots=points.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="5" fill="#009b4c" stroke="#fff" stroke-width="2.4"><title>'+
  e(p.date)+' · '+e(rp(p.amount))+'</title></circle>').join('');
 const axes='<path d="M'+left+' '+top+'V'+(h-bottom)+'H'+(w-right)+'" fill="none" stroke="#bdd1c3" stroke-width="1.4"/>'+
  '<text x="'+(left-10)+'" y="'+(top+5)+'" text-anchor="end">'+e(money(max))+'</text>'+
  '<text x="'+(left-10)+'" y="'+(h-bottom+5)+'" text-anchor="end">0</text>'+
  '<text x="'+left+'" y="'+(h-12)+'">'+e(rows[0].date)+'</text>'+
  '<text x="'+(w-right)+'" y="'+(h-12)+'" text-anchor="end">'+e(rows[count-1].date)+'</text>';
 return panel('Grafik Penggunaan Dana · Line with Markers',
  '<p class="muted">Total pengeluaran dana per tanggal transaksi. Arahkan pointer pada titik untuk melihat nominal rupiah.</p>'+
  '<div class="pc-expense-chart" role="img" aria-label="Grafik garis pengeluaran dana per tanggal"><svg viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="xMidYMid meet">'+
  axes+'<path d="'+path+'" fill="none" stroke="#3f6276" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'+dots+
  '</svg></div><div class="pc-expense-chart-summary"><b>'+count+' tanggal transaksi</b><span>Total pengeluaran: '+rp(rows.reduce((a,b)=>a+b.amount,0))+'</span></div>');
}
function dashboard(l){
 const last=lastSaturday(localDay()); const posted=M.counts.some(c=>c.report_date===last);const due=last>=M.account.opening_date; const overdue=missingSaturdays(M.account.opening_date,localDay(),M.counts.map(c=>c.report_date));
 return cashExpenseChart(M.entries)+panel('Cash Opname Mingguan','<p>Periode Sabtu: <b>'+e(last)+'</b> · '+(!due?'Belum jatuh tempo':posted?'<span class="good">Sudah dilaporkan</span>':'<span class="danger">Belum dilaporkan</span>')+'</p><p class="muted">Laporan terbaru: '+e(M.counts[0]?.report_date||'Belum ada')+'</p><p>Periode belum dilaporkan: <b>'+overdue.length+'</b></p>')+panel('Penggunaan Dana yang Belum Kembali',activeTable(l));
}
const canEdit=x=>!!M.admin||(grantFor(actor())?.enabled&&(grantFor(actor()).menus||menuKeys).includes(x.kind==='expense'?'monitoring':'refund'));
const closedEntry=x=>M.counts.some(c=>c.report_date>=x.tx_date);
const editButton=x=>canEdit(x)?(closedEntry(x)?'<span class="muted" title="Periode telah ditutup">Terkunci</span>':'<button class="pc-secondary" data-edit-entry="'+e(x.id)+'">Edit</button>'):'—';
function openEdit(id){const x=M.entries.find(r=>r.id===id);if(!x||!canEdit(x)||closedEntry(x))return;
 const fields='<input type="hidden" name="entry_id" value="'+e(x.id)+'">'+field('tx_date','Tanggal','date',x.tx_date,'required')+field('description','Uraian','text',x.description,'required maxlength="1000"')+num('amount',x.kind==='expense'?'Kredit (Rp)':'Debit (Rp)',x.amount)+field('reference','Nomor Bukti','text',x.reference||'',x.kind==='refund'?'required':'')+(x.kind==='refund'?field('evidence_name','Nama Link Bukti','text',x.evidence_name||'','required maxlength="200"')+field('evidence_url','Link Bukti Pengembalian Dana','url',x.evidence_url||'','required'):'')+noteField('notes','Keterangan',x.notes||'')+'<p class="pc-field-full muted">Perubahan dicatat dalam audit trail. Periode Cash Opname yang sudah ditutup tidak dapat diubah.</p>';
 forms.edit={title:x.kind==='expense'?'Edit Penggunaan Dana':'Edit Pengembalian Dana',html:inlineForm('edit-entry',fields,'Simpan Perubahan')};showForm('edit');
}
async function saveEdit(f){const x=M.entries.find(r=>r.id===f.entry_id);if(!x||!canEdit(x)||closedEntry(x))throw Error('Transaksi tidak dapat diubah.');
 const p={tx_date:f.tx_date,description:f.description.trim(),amount:amount(f.amount),reference:f.reference.trim(),notes:f.notes};
 if(x.kind==='refund'){p.evidence_name=f.evidence_name.trim();p.evidence_url=f.evidence_url.trim();if(!validLink(p.evidence_url)||!p.evidence_name||!p.reference)throw Error('Bukti pengembalian wajib diisi dengan link HTTPS.');}
 if(!p.description||p.amount<=0||p.tx_date<M.account.opening_date||p.tx_date>localDay()||M.counts.some(c=>c.report_date>=p.tx_date))throw Error('Tanggal atau nilai transaksi tidak valid / periode sudah ditutup.');
 if(DEMO){const rows=M.entries.map(r=>r.id===x.id?{...r,...p}:r),l=ledger(M.account.opening_balance,rows);if(l.rows.some(r=>r.balance<0)||l.rows.some(r=>r.kind==='expense'&&r.remaining<0)||rows.some(r=>r.kind==='refund'&&r.tx_date<rows.find(z=>z.id===r.expense_id)?.tx_date))throw Error('Perubahan menyebabkan saldo negatif atau pengembalian tidak sesuai.');M.entries=rows;persistDemo();}
 else{await store.rpc('pc_edit_entry',{p_workspace:M.ws,p_entry:x.id,p_patch:p});await load();}
 M.notice='Perubahan transaksi disimpan.';
}
function activeTable(l){return table(['Tanggal','Uraian','Kredit','Dikembalikan','Sisa','Keterangan','Aksi'],l.active.map(x=>[e(x.tx_date),e(x.description),rp(x.amount),rp(x.refunded),rp(x.remaining),e(x.notes),editButton(x)]));}
function monitoring(l){
 const {from,to}=monitorPeriod();
 const prepared=monitoringApprovalStage('prepared'),reviewed=monitoringApprovalStage('reviewed');
 const roles=M.monitoringRoles;
 const ready=!!roles?.prepared_id&&!!roles?.reviewed_id&&
  !!roles?.external_approver_name&&!!roles?.external_approver_title;
 const canPrepare=ready&&!prepared&&actor()===roles.prepared_id;
 const canReview=ready&&!!prepared&&!reviewed&&actor()===roles.reviewed_id;
 const canPrint=ready&&!!prepared&&!!reviewed;
 const completed=canPrint?'2/2 Disetujui':prepared?'1/2 Disetujui':'0/2 Disetujui';
 const preparedLabel=roles?.prepared_print_name?.trim()||person(roles?.prepared_id||'')||'Belum diatur';
 const reviewedLabel=roles?.reviewed_print_name?.trim()||person(roles?.reviewed_id||'')||'Belum diatur';
 const actions=canPrepare?
  '<button type="button" class="pc-approval-action" data-monitor-sign="prepared">Digital Approve · Disusun Oleh</button>':
  canReview?'<button type="button" class="pc-approval-action" data-monitor-sign="reviewed">Digital Approve · Diperiksa Oleh</button>':'';
 const hint=!ready?'Atur petugas Disusun Oleh, Diperiksa Oleh, dan Disetujui Oleh terlebih dahulu di Administration.':
  canPrint?'Kedua persetujuan elektronik telah tercatat. Laporan siap dicetak; Disetujui Oleh menandatangani hasil cetak secara manual.':
  prepared?'Menunggu Digital Approved dari '+e(reviewedLabel)+' sebagai Diperiksa Oleh.':
  'Menunggu Digital Approved dari '+e(preparedLabel)+' sebagai Disusun Oleh.';
 const approvalPanel='<section class="pc-monitoring-approval" aria-label="Approval Cetak Monitoring Dana Kas">'+
  '<div class="pc-monitoring-approval-top">'+
  '<button id="pc-monitor-approval-toggle" type="button" class="pc-monitor-approval-toggle" aria-controls="pc-monitor-approval-details" aria-expanded="'+String(M.monitorApprovalExpanded)+'">'+
   '<span>Approval Cetak Monitoring Dana Kas</span><small>'+e(completed)+'</small><span aria-hidden="true">'+(M.monitorApprovalExpanded?'▴':'▾')+'</span></button>'+
  '<button type="button" id="print-monitoring" class="pc-print-monitor-button" '+(canPrint?'':'disabled aria-disabled="true" title="Cetak hanya tersedia setelah dua persetujuan digital."')+'>Cetak Monitoring Dana Kas</button>'+
  '</div>'+
  '<div id="pc-monitor-approval-details" '+(M.monitorApprovalExpanded?'':'hidden')+'>'+
   '<div class="pc-monitoring-approval-status">'+
   '<span>Disusun Oleh · '+e(preparedLabel)+'<b>'+(prepared?'Digital Approved · '+e(formatApprovalDate(prepared.approved_at)):'Menunggu persetujuan')+'</b></span>'+
   '<span>Diperiksa Oleh · '+e(reviewedLabel)+'<b>'+(reviewed?'Digital Approved · '+e(formatApprovalDate(reviewed.approved_at)):'Menunggu persetujuan')+'</b></span>'+
   '<span>Disetujui Oleh · '+e(roles?.external_approver_name||'Belum diatur')+'<b>Ditandatangani secara manual pada dokumen</b></span>'+
   '</div><p class="muted">'+hint+'</p>'+
   '<div class="toolbar pc-monitoring-approval-actions">'+actions+
   (!ready&&M.admin?'<button type="button" class="pc-secondary" data-tab="Administration">Atur Petugas Approval</button>':'')+
   '</div>'+
   '<p class="muted">Stempel Digital Approved mencantumkan tanggal sebenarnya. Jika transaksi periode ini berubah, kedua persetujuan harus diperbarui sebelum cetak.</p>'+
  '</div></section>';
 return panel('Tambah Penggunaan Dana',
  form('expense',field('tx_date','Tanggal','date',localDay(),'required')+
  field('description','Uraian','text','','required maxlength="1000"')+
  num('amount','Kredit / Pengeluaran (Rp)','')+field('reference','Nomor Bukti')+
  noteField('notes','Keterangan'),'Simpan Penggunaan'))+
 panel('Monitoring Dana Kas/Petty Cash',
  '<div class="toolbar pc-monitoring-toolbar">'+
  form('monitor-filter',field('monitor_from','Tanggal Mulai','date',from,'required')+
  field('monitor_to','Tanggal Akhir','date',to,'required'),'Terapkan Periode')+
  '<span class="muted">Periode '+e(from)+' sampai '+e(to)+'</span></div>'+
  approvalPanel+
  '<p class="muted">Tabel pemantauan dana belum dikembalikan ditampilkan di bawah ini. Cetak Monitoring menggunakan seluruh transaksi Debit/Kredit sesuai periode, dengan tujuh kolom.</p>'+
  activeTable(l));
}
function refunds(l){return panel('Pengembalian Dana dari Keuangan',l.active.length?form('refund','<label>Penggunaan Dana<select name="expense_id" required><option value="">Pilih Penggunaan</option>'+l.active.map(x=>opt(x.id,x.description+' — sisa '+rp(x.remaining))).join('')+'</select></label>'+field('tx_date','Tanggal Penerimaan','date',localDay(),'required')+num('amount','Debit / Diterima (Rp)','')+field('reference','Nomor Bukti Penerimaan','text','','required')+field('evidence_name','Nama Link Bukti','text','','required maxlength="200"')+field('evidence_url','Link Bukti Pengembalian Dana','url','','required placeholder="https://"')+noteField('notes','Keterangan'),'Catat Pengembalian'):'<p>Semua Penggunaan Dana Sudah Diselesaikan.</p>')+panel('Histori Pengembalian',table(['Tanggal','Uraian','Debit','Nomor Bukti','Link Bukti','Keterangan','Aksi'],M.entries.filter(x=>x.kind==='refund').map(x=>[e(x.tx_date),e(x.description),rp(x.amount),e(x.reference),proof(x),e(x.notes),editButton(x)])));}
function opname(l){
 const date=missingSaturdays(M.account.opening_date,localDay(),M.counts.map(c=>c.report_date))[0];
 const body=configured()&&actor()===M.approvalRoles.officer_id&&date?form('count',field('report_date','Tanggal Sabtu','date',date,'required readonly')+denominations.map(d=>num('d_'+d[0],d[1],0)).join('')+num('damaged_cash','Uang Rusak (Rp)')+num('stamps','Materai (Rp)')+num('cash_advance','Kasbon (Rp)')+field('advance_name','Nama Pemegang Kasbon')+field('advance_purpose','Keperluan Kasbon')+noteField('notes','Keterangan / Rincian Selisih')+'<div class="metric"><small>Estimasi Fisik Kas</small><strong id="physical">'+rp(0)+'</strong></div>','Simpan Draft Cash Opname'):'<div><button disabled>+ Buat Laporan Cash Opname</button><p class="muted">'+(!configured()?'Tentukan Penyusun dan Pemeriksa melalui User & Access Management.':!date?'Seluruh Periode Sabtu Telah Dilaporkan.':'Hanya Admin ARF (Officer) yang ditunjuk dapat menyusun laporan. ARF Manager bertugas memeriksa.')+'</p></div>';
 return panel('Laporan Cash Opname — Setiap Sabtu','<p>Materai, kasbon dan reimbursement dicatat terpisah dari uang fisik. Cetak hanya tersedia setelah dua tahap: Disusun dan Diperiksa.</p>'+body)+panel('Riwayat & Approval Cash Opname',M.counts.map(c=>{const a=approvals(c.id),n=a.length;return '<article class="pc-report-card"><h3>'+e(c.report_date)+' · '+(n===2?'Diperiksa':'Menunggu Approval')+'</h3>'+table(['Saldo Buku','Kas Fisik','Selisih','Outstanding'],[[rp(c.book_balance),rp(c.physical_total),rp(c.difference),rp(c.pending_reimbursement)]])+'<div class="pc-steps">'+labels.map((label,i)=>'<div class="'+(i<n?'done':i===n?'current':'')+'"><b>'+e(label)+'</b><small>'+(a[i]?e(a[i].actor_name)+' · '+e(a[i].created_at.slice(0,10)):i===n?'Menunggu':'Belum')+'</small></div>').join('')+
 '<div class="pc-manual-approval-step"><b>Disetujui Oleh (Manual)</b><small>'+
 e(M.approvalRoles?.external_approver_name||'Belum diatur di Administration')+
 ' · '+e(M.approvalRoles?.external_approver_title||'Jabatan belum diatur')+
 '<br>Tanda tangan manual pada dokumen cetak</small></div></div><div class="toolbar">'+(n<2&&nextActor(c.id)===actor()?'<button data-approve="'+e(c.id)+'">'+['Ajukan / Disusun','Periksa Laporan'][n]+'</button>':'')+(n===2?'<button data-print-count="'+e(c.id)+'">Cetak Cash Opname</button>':'<button disabled>Cetak Cash Opname</button>')+'</div></article>';}).join('')||'<p>Belum ada laporan.</p>');
}
function filtered(l){return l.rows.filter(x=>(!M.from||x.tx_date>=M.from)&&(!M.to||x.tx_date<=M.to));}
function recap(l){const rows=filtered(l);return panel('Rekapitulasi Seluruh Transaksi','<div class="toolbar">'+form('filter',field('from','Dari','date',M.from)+field('to','Sampai','date',M.to),'Terapkan Filter')+'<span>'+e(M.from||'Awal')+' — '+e(M.to||'Terakhir')+'</span><button id="export">Unduh CSV</button><button id="print">Cetak Rekapitulasi</button></div>'+'<p class="muted">Total Saldo adalah saldo akhir sampai tanggal akhir filter, bukan penjumlahan saldo berjalan.</p>'+table(['No','Tanggal','Uraian','Debit','Kredit','Saldo','Keterangan','Nomor Bukti','Link Bukti','Status','Aksi'],rows.map((x,i)=>[i+1,e(x.tx_date),e(x.description),rp(x.kind==='refund'?x.amount:0),rp(x.kind==='expense'?x.amount:0),rp(x.balance),e(x.notes),e(x.reference),proof(x),e(x.status),editButton(x)])));}
const excludedProfile=p=>[p?.full_name,p?.username].some(v=>String(v||'').trim().toLowerCase()==='admin');
const grantFor=id=>M.grants.find(g=>g.user_id===id);
const adminMember=m=>['super_admin','admin'].includes(m?.role);
const approvalLevel=id=>keys.find(k=>M.approvalRoles?.[k]===id)||'';
const levelOptions=[['','Tanpa Approval'],['officer_id','Disusun oleh — Admin ARF (Officer)'],['manager_id','Diperiksa oleh — ARF Manager']];
function access(){
 const {active,available}=partitionMembers(M.members,M.grants);
 const cards=active.map(m=>{const p=M.people.find(p=>p.id===m.user_id),g=grantFor(m.user_id),admin=adminMember(m),name=p?.full_name||m.display_name||m.user_id,initials=name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase(),allowed=admin?menuKeys:(g?.menus||menuKeys),level=levelOptions.find(x=>x[0]===approvalLevel(m.user_id))?.[1]||'Tanpa Approval';
 return '<article class="pc-user-card"><div class="pc-user-top"><span class="pc-avatar">'+e(initials)+'</span><div class="pc-user-identity"><h3>'+e(name)+'</h3><span class="muted">@'+e(p?.username||'—')+'</span><span class="pc-user-job">'+e(userJobTitle(m.user_id)||'Jabatan belum diisi')+'</span></div><span class="pc-role">'+e(m.role.replaceAll('_',' '))+'</span></div><div class="pc-user-section"><span class="pc-field-label">Menu Akses</span><div class="pc-menu-chips">'+(admin?'<span class="pc-chip pc-chip-all">Seluruh Menu</span>':allowed.map(k=>'<span class="pc-chip">'+e(MENU[menuKeys.indexOf(k)]||k)+'</span>').join(''))+'</div></div><div class="pc-user-section pc-approval-line"><span class="pc-field-label">Tingkat Approval</span><span>'+e(level)+'</span></div><div class="pc-user-actions"><button class="pc-secondary" data-user-action="edit" data-user="'+e(m.user_id)+'">Edit</button>'+(admin?'':'<button class="pc-secondary" data-user-action="grant" data-user="'+e(m.user_id)+'">Berikan Akses</button><button class="pc-danger-outline" data-user-action="delete" data-user="'+e(m.user_id)+'">Hapus</button>')+'</div></article>';}).join('');
 return '<section class="panel pc-access-panel"><div class="pc-access-heading"><div><h2>User & Access Management</h2><p class="muted">Kelola akses Petty Cash tanpa mengubah akun WorkFlow Planner.</p></div><button data-user-action="add">+ Tambah Pengguna</button></div><div class="pc-access-stats"><span><b>'+active.length+'</b> Pengguna Aktif</span><span><b>'+available.length+'</b> Anggota Tersedia</span></div><div class="pc-user-grid">'+(cards||'<p class="muted">Belum ada pengguna aktif.</p>')+'</div></section>';
}
function openUser(kind,id=''){
 const existing=M.members.find(m=>m.user_id===id),p=M.people.find(p=>p.id===id),g=grantFor(id),admin=adminMember(existing),selected=admin?menuKeys:(g?.menus||menuKeys),adding=kind==='add';
 const choice=!DEMO&&adding?'<label>Pengguna WorkFlow Planner<select name="existing_id" required><option value="">Pilih Akun</option>'+partitionMembers(M.members,M.grants).available.map(m=>opt(m.user_id,person(m.user_id))).join('')+'</select></label>':'';
 const creds=(DEMO||!adding)?field('full_name','Nama Pengguna','text',p?.full_name||'',DEMO&&kind!=='grant'?'required maxlength="120"':'readonly')+field('username','Username','text',p?.username||'',DEMO&&kind!=='grant'?'required pattern="[a-zA-Z0-9_.-]{3,40}"':'readonly')+'<label>Password Baru <span class="pc-pass"><input name="password" type="password" autocomplete="new-password" '+(DEMO&&kind!=='grant'?'minlength="8" '+(adding?'required':''):'disabled')+'><button type="button" data-toggle-password aria-label="Lihat password">Lihat</button></span><small> '+(DEMO?'Gunakan password fiktif. Tidak disimpan.':'Perubahan password akun dilakukan melalui pengelolaan autentikasi WorkFlow Planner; password lama tidak dapat dilihat.')+'</small></label>':'';
 const menus='<fieldset class="pc-permission"><legend>Menu Akses yang Diberikan</legend>'+menuKeys.map((k,i)=>'<label><input type="checkbox" name="menu_'+k+'" '+(selected.includes(k)?'checked ':'')+(admin?'disabled':'')+'> '+e(MENU[i])+'</label>').join('')+(admin?'<p>Administrator memiliki seluruh akses, termasuk Administration dan User & Access Management.</p>':'')+'</fieldset>';
 const jobTitleField=field('job_title','Jabatan','text',userJobTitle(id),
  'maxlength="120" placeholder="Contoh: Kepala Tata Usaha ARF"');
 const level='<label>Tingkat Approval<select name="level">'+levelOptions.map(([v,label])=>opt(v,label,approvalLevel(id))).join('')+'</select><small>Tingkat dapat disimpan satu per satu. Kedua petugas harus tersedia sebelum Cash Opname disusun.</small></label>';
 forms.user={title:adding?'Tambah Pengguna':kind==='grant'?'Berikan Akses':'Edit Pengguna',html:inlineForm('user','<input type="hidden" name="user_id" value="'+e(id)+'"><input type="hidden" name="mode" value="'+e(kind)+'">'+choice+creds+jobTitleField+menus+level,'Simpan Pengguna')};showForm('user');
}
async function saveUserJobTitle(id,jobTitle){
 const value=String(jobTitle||'').trim();
 if(value.length>120)throw Error('Jabatan maksimal 120 karakter.');
 if(DEMO){
  M.jobTitles=M.jobTitles.filter(row=>row.user_id!==id);
  M.jobTitles.push({workspace_id:M.ws,user_id:id,job_title:value});
  persistDemo();return;
 }
 const current=M.jobTitles.find(row=>row.user_id===id);
 if(current)await store.rest('pc_user_titles','PATCH',
   '?workspace_id=eq.'+q(M.ws)+'&user_id=eq.'+q(id),
   {job_title:value,updated_at:new Date().toISOString(),updated_by:store.user.id});
 else await store.rest('pc_user_titles','POST','',
   {workspace_id:M.ws,user_id:id,job_title:value});
}
async function saveUser(f){
 if(!M.admin)throw Error('Hanya administrator yang berwenang.');if([f.full_name,f.username].some(v=>String(v||'').trim().toLowerCase()==='admin'))throw Error('Pengguna generik Admin tidak digunakan pada modul Petty Cash.');
 const mode=f.mode,id=f.user_id||f.existing_id||crypto.randomUUID(),existing=M.members.find(m=>m.user_id===id),admin=adminMember(existing),menus=admin?[...menuKeys]:menuKeys.filter(k=>f['menu_'+k]==='on');
 if(!admin&&!menus.length)throw Error('Pilih minimal satu menu.');
 if(f.level&&!menus.includes('opname'))throw Error('Tingkat approval memerlukan akses Cash Opname.');
 if(f.level==='officer_id'&&existing&&existing.role!=='officer')throw Error('Penyusun harus memiliki role Officer.');
 if(M.counts.some(c=>approvals(c.id).length<2)&&f.level!==approvalLevel(id))throw Error('Selesaikan laporan yang menunggu approval sebelum mengubah petugas.');
 const roles={...(M.approvalRoles||{})};for(const k of keys)if(roles[k]===id)delete roles[k];if(f.level){if(roles[f.level]&&roles[f.level]!==id&&!confirm('Ganti petugas '+levelOptions.find(x=>x[0]===f.level)[1]+' yang sekarang?'))return;roles[f.level]=id;}delete roles.director_id;
 if(DEMO){if(mode!=='grant'){const name=(f.full_name||'').trim(),username=(f.username||'').trim().toLowerCase();if(!name||!username)throw Error('Nama dan username wajib diisi.');if(M.demoUsers.some(p=>p.id!==id&&p.username===username))throw Error('Username sudah digunakan.');const p={id,full_name:name,username,role:existing?.role||'officer'};M.demoUsers=M.demoUsers.filter(x=>x.id!==id).concat(p);M.people=M.demoUsers;M.members=M.demoUsers.map(p=>({user_id:p.id,role:p.role}));}M.grants=M.grants.filter(g=>g.user_id!==id).concat({user_id:id,enabled:true,menus});M.approvalRoles=roles;await saveUserJobTitle(id,f.job_title);persistDemo();}
 else{if(!existing)throw Error('Pilih akun WorkFlow Planner yang sudah tersedia.');
  await store.rpc('pc_set_user_access',{p_workspace:M.ws,p_user:id,p_menus:menus,p_level:f.level||''});
  await saveUserJobTitle(id,f.job_title);
  await load();}
 M.notice='Pengaturan pengguna disimpan.';
}
async function removeUser(id){
 if(!M.admin||adminMember(M.members.find(m=>m.user_id===id)))throw Error('Administrator tidak dapat dihapus dari modul.');
 if(DEMO){if(approvalLevel(id)&&M.counts.some(c=>approvals(c.id).length<2))throw Error('Selesaikan pemeriksaan laporan yang masih berjalan sebelum menghapus petugas.');for(const k of keys)if(M.approvalRoles?.[k]===id)M.approvalRoles[k]=null;M.grants=M.grants.filter(g=>g.user_id!==id).concat({user_id:id,enabled:false,menus:[]});persistDemo();}
 else{await store.rpc('pc_revoke_user_access',{p_workspace:M.ws,p_user:id});await load();}
 M.notice='Pengguna dihapus dari daftar Petty Cash. Akses modul lain tetap dipertahankan.';
}
function administration(){
 const balance=panel('Saldo Awal',M.account?
  '<p>Saldo Awal: <b>'+rp(M.account.opening_balance)+'</b> · '+e(M.account.opening_date)+'</p>':
  form('opening',field('opening_date','Tanggal Saldo Awal','date',localDay(),'required')+
  num('opening_balance','Saldo Awal (Rp)',''),'Tetapkan Saldo Awal'));
 // Exactly the users with an active Petty Cash grant or workspace admin rights
 // shown in User & Access Management are eligible as electronic signers.
 const people=M.members.filter(m=>adminMember(m)||grantFor(m.user_id)?.enabled);
 const monitoringPeople=people.filter(m=>adminMember(m)||
  grantFor(m.user_id)?.menus?.includes('monitoring'));
 const eligibleOptions=(list,selected)=>'<option value="">Pilih Pengguna</option>'+
  list.map(m=>opt(m.user_id,userOptionLabel(m.user_id),selected)).join('');
 const roleSelect=(label,name,list,selected)=>'<label>'+label+
  '<select name="'+name+'" required>'+eligibleOptions(list,selected)+'</select></label>';
 const offlineFields=values=>
  field('external_approver_name','Disetujui Oleh · Nama Lengkap',
   values?.external_approver_name||'','required maxlength="120"')+
  field('external_approver_title','Disetujui Oleh · Jabatan',
   values?.external_approver_title||'','required maxlength="120"');
 const cashForm=form('approval-roles',
  roleSelect('Disusun Oleh','officer_id',people.filter(m=>m.role==='officer'),M.approvalRoles?.officer_id)+
  roleSelect('Diperiksa Oleh','manager_id',people,M.approvalRoles?.manager_id)+
  offlineFields(M.approvalRoles),'Simpan Petugas Approval Cash Opname');
 const monitorRoles=M.monitoringRoles;
 const monitoringForm=form('monitoring-roles',
  roleSelect('Disusun Oleh','prepared_id',monitoringPeople,monitorRoles?.prepared_id)+
  roleSelect('Diperiksa Oleh','reviewed_id',monitoringPeople,monitorRoles?.reviewed_id)+
  offlineFields(monitorRoles),'Simpan Approval Cetak Monitoring');
 const signerSummary=(prepared,reviewed,manual,title)=>
  '<p class="pc-signer-summary"><b>Pengaturan tersimpan:</b> '+
  'Disusun Oleh: '+e(prepared?userOptionLabel(prepared):'Belum diatur')+
  ' · Diperiksa Oleh: '+e(reviewed?userOptionLabel(reviewed):'Belum diatur')+
  ' · Disetujui Oleh: '+e(manual?.external_approver_name||'Belum diatur')+
  ' ('+e(manual?.external_approver_title||'Jabatan belum diatur')+')</p>';
 return balance+
  panel('Petugas Approval Cash Opname',
   '<p class="muted">Pilih Disusun Oleh dan Diperiksa Oleh dari pengguna aktif di User & Access Management. Nama dan Jabatan pada cetakan diambil dari data pengguna. Disetujui Oleh cukup Nama Lengkap dan Jabatan tanpa akun aplikasi.</p>'+
   cashForm+signerSummary(M.approvalRoles?.officer_id,M.approvalRoles?.manager_id,M.approvalRoles))+
  panel('Approval Cetak Monitoring Dana Kas',
   '<p class="muted">Pilih dua pengguna dengan akses Monitoring Dana Kas untuk persetujuan digital; Disetujui Oleh hanya dicetak sebagai tanda tangan manual. Data akan tetap ditampilkan saat Administration dibuka kembali.</p>'+
   monitoringForm+signerSummary(monitorRoles?.prepared_id,monitorRoles?.reviewed_id,monitorRoles));
}
function invokePettyPrint(report){
 const node=document.createElement('div');node.id='pc-print-area';node.innerHTML=report;
 document.body.append(node);document.body.classList.add('printing-cash');
 window.addEventListener('afterprint',()=>{node.remove();document.body.classList.remove('printing-cash');},{once:true});
 const img=node.querySelector('img');
 if(img&&!img.complete){img.addEventListener('load',()=>window.print(),{once:true});
  img.addEventListener('error',()=>window.print(),{once:true});}
 else window.print();
}
function printMonitoring(){
 if(!M.account)throw Error('Saldo awal belum ditentukan.');
 const {from,to}=monitorPeriod();
 if(from>to)throw Error('Periode cetak Monitoring tidak valid.');
 const rec=monitoringPrintLedger(M.account.opening_balance,M.entries,from,to);
 const prepared=monitoringApprovalStage('prepared'),reviewed=monitoringApprovalStage('reviewed');
 const role=M.monitoringRoles||{};
 const row=values=>'<tr>'+values.map(value=>'<td>'+e(value)+'</td>').join('')+'</tr>';
 const period=s=>new Intl.DateTimeFormat('id-ID',{dateStyle:'long',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
 const bodies=rec.rows.map(item=>row([item.no,item.date,item.description,rp(item.debit),
  rp(item.credit),rp(item.balance),item.notes||'—'])).join('');
 const sig=signatureColumns(
  {name:prepared?.actor_name||person(role.prepared_id||''),
   titleRole:personTitle(prepared?.actor_id||role.prepared_id),approval:prepared},
  {name:reviewed?.actor_name||person(role.reviewed_id||''),
   titleRole:personTitle(reviewed?.actor_id||role.reviewed_id),approval:reviewed},
  {name:role.external_approver_name,titleRole:role.external_approver_title});
 const pending=!(prepared&&reviewed);
 const report='<div class="cash-print monitoring-print">'+
  '<div class="print-heading"><img class="arf-print-logo" src="'+ARF_PRINT_LOGO_SRC+'" alt="Abdul Rasyid Foundation">'+
  '<h2>MONITORING DANA KAS / PETTY CASH</h2><p>Periode '+e(period(from))+' sampai '+e(period(to))+'</p>'+
  (DEMO?'<p>SIMULASI — BUKAN DOKUMEN RESMI</p>':'')+'</div>'+
  (pending?'<div class="pc-draft-watermark">BELUM LENGKAP PERSETUJUAN DIGITAL</div>':'')+
  '<table class="pc-monitoring-print-table"><thead><tr>'+
  MONITORING_PRINT_COLUMNS.map(title=>'<th>'+e(title)+'</th>').join('')+'</tr></thead><tbody>'+
  (bodies||'<tr><td colspan="7">Tidak ada transaksi dalam periode ini.</td></tr>')+
  '</tbody></table><div class="pc-monitoring-print-totals"><p>Total Debit: <b>'+rp(rec.totalDebit)+
  '</b> · Total Kredit: <b>'+rp(rec.totalCredit)+'</b></p>'+
  '<p>Saldo Menurut Buku Kas Harian (akhir periode): <b>'+rp(rec.bookBalance)+'</b></p></div>'+sig+'</div>';
 invokePettyPrint(report);
}
function printCash(c){const a=approvals(c.id);if(a.length!==2)return;
 // The requested printed balance is the live "Total Saldo" shown in
 // Monitoring Dana Kas, not the historic cash-count snapshot balance.
 // Do not alter the original signed pc_counts record.
 const l=ledger(M.account.opening_balance,M.entries);
 const monitoringSaldo=financeSummary('Monitoring Dana Kas/Petty Cash',
   M.account.opening_balance,l)[1][1];
 const recon=cashOpnamePrintReconciliation(M.account.opening_balance,l,c);
 if(recon.book!==monitoringSaldo)throw Error('Saldo buku dan Total Saldo Monitoring tidak cocok.');
 const d=c.denominations||{},f=n=>Number(n||0).toLocaleString('id-ID'),row=x=>'<tr>'+x.map(v=>'<td>'+v+'</td>').join('')+'</tr>',date=new Intl.DateTimeFormat('id-ID',{dateStyle:'long',timeZone:'UTC'}).format(new Date(c.report_date+'T00:00:00Z'));
 const report='<div class="cash-print"><div class="print-heading"><img class="arf-print-logo" src="'+ARF_PRINT_LOGO_SRC+'" alt="Abdul Rasyid Foundation"><h2>LAPORAN CASH OPNAME</h2><b>TANGGAL : '+e(date)+'</b>'+(DEMO?'<p>SIMULASI — BUKAN DOKUMEN RESMI</p>':'')+'</div><p>Pada hari ini tanggal '+e(date)+' telah dilakukan cash opname KAS di Kantor Pusat. Adapun laporan cash opname di bawah ini adalah:</p><h3>1 &nbsp; SALDO AWAL</h3><table class="summary"><tbody>'+row(['Saldo Awal',rp(M.account.opening_balance)])+row(['Pengeluaran Neto (Belum Dikembalikan)',rp(recon.netForPhysicalSummary)])+row(['Saldo Akhir',rp(recon.endingPhysicalSummary)])+'</tbody></table><h3>2 &nbsp; SALDO MENURUT FISIK</h3><table><thead><tr><th>No.</th><th colspan="5">Nilai Nominal</th><th>Jumlah (Rp)</th></tr></thead><tbody>'+denominations.map(([key],i)=>row([i+1,'Pecahan',f(key.split('_')[0]),i<8?'Kertas':'Logam',f(d[key]),i<8?'Lbr':'Logam',f(Number(key.split('_')[0])*Number(d[key]||0))])).join('')+'<tr><th colspan="6">Total Pecahan</th><th>'+f(physicalAmount(d))+'</th></tr></tbody></table><table><tbody>'+row(['14','Jumlah Uang Rusak',f(c.damaged_cash)])+row(['15','Materai (Nonkas)',f(c.stamps)])+'</tbody></table><h3>16 &nbsp; Kasbon</h3><table><thead><tr><th>Tgl.</th><th>Nama</th><th>Keperluan Cash Bon</th><th>Jumlah (Rp)</th></tr></thead><tbody>'+row([e(c.report_date),e(c.advance_name||'—'),e(c.advance_purpose||'—'),f(c.cash_advance)])+'<tr><th colspan="3">Total Kasbon</th><th>'+f(c.cash_advance)+'</th></tr></tbody></table><table><thead><tr><th colspan="2">Yang Masih Dalam Proses Reimbursement (Informasi Nonkas)</th></tr></thead><tbody>'+(l.active.length?l.active.map(x=>row([e(x.description),f(x.remaining)])).join(''):row(['—','0']))+'<tr><th>Total Outstanding</th><th>'+f(l.outstanding)+'</th></tr></tbody></table><table class="summary"><tbody>'+row(['TOTAL FISIK CASH OPNAME',rp(c.physical_total)])+row(['SALDO MENURUT BUKU KAS HARIAN',rp(monitoringSaldo)])+row(['SELISIH (+/-)',rp(recon.difference)])+'</tbody></table>'+
 signatureColumns(
  {name:a[0].actor_name,titleRole:personTitle(a[0].actor_id),approval:a[0]},
  {name:a[1].actor_name,titleRole:personTitle(a[1].actor_id),approval:a[1]},
  {name:M.approvalRoles?.external_approver_name,titleRole:M.approvalRoles?.external_approver_title}
 )+'</div>';
 invokePettyPrint(report);}

function render(){
 if(!DEMO&&!isConnected){root.innerHTML='<main><h1>Petty Cash Management</h1><p>Modul keuangan memerlukan koneksi Supabase. Tidak tersedia dalam mode demo.</p><a href="/">Kembali ke Planner</a></main>';return;}
 if(!DEMO&&!store.user){root.innerHTML='<main><h1>Petty Cash Management</h1><p>Masuk dengan akun WorkFlow Planner.</p><a href="/">Login</a></main>';return;}
 forms={};const ownGrant=grantFor(actor());const isAdmin=DEMO?adminMember(M.members.find(m=>m.user_id===actor())):M.admin;const canMenus=isAdmin?menuKeys:ownGrant?.enabled?(ownGrant.menus||menuKeys):[];const tabs=[...MENU.filter((_,i)=>canMenus.includes(menuKeys[i])),...(isAdmin?['Administration','User & Access Management']:[])];if(DEMO)M.admin=isAdmin;
 if(!tabs.includes(M.view))M.view=tabs[0]||'';
 let body='',summary='';
 if(!M.access||!tabs.length)body='<div class="warning">Akses Petty Cash belum diberikan oleh Super Admin atau Admin workspace.</div>';
 else if(M.view==='User & Access Management')body=access();
 else if(M.view==='Administration')body=administration();
 else if(!M.account)body='<div class="warning">Saldo awal belum ditetapkan oleh administrator.</div>';
 else{const l=ledger(M.account.opening_balance,M.entries);if(financeViews.includes(M.view))summary=summaryBar(l);body=({'Dashboard':dashboard,'Monitoring Dana Kas/Petty Cash':monitoring,'Pengembalian Dana':refunds,'Cash Opname':opname,'Rekapitulasi':recap}[M.view]||dashboard)(l);}
 root.innerHTML='<header class="pc-app-header"><div class="pc-brand"><img src="/petty-cash-icon.svg" width="44" height="44" alt=""><div><small style="color:#b5d6c7">WORKFLOW PLANNER / ARF MODULES</small><h1>Petty Cash Management</h1></div></div><div class="toolbar pc-header-tools"><button id="pc-menu-toggle" class="pc-menu-toggle" type="button" aria-expanded="false" aria-controls="pc-sidebar">☰ Menu</button><select id="workspace" aria-label="Workspace">'+M.workspaces.map(w=>opt(w.id,w.name,M.ws)).join('')+'</select><label class="pc-module-switch-label">Pindah Modul<select id="pc-module-switch" aria-label="Pilih modul lain"><option value="">Pilih Modul</option>'+moduleChoices(M.accessibleModules,'petty_cash').map(item=>opt(item.href,item.label)).join('')+'</select></label></div></header>'+'<div class="pc-layout">'+(M.access?'<nav id="pc-sidebar" class="pc-sidebar" aria-label="Navigasi Petty Cash"><div class="pc-nav-label">PETTY CASH MANAGEMENT</div>'+tabs.map(t=>'<button data-tab="'+e(t)+'" class="'+(M.view===t?'active':'')+'">'+navIcon(t)+'<span>'+e(t)+'</span></button>').join('')+(DEMO?'<div class="demo-role"><label>Peran Simulasi<select id="demo-actor">'+M.demoUsers.map(p=>opt(p.id,p.full_name,M.demoActor)).join('')+'</select></label></div>':'')+'</nav>':'')+'<main'+(summary?' class="pc-finance-view"':'')+'>'+summary+(summary?'<div class="pc-content-scroll">':'')+(DEMO?'<div class="warning"><b>MODE SIMULASI — bukan pembukuan asli.</b> Tidak membutuhkan login dan tidak mengirim data ke Supabase. Gunakan data fiktif saja. <button id="reset-demo" type="button">Reset data simulasi</button></div>':'')+(M.error?'<div role="alert" class="error">'+e(M.error)+'</div>':'')+(M.notice?'<div role="status" class="panel good">'+e(M.notice)+'</div>':'') +body+(summary?'</div>':'')+'</main></div><dialog id="pc-dialog" aria-labelledby="pc-dialog-title"></dialog>';
 document.getElementById('pc-dialog')?.addEventListener('close',()=>{activeModal='';});if(M.busy)root.querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=true);
}
async function run(fn){if(M.busy)return;M.busy=true;M.error='';M.notice='';root.querySelectorAll('button').forEach(b=>b.disabled=true);try{await fn();closeForm();}catch(err){M.error=err.message||'Permintaan gagal';closeForm();}finally{M.busy=false;render();}}
async function save(table,payload){if(DEMO){demoSave(table,payload);return;}await store.rest(table,'POST','',{workspace_id:M.ws,...payload});M.notice='Data berhasil disimpan.';await load();}
root.addEventListener('submit',ev=>{ev.preventDefault();const f=Object.fromEntries(new FormData(ev.target));const id=ev.target.id;run(async()=>{
 if(id==='edit-entry'){await saveEdit(f);return;}
 if(id==='user'){await saveUser(f);return;}
 if(id==='filter'){if(f.from&&f.to&&f.from>f.to)throw Error('Rentang tanggal tidak valid.');M.from=f.from;M.to=f.to;return;}
 if(id==='monitor-filter'){
  const from=f.monitor_from,to=f.monitor_to;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||
    from>to||to>localDay())throw Error('Rentang tanggal Monitoring tidak valid.');
  if((Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000>366)
   throw Error('Rentang maksimal 366 hari.');
  M.monitorFrom=from;M.monitorTo=to;await refreshMonitorSignoffs();
  if(DEMO)persistDemo();M.notice='Periode Monitoring diperbarui.';return;
 }
 if(id==='approval-roles'){
  if(!M.admin)throw Error('Hanya Admin dapat mengubah approval Cash Opname.');
  const ids=keys.map(k=>f[k]);
  if(ids.some(id=>!id)||new Set(ids).size!==2)throw Error('Pilih dua petugas berbeda.');
  const external_approver_name=String(f.external_approver_name||'').trim();
  const external_approver_title=String(f.external_approver_title||'').trim();
  if(!external_approver_name||!external_approver_title||
    external_approver_name.length>120||external_approver_title.length>120)
   throw Error('Isi Nama Lengkap dan Jabatan Disetujui Oleh, maksimal 120 karakter.');
  const data={...Object.fromEntries(keys.map(k=>[k,f[k]])),
   external_approver_name,external_approver_title};
  if(DEMO){M.approvalRoles={...M.approvalRoles,...data};persistDemo();}
  else{
   if(M.approvalRoles)await store.rest('pc_approval_roles','PATCH','?workspace_id=eq.'+q(M.ws),data);
   else await store.rest('pc_approval_roles','POST','',{workspace_id:M.ws,...data});
   await load();
  }
  M.notice='Tiga penandatangan Cash Opname disimpan.';
 }
 if(id==='monitoring-roles'){
  if(!M.admin)throw Error('Hanya Admin dapat mengatur approval Monitoring.');
  const prepared_id=f.prepared_id,reviewed_id=f.reviewed_id;
  if(!prepared_id||!reviewed_id||prepared_id===reviewed_id)
   throw Error('Pilih dua pengguna berbeda sebagai Penyusun dan Pemeriksa.');
  const external_approver_name=String(f.external_approver_name||'').trim();
  const external_approver_title=String(f.external_approver_title||'').trim();
  if(!external_approver_name||!external_approver_title||
    external_approver_name.length>120||external_approver_title.length>120)
   throw Error('Isi Nama Lengkap dan Jabatan pihak Disetujui Oleh.');
  const data={prepared_id,reviewed_id,external_approver_name,external_approver_title};
  if(DEMO){M.monitoringRoles=data;persistDemo();}
  else{
   if(M.monitoringRoles)await store.rest('pc_monitoring_approval_roles','PATCH','?workspace_id=eq.'+q(M.ws),data);
   else await store.rest('pc_monitoring_approval_roles','POST','',{workspace_id:M.ws,...data});
   await load();
  }
  M.notice='Approval Cetak Monitoring tersimpan. Disetujui Oleh tidak memiliki akses aplikasi.';
 }
 if(id==='opening'){if(!confirm('Tetapkan saldo awal? Nilai akan dikunci.'))return;await save('pc_accounts',{opening_date:f.opening_date,opening_balance:amount(f.opening_balance)});}
 if(id==='expense')await save('pc_entries',{kind:'expense',tx_date:f.tx_date,description:f.description.trim(),amount:amount(f.amount),notes:f.notes,reference:f.reference});
 if(id==='refund'){const ex=M.entries.find(x=>x.id===f.expense_id&&x.kind==='expense');if(!ex)throw Error('Pilih penggunaan dana');await save('pc_entries',{kind:'refund',tx_date:f.tx_date,description:'Pengembalian '+ex.description.slice(0,970),amount:amount(f.amount),expense_id:ex.id,reference:f.reference,evidence_name:f.evidence_name.trim(),evidence_url:f.evidence_url.trim(),notes:f.notes});}
 if(id==='count'){if(!confirm('Simpan Cash Opname dan tutup periode? Transaksi sebelum atau pada tanggal laporan tidak dapat ditambahkan lagi.'))return;const d=Object.fromEntries(denominations.map(x=>[x[0],amount(f['d_'+x[0]])]));await save('pc_counts',{report_date:f.report_date,denominations:d,damaged_cash:amount(f.damaged_cash),stamps:amount(f.stamps),cash_advance:amount(f.cash_advance),advance_name:f.advance_name,advance_purpose:f.advance_purpose,notes:f.notes});}
 });});
root.addEventListener('input',ev=>{if(ev.target.closest('#count')){const f=Object.fromEntries(new FormData(ev.target.closest('form')));try{document.getElementById('physical').textContent=rp(physicalAmount(Object.fromEntries(denominations.map(x=>[x[0],amount(f['d_'+x[0]])])))+amount(f.damaged_cash));}catch{document.getElementById('physical').textContent='—';}}});
root.addEventListener('change',ev=>{if(ev.target.id==='demo-actor'&&DEMO){M.demoActor=ev.target.value;render();return;}if(ev.target.id==='pc-module-switch'&&ev.target.value){window.location.assign(ev.target.value);return;}
 if(ev.target.id==='workspace'){const w=ev.target.value;run(async()=>{M.ws=w;M.view='Dashboard';await load();pettyLiveSync.scopeChanged();});}if(ev.target.id==='from'||ev.target.id==='to'){M[ev.target.id]=ev.target.value;render();}});
function csvCell(v){let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
root.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||M.busy)return;
 if(b.dataset.editEntry){openEdit(b.dataset.editEntry);return;}
 if(b.id==='pc-monitor-approval-toggle'){M.monitorApprovalExpanded=!M.monitorApprovalExpanded;render();return;}
 if(b.id==='pc-menu-toggle'){const nav=document.getElementById('pc-sidebar');const open=nav?.classList.toggle('pc-mobile-open')||false;b.setAttribute('aria-expanded',String(open));return;}
 if(b.hasAttribute('data-close-modal')){closeForm();return;}
 if(b.hasAttribute('data-toggle-password')){const input=b.parentElement.querySelector('input');if(!input.disabled){input.type=input.type==='password'?'text':'password';b.textContent=input.type==='password'?'Lihat':'Sembunyikan';}return;}
 if(b.dataset.modal){showForm(b.dataset.modal);return;}
 if(b.dataset.userAction){if(b.dataset.userAction==='delete'){if(confirm('Cabut akses pengguna dari Petty Cash?'))run(()=>removeUser(b.dataset.user));}else openUser(b.dataset.userAction,b.dataset.user);return;}
 if(b.dataset.tab){M.view=b.dataset.tab;M.error='';M.notice='';render();document.querySelector('.pc-layout main')?.scrollTo(0,0);window.scrollTo(0,0);}
 if(b.id==='reset-demo'&&DEMO){if(confirm('Reset seluruh data simulasi di browser ini?')){localStorage.removeItem(DEMO_KEY);loadDemo();M.notice='Data simulasi direset.';render();}return;}
 if(b.dataset.grant){const id=b.dataset.grant,enabled=b.dataset.enable==='true';run(async()=>{if(DEMO){M.grants=M.grants.filter(g=>g.user_id!==id);M.grants.push({user_id:id,enabled});persistDemo();M.notice='Akses simulasi diperbarui.';return;}const exist=M.grants.find(g=>g.user_id===id);if(exist)await store.rest('pc_access','PATCH','?workspace_id=eq.'+q(M.ws)+'&user_id=eq.'+q(id),{enabled});else await store.rest('pc_access','POST','',{workspace_id:M.ws,user_id:id,enabled});await load();M.notice='Akses diperbarui.';});}
 if(b.dataset.approve){const id=b.dataset.approve;run(async()=>{const n=approvals(id).length,stage=stages[n];if(!stage||nextActor(id)!==actor())throw Error('Anda bukan petugas tahap ini.');if(!confirm('Konfirmasi '+labels[n]+'?'))return;if(DEMO){M.approvals.push({count_id:id,stage,actor_id:actor(),actor_name:person(actor()),created_at:new Date().toISOString()});persistDemo();}else{await store.rest('pc_approvals','POST','',{workspace_id:M.ws,count_id:id,stage});await load();}M.notice='Persetujuan berhasil dicatat.';});}
 if(b.dataset.monitorSign){
  const stage=b.dataset.monitorSign;
  if(!['prepared','reviewed'].includes(stage))return;
  run(async()=>{
   await refreshMonitorSignoffs();
   const roles=M.monitoringRoles,{from,to}=monitorPeriod();
   if(!roles||!roles.external_approver_name||!roles.external_approver_title)
    throw Error('Atur ketiga penandatangan melalui Administration terlebih dahulu.');
   const expected=stage==='prepared'?roles.prepared_id:roles.reviewed_id;
   if(actor()!==expected)throw Error('Akun ini tidak ditunjuk untuk tahap approval.');
   if(stage==='reviewed'&&!monitoringApprovalStage('prepared'))
    throw Error('Laporan harus Disusun lebih dahulu.');
   if(monitoringApprovalStage(stage))throw Error('Tahap ini sudah disetujui.');
   if(!confirm('Konfirmasi '+(stage==='prepared'?'Disusun Oleh':'Diperiksa Oleh')+
     ' untuk Monitoring '+from+' sampai '+to+'? Stempel Digital Approved bertanggal akan disematkan.'))return;
   if(DEMO){
    M.monitorSignoffs.push({stage,date_from:from,date_to:to,fingerprint:M.monitorDigest,
     actor_id:actor(),actor_name:person(actor()),approved_at:new Date().toISOString()});
    persistDemo();
   }else{
    await store.rest('pc_monitoring_signoffs','POST','',{workspace_id:M.ws,
     date_from:from,date_to:to,fingerprint:M.monitorDigest,stage,actor_id:actor()});
   }
   await refreshMonitorSignoffs();
   M.notice='Persetujuan Digital Approved berhasil dicatat.';
  });return;
 }
 if(b.id==='print-monitoring'){
  run(async()=>{
   await refreshMonitorSignoffs();
   const ready=!!M.monitoringRoles?.prepared_id&&!!M.monitoringRoles?.reviewed_id&&
    !!M.monitoringRoles?.external_approver_name&&!!M.monitoringRoles?.external_approver_title;
   if(!ready||!monitoringApprovalStage('prepared')||!monitoringApprovalStage('reviewed'))
    throw Error('Cetak Monitoring hanya tersedia setelah Disusun Oleh dan Diperiksa Oleh menyetujui secara digital.');
   printMonitoring();
  });return;
 }
 if(b.dataset.printCount){const c=M.counts.find(c=>c.id===b.dataset.printCount);if(c&&approvals(c.id).length===2)printCash(c);}
 if(b.id==='print'&&M.view==='Rekapitulasi')window.print();
 if(b.id==='export'){const l=ledger(M.account.opening_balance,M.entries);const lines=[['Tanggal','Uraian','Debit','Kredit','Saldo','Keterangan','Bukti','Nama Link','Link Bukti','Status'],...filtered(l).map(x=>[x.tx_date,x.description,x.kind==='refund'?x.amount:0,x.kind==='expense'?x.amount:0,x.balance,x.notes,x.reference,x.evidence_name||'',x.evidence_url||'',x.status])];const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='rekapitulasi-petty-cash.csv';a.click();URL.revokeObjectURL(url);}
});
// Shared realtime invalidation; all arithmetic and authority remain server-side.
// A pending approval form or unsaved entry is never re-rendered out from under its user.
const pettyLiveSync=createLiveSync({
 store,module:'petty_cash',workspaceId:()=>M.ws,
 blocked:()=>M.busy||!!document.querySelector('#pc-dialog[open]')||
  !!document.querySelector('#pc-root form[data-live-dirty="true"]')||
  !!document.activeElement?.closest?.('#pc-root form'),
 refresh:async()=>{
  const active=M.ws;if(!active||!M.access)return;
  const windowY=window.scrollY;
  const mainY=document.querySelector('.pc-layout main')?.scrollTop||0;
  const contentY=document.querySelector('.pc-content-scroll')?.scrollTop||0;
  await load();
  if(M.ws!==active)return;
  render();
  window.scrollTo(0,windowY);
  const main=document.querySelector('.pc-layout main');
  if(main)main.scrollTop=mainY;
  const content=document.querySelector('.pc-content-scroll');
  if(content)content.scrollTop=contentY;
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
// Synchronize demo data between tabs in the same browser; real workspaces
// use authenticated Realtime instead of localStorage.
window.addEventListener('storage',e=>{
 if(!DEMO||e.key!==DEMO_KEY||M.busy||document.querySelector('#pc-dialog[open]'))return;
 loadDemo();render();
});
(async()=>{try{if(DEMO){loadDemo();render();return;}await store.initialize();if(isConnected&&store.user){M.workspaces=await store.listWorkspaces();const desired=new URLSearchParams(location.search).get('workspace');M.ws=M.workspaces.some(w=>w.id===desired)?desired:M.workspaces[0]?.id||'';await load();}}catch(err){M.error=err.message||'Gagal membuka modul';}render();pettyLiveSync.start();})();
