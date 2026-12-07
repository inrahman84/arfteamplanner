export const denominations=[['100000','Rp100.000 kertas'],['75000','Rp75.000 kertas'],['50000','Rp50.000 kertas'],['20000','Rp20.000 kertas'],['10000','Rp10.000 kertas'],['5000','Rp5.000 kertas'],['2000','Rp2.000 kertas'],['1000_kertas','Rp1.000 kertas'],['1000_logam','Rp1.000 logam'],['500','Rp500 logam'],['200','Rp200 logam'],['100','Rp100 logam'],['50','Rp50 logam']];
export function physicalAmount(d){return denominations.reduce((s,[key])=>s+Number(key.split('_')[0])*Number(d[key]||0),0);}
export function localDay(date=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Pontianak',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);}
export function lastSaturday(day){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+1)%7);return d.toISOString().slice(0,10);}
export function ledger(opening,entries){
 let balance=Number(opening),refunds=0;const paid=new Map();
 for(const x of entries)if(x.kind==='refund'){refunds+=Number(x.amount);paid.set(x.expense_id,(paid.get(x.expense_id)||0)+Number(x.amount));}
 const rows=[...entries].sort((a,b)=>a.tx_date.localeCompare(b.tx_date)||a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id)).map(x=>{const n=Number(x.amount);balance+=x.kind==='refund'?n:-n;const refunded=paid.get(x.id)||0,remaining=n-refunded;return {...x,amount:n,balance,refunded,remaining,status:x.kind==='refund'?'Pengembalian':remaining===0?'Selesai':refunded?'Sebagian':'Outstanding'};});
 const active=rows.filter(x=>x.kind==='expense'&&x.remaining>0);return {balance,refunds,rows,active,outstanding:active.reduce((s,x)=>s+x.remaining,0)};
}

export function missingSaturdays(opening,today,reported){const end=lastSaturday(today),dates=[],done=new Set(reported);if(!opening||opening>end)return dates;let d=new Date(opening+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+(6-d.getUTCDay()+7)%7);while(d.toISOString().slice(0,10)<=end){const day=d.toISOString().slice(0,10);if(!done.has(day))dates.push(day);d.setUTCDate(d.getUTCDate()+7);}return dates;}

export function partitionMembers(members,grants){const granted=new Set(grants.filter(g=>g.enabled).map(g=>g.user_id));const active=[],available=[];for(const m of members)(['super_admin','admin'].includes(m.role)||granted.has(m.user_id)?active:available).push(m);return {active,available};}

export function financeSummary(view,opening,l,from='',to=''){
 if(view==='Dashboard')return [['Saldo Awal',Number(opening)],['Saldo Kas Menurut Buku',l.balance],['Penggunaan Belum Kembali',l.outstanding],['Total Pengembalian',l.refunds]];
 if(view==='Monitoring Dana Kas/Petty Cash')return [['Total Kredit',l.active.reduce((s,x)=>s+x.amount,0)],['Total Saldo',l.balance],['Sisa Outstanding',l.outstanding]];
 if(view==='Pengembalian Dana')return [['Total Debit',l.refunds],['Total Saldo',l.balance],['Sisa Outstanding',l.outstanding]];
 if(view==='Rekapitulasi'){const rows=l.rows.filter(x=>(!from||x.tx_date>=from)&&(!to||x.tx_date<=to));return [['Total Kredit',rows.reduce((s,x)=>s+(x.kind==='expense'?x.amount:0),0)],['Total Debit',rows.reduce((s,x)=>s+(x.kind==='refund'?x.amount:0),0)],['Total Saldo',l.rows.filter(x=>!to||x.tx_date<=to).at(-1)?.balance??Number(opening)]];}
 return [];
}
export function financeColumnWeights(headers){const weights={'No':0.45,'Tanggal':1.1,'Uraian':2.0,'Keterangan':1.65,'Kredit':1.1,'Debit':1.1,'Dikembalikan':1.15,'Sisa':1.1,'Saldo':1.15,'Nomor Bukti':1,'Link Bukti':1.15,'Status':1,'Aksi':0.8};return headers.map(h=>weights[h]||1);}

export function cashExpenseTrend(entries=[],from='',to=''){
 const byDay=new Map();
 for(const entry of entries){
  if(entry.kind!=='expense'||!entry.tx_date)continue;
  if(from&&entry.tx_date<from||to&&entry.tx_date>to)continue;
  const amount=Number(entry.amount);
  if(!Number.isFinite(amount)||amount<0)continue;
  byDay.set(entry.tx_date,(byDay.get(entry.tx_date)||0)+amount);
 }
 return [...byDay].sort(([a],[b])=>a.localeCompare(b)).map(([date,amount])=>({date,amount}));
}
