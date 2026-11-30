import {store,isConnected} from './store.js';
import {safe} from './core.js';
import {ledger,denominations,localDay,lastSaturday,physicalAmount,missingSaturdays} from './petty-cash-utils.js';
const root=document.getElementById('pc-root');
const DEMO=new URLSearchParams(location.search).get('demo')==='1';
const DEMO_KEY='arf-petty-cash-sandbox-v1';
const M={view:'Dashboard',ws:'',workspaces:[],members:[],people:[],grants:[],account:null,entries:[],counts:[],admin:false,access:false,busy:false,error:'',notice:'',from:'',to:''};
const q=x=>encodeURIComponent(x);
const rp=n=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);
const e=x=>safe(String(x??''));
const field=(name,label,type='text',value='',extra='')=>'<label>'+e(label)+'<input name="'+name+'" type="'+type+'" value="'+e(value)+'" '+extra+'></label>';
const num=(name,label,value=0)=>field(name,label,'text',value,'inputmode="numeric" pattern="[0-9]+" required');
const amount=f=>{if(!/^\d+$/.test(String(f)))throw Error('Masukkan jumlah rupiah dalam angka tanpa pemisah.');const n=Number(f);if(!Number.isSafeInteger(n)||n<0)throw Error('Jumlah tidak valid');return n;};
const form=(id,fields,button)=>'<form id="'+id+'"><div class="grid">'+fields+'</div><button type="submit">'+button+'</button></form>';
const panel=(title,content)=>'<section class="panel"><h2>'+title+'</h2>'+content+'</section>';
const table=(headers,rows)=>'<div class="scroll"><table><thead><tr>'+headers.map(h=>'<th>'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+ (rows.length?rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'" class="empty">Belum ada data</td></tr>')+'</tbody></table></div>';
const opt=(val,label,selected)=>'<option value="'+e(val)+'" '+(val===selected?'selected':'')+'>'+e(label)+'</option>';
const noteField=(name,label)=>'<label>'+label+'<textarea name="'+name+'"></textarea></label>';
const get=(table,query='')=>store.rest(table,'GET','?select=*'+query);
async function all(table,query){let result=[];for(let offset=0;;offset+=500){const rows=await get(table,query+'&limit=500&offset='+offset);result.push(...rows);if(rows.length<500)return result;}}
function demoSeed(){const day=lastSaturday(localDay());return {account:{opening_date:day,opening_balance:50000000},entries:[{id:'demo-expense',kind:'expense',tx_date:day,created_at:day+'T08:00:00Z',description:'Contoh pengeluaran ATK',amount:2500000,company:'ARF (contoh)',reference:'DEMO-01',notes:'Transaksi simulasi'}],counts:[],grants:[]};}
function loadDemo(){let d;try{d=JSON.parse(localStorage.getItem(DEMO_KEY));}catch{}d=d||demoSeed();M.ws='demo';M.workspaces=[{id:'demo',name:'ARF Management — SIMULASI'}];M.admin=true;M.access=true;M.members=[{user_id:'demo-admin',role:'super_admin'},{user_id:'demo-officer',role:'officer'}];M.people=[{id:'demo-admin',full_name:'Super Admin (simulasi)'},{id:'demo-officer',full_name:'Petugas Kas (simulasi)'}];Object.assign(M,d);}
function persistDemo(){localStorage.setItem(DEMO_KEY,JSON.stringify({account:M.account,entries:M.entries,counts:M.counts,grants:M.grants}));}
function demoSave(table,p){const now=localDay(),l=ledger(M.account.opening_balance,M.entries);
 if(table==='pc_entries'){
  if(!p.description?.trim()||!Number.isSafeInteger(p.amount)||p.amount<=0||p.tx_date<M.account.opening_date||p.tx_date>now||M.counts.some(c=>c.report_date>=p.tx_date)||M.entries.some(x=>x.tx_date>p.tx_date))throw Error('Tanggal atau nominal transaksi tidak valid / periode ditutup.');
  if(p.kind==='expense'&&p.amount>l.balance)throw Error('Saldo tidak mencukupi.');
  if(p.kind==='refund'){const ex=l.active.find(x=>x.id===p.expense_id);if(!ex||p.amount>ex.remaining||!p.reference?.trim())throw Error('Pengembalian melebihi sisa atau bukti belum diisi.');}
  M.entries.push({...p,id:crypto.randomUUID(),created_at:new Date().toISOString()});
 }else if(table==='pc_counts'){
  const expected=missingSaturdays(M.account.opening_date,now,M.counts.map(c=>c.report_date))[0];if(!expected||p.report_date!==expected)throw Error('Lengkapi laporan Sabtu secara berurutan.');
  const history=ledger(M.account.opening_balance,M.entries.filter(x=>x.tx_date<=p.report_date));const physical=physicalAmount(p.denominations)+p.damaged_cash;const difference=physical-history.balance;
  if((difference!==0||p.stamps>0||p.cash_advance>0)&&p.notes.trim().length<5)throw Error('Jelaskan selisih atau pos rekonsiliasi.');
  M.counts.unshift({...p,id:crypto.randomUUID(),book_balance:history.balance,physical_total:physical,difference,pending_reimbursement:history.outstanding});
 }else throw Error('Saldo awal contoh sudah ditetapkan.');
 persistDemo();M.notice='Data simulasi disimpan pada browser ini.';
}
async function load(){if(DEMO){loadDemo();return;}
 M.access=false;M.admin=false;M.account=null;M.entries=[];M.counts=[];M.grants=[];M.members=[];M.people=[];
 if(!M.ws)return;
 const filter='&workspace_id=eq.'+q(M.ws);
 const own=await get('workspace_members',filter+'&user_id=eq.'+q(store.user.id));
 M.admin=['super_admin','admin'].includes(own[0]?.role);
 M.grants=await get('pc_access',filter);
 M.access=!!own.length&&(M.admin||M.grants.some(g=>g.user_id===store.user.id&&g.enabled));
 if(!M.access)return;
 if(M.admin){M.members=await get('workspace_members',filter);const ids=M.members.map(m=>m.user_id);if(ids.length)M.people=await store.rest('profiles','GET','?select=id,full_name,username&id=in.('+ids.map(q).join(',')+')');}
 M.account=(await get('pc_accounts',filter))[0]||null;
 if(M.account)[M.entries,M.counts]=await Promise.all([all('pc_entries',filter+'&order=tx_date.asc,created_at.asc,id.asc'),all('pc_counts',filter+'&order=report_date.desc,id.asc')]);
}
function dashboard(l){
 const last=lastSaturday(localDay()); const posted=M.counts.some(c=>c.report_date===last);const due=last>=M.account.opening_date; const overdue=missingSaturdays(M.account.opening_date,localDay(),M.counts.map(c=>c.report_date));
 return '<div class="metrics">'+[['Saldo awal',rp(M.account.opening_balance)],['Saldo kas menurut buku',rp(l.balance)],['Penggunaan belum kembali',rp(l.outstanding)],['Total pengembalian',rp(l.refunds)]].map(([k,v])=>'<div class="metric"><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</div>'+panel('Cash Opname Mingguan','<p>Periode Sabtu: <b>'+e(last)+'</b> · '+(!due?'Belum jatuh tempo':posted?'<span class="good">Sudah dilaporkan</span>':'<span class="danger">Belum dilaporkan</span>')+'</p><p class="muted">Laporan terbaru: '+e(M.counts[0]?.report_date||'Belum ada')+'</p><p>Periode belum dilaporkan: <b>'+overdue.length+'</b></p>')+panel('Penggunaan dana yang belum kembali',activeTable(l));
}
function activeTable(l){return table(['Tanggal','Uraian','PT','Penggunaan','Dikembalikan','Sisa','Keterangan'],l.active.map(x=>[e(x.tx_date),'<span class="desc">'+e(x.description)+'</span>',e(x.company),rp(x.amount),rp(x.refunded),rp(x.remaining),e(x.notes)]));}
function monitoring(l){return panel('Tambah penggunaan dana',form('expense',field('tx_date','Tanggal','date',localDay(),'required')+field('description','Uraian','text','','required maxlength="1000"')+num('amount','Kredit / pengeluaran (Rp)','')+field('company','PT')+field('reference','Nomor bukti')+noteField('notes','Keterangan'),'Simpan penggunaan'))+panel('Monitoring dana kas / petty cash',activeTable(l));}
function refunds(l){return panel('Pengembalian dana dari keuangan',l.active.length?form('refund','<label>Penggunaan dana<select name="expense_id" required><option value="">Pilih penggunaan</option>'+l.active.map(x=>opt(x.id,x.description+' — sisa '+rp(x.remaining))).join('')+'</select></label>'+field('tx_date','Tanggal penerimaan','date',localDay(),'required')+num('amount','Debit / diterima (Rp)','')+field('reference','Nomor bukti penerimaan','text','','required')+noteField('notes','Keterangan'),'Catat pengembalian'):'<p>Semua penggunaan dana sudah diselesaikan.</p>')+panel('Histori pengembalian',table(['Tanggal','Uraian','Debit','Bukti','Keterangan'],M.entries.filter(x=>x.kind==='refund').map(x=>[e(x.tx_date),e(x.description),rp(x.amount),e(x.reference),e(x.notes)])));}
function opname(l){
 const defaultDate=missingSaturdays(M.account.opening_date,localDay(),M.counts.map(c=>c.report_date))[0]||lastSaturday(localDay());
 return panel('Laporan Cash Opname — setiap Sabtu','<p class="muted">Pecahan fisik diisi sesuai hasil hitung. Materai dan kasbon adalah pos penjelas terpisah, tidak dihitung sebagai uang fisik. Saldo buku dan outstanding dihitung pada tanggal laporan.</p>'+form('count',field('report_date','Tanggal Sabtu','date',defaultDate,'required')+denominations.map(d=>num('d_'+d[0],d[1],0)).join('')+num('damaged_cash','Uang rusak (Rp)')+num('stamps','Materai (Rp)')+num('cash_advance','Kasbon (Rp)')+noteField('notes','Keterangan / rincian kasbon dan selisih')+'<div class="metric"><small>Estimasi fisik kas</small><strong id="physical">'+rp(0)+'</strong></div>','Simpan dan tutup periode'))+panel('Riwayat Cash Opname',table(['Tanggal','Saldo buku','Kas fisik','Selisih','Materai','Kasbon','Dalam proses pengembalian','Catatan'],M.counts.map(c=>[e(c.report_date),rp(c.book_balance),rp(c.physical_total),'<span class="'+(Number(c.difference)===0?'good':'danger')+'">'+rp(c.difference)+'</span>',rp(c.stamps),rp(c.cash_advance),rp(c.pending_reimbursement),e(c.notes)])));
}
function filtered(l){return l.rows.filter(x=>(!M.from||x.tx_date>=M.from)&&(!M.to||x.tx_date<=M.to));}
function recap(l){return panel('Rekapitulasi seluruh transaksi','<div class="toolbar"><label>Dari<input type="date" id="from" value="'+e(M.from)+'"></label><label>Sampai<input type="date" id="to" value="'+e(M.to)+'"></label><button id="export">Unduh CSV</button><button id="print">Cetak</button></div><p class="muted">Saldo awal '+rp(M.account.opening_balance)+' pada '+e(M.account.opening_date)+'. Penggunaan yang telah dikembalikan tetap tampil pada histori.</p>'+table(['No','Tanggal','Uraian','Debit','Kredit','Saldo','PT','Keterangan','Bukti','Status'],filtered(l).map((x,i)=>[i+1,e(x.tx_date),e(x.description),rp(x.kind==='refund'?x.amount:0),rp(x.kind==='expense'?x.amount:0),rp(x.balance),e(x.company),e(x.notes),e(x.reference),e(x.status)])));}
function access(){return panel('User & Access Management','<p class="muted">Hanya Super Admin dan Admin workspace dapat memberikan atau mencabut akses. Pengguna yang diaktifkan dapat mencatat transaksi dan laporan untuk workspace ini.</p>'+table(['Pengguna','Role Planner','Akses Petty Cash'],M.members.map(m=>{const p=M.people.find(p=>p.id===m.user_id);const admin=['super_admin','admin'].includes(m.role),enabled=M.grants.some(g=>g.user_id===m.user_id&&g.enabled);return[e(p?.full_name||p?.username||m.display_name||m.user_id),e(m.role),admin?'Akses administrator':'<button data-grant="'+e(m.user_id)+'" data-enable="'+(!enabled)+'">'+(enabled?'Cabut akses':'Berikan akses')+'</button>'];})));}
function administration(){return panel('Administration',M.account?'<p>Saldo awal: <b>'+rp(M.account.opening_balance)+'</b> · '+e(M.account.opening_date)+'</p><p class="muted">Saldo awal dikunci setelah dibuat untuk menjaga integritas histori.</p>':form('opening',field('opening_date','Tanggal saldo awal','date',localDay(),'required')+num('opening_balance','Saldo awal (Rp)',''),'Tetapkan saldo awal'));}
function render(){
 if(!DEMO&&!isConnected){root.innerHTML='<main><h1>Petty Cash Management</h1><p>Modul keuangan memerlukan koneksi Supabase. Tidak tersedia dalam mode demo.</p><a href="/">Kembali ke Planner</a></main>';return;}
 if(!DEMO&&!store.user){root.innerHTML='<main><h1>Petty Cash Management</h1><p>Masuk dengan akun WorkFlow Planner.</p><a href="/">Login</a></main>';return;}
 const tabs=['Dashboard','Monitoring Petty Cash','Pengembalian Dana','Cash Opname','Rekapitulasi',...(M.admin?['Administration','User & Access Management']:[])];
 if(!tabs.includes(M.view))M.view='Dashboard';
 let body='';
 if(!M.access)body='<div class="warning">Akses Petty Cash belum diberikan oleh Super Admin atau Admin workspace.</div>';
 else if(M.view==='User & Access Management')body=access();
 else if(M.view==='Administration')body=administration();
 else if(!M.account)body='<div class="warning">Saldo awal belum ditetapkan oleh administrator.</div>';
 else{const l=ledger(M.account.opening_balance,M.entries);body=({'Dashboard':dashboard,'Monitoring Petty Cash':monitoring,'Pengembalian Dana':refunds,'Cash Opname':opname,'Rekapitulasi':recap}[M.view]||dashboard)(l);}
 root.innerHTML='<header><div><small style="color:#b5d6c7">WORKFLOW PLANNER / ARF MODULES</small><h1>Petty Cash Management</h1></div><div class="toolbar"><select id="workspace" aria-label="Workspace">'+M.workspaces.map(w=>opt(w.id,w.name,M.ws)).join('')+'</select><a href="/">Kembali ke Planner</a></div></header>'+(M.access?'<nav>'+tabs.map(t=>'<button data-tab="'+e(t)+'" class="'+(M.view===t?'active':'')+'">'+e(t)+'</button>').join('')+'</nav>':'')+'<main>'+(DEMO?'<div class="warning"><b>MODE SIMULASI — bukan pembukuan asli.</b> Tidak membutuhkan login dan tidak mengirim data ke Supabase. Gunakan data fiktif saja. <button id="reset-demo" type="button">Reset data simulasi</button></div>':'')+(M.error?'<div role="alert" class="error">'+e(M.error)+'</div>':'')+(M.notice?'<div role="status" class="panel good">'+e(M.notice)+'</div>':'')+body+'</main>';
 if(M.busy)root.querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=true);
}
async function run(fn){if(M.busy)return;M.busy=true;M.error='';M.notice='';root.querySelectorAll('button').forEach(b=>b.disabled=true);try{await fn();}catch(err){M.error=err.message||'Permintaan gagal';}finally{M.busy=false;render();}}
async function save(table,payload){if(DEMO){demoSave(table,payload);return;}await store.rest(table,'POST','',{workspace_id:M.ws,...payload});M.notice='Data berhasil disimpan.';await load();}
root.addEventListener('submit',ev=>{ev.preventDefault();const f=Object.fromEntries(new FormData(ev.target));const id=ev.target.id;run(async()=>{
 if(id==='opening'){if(!confirm('Tetapkan saldo awal? Nilai akan dikunci.'))return;await save('pc_accounts',{opening_date:f.opening_date,opening_balance:amount(f.opening_balance)});}
 if(id==='expense')await save('pc_entries',{kind:'expense',tx_date:f.tx_date,description:f.description.trim(),amount:amount(f.amount),company:f.company,notes:f.notes,reference:f.reference});
 if(id==='refund'){const ex=M.entries.find(x=>x.id===f.expense_id&&x.kind==='expense');if(!ex)throw Error('Pilih penggunaan dana');await save('pc_entries',{kind:'refund',tx_date:f.tx_date,description:'Pengembalian '+ex.description.slice(0,970),amount:amount(f.amount),expense_id:ex.id,company:ex.company,reference:f.reference,notes:f.notes});}
 if(id==='count'){if(!confirm('Simpan Cash Opname dan tutup periode? Transaksi sebelum atau pada tanggal laporan tidak dapat ditambahkan lagi.'))return;const d=Object.fromEntries(denominations.map(x=>[x[0],amount(f['d_'+x[0]])]));await save('pc_counts',{report_date:f.report_date,denominations:d,damaged_cash:amount(f.damaged_cash),stamps:amount(f.stamps),cash_advance:amount(f.cash_advance),notes:f.notes});}
 });});
root.addEventListener('input',ev=>{if(ev.target.closest('#count')){const f=Object.fromEntries(new FormData(ev.target.closest('form')));try{document.getElementById('physical').textContent=rp(physicalAmount(Object.fromEntries(denominations.map(x=>[x[0],amount(f['d_'+x[0]])])))+amount(f.damaged_cash));}catch{document.getElementById('physical').textContent='—';}}});
root.addEventListener('change',ev=>{if(ev.target.id==='workspace'){const w=ev.target.value;run(async()=>{M.ws=w;M.view='Dashboard';await load();});}if(ev.target.id==='from'||ev.target.id==='to'){M[ev.target.id]=ev.target.value;render();}});
function csvCell(v){let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
root.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||M.busy)return;
 if(b.dataset.tab){M.view=b.dataset.tab;M.error='';M.notice='';render();}
 if(b.id==='reset-demo'&&DEMO){if(confirm('Reset seluruh data simulasi di browser ini?')){localStorage.removeItem(DEMO_KEY);loadDemo();M.notice='Data simulasi direset.';render();}return;}
 if(b.dataset.grant){const id=b.dataset.grant,enabled=b.dataset.enable==='true';run(async()=>{if(DEMO){M.grants=M.grants.filter(g=>g.user_id!==id);M.grants.push({user_id:id,enabled});persistDemo();M.notice='Akses simulasi diperbarui.';return;}const exist=M.grants.find(g=>g.user_id===id);if(exist)await store.rest('pc_access','PATCH','?workspace_id=eq.'+q(M.ws)+'&user_id=eq.'+q(id),{enabled});else await store.rest('pc_access','POST','',{workspace_id:M.ws,user_id:id,enabled});await load();M.notice='Akses diperbarui.';});}
 if(b.id==='print')window.print();
 if(b.id==='export'){const l=ledger(M.account.opening_balance,M.entries);const lines=[['Tanggal','Uraian','Debit','Kredit','Saldo','PT','Keterangan','Bukti','Status'],...filtered(l).map(x=>[x.tx_date,x.description,x.kind==='refund'?x.amount:0,x.kind==='expense'?x.amount:0,x.balance,x.company,x.notes,x.reference,x.status])];const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='rekapitulasi-petty-cash.csv';a.click();URL.revokeObjectURL(url);}
});
(async()=>{try{if(DEMO){loadDemo();render();return;}await store.initialize();if(isConnected&&store.user){M.workspaces=await store.listWorkspaces();const desired=new URLSearchParams(location.search).get('workspace');M.ws=M.workspaces.some(w=>w.id===desired)?desired:M.workspaces[0]?.id||'';await load();}}catch(err){M.error=err.message||'Gagal membuka modul';}render();})();
