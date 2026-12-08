import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 ledger,cashOpnamePrintReconciliation,monitoringPrintLedger,MONITORING_PRINT_COLUMNS
} from '../public/petty-cash-utils.js';

const app=readFileSync(new URL('../public/petty-cash.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../public/petty-cash.css',import.meta.url),'utf8');
const sql=readFileSync(new URL('../sql/20261208_petty_cash_monitoring_signoffs.sql',import.meta.url),'utf8');
const tx=(id,kind,amount,date,expense_id=null)=>({
 id,kind,amount,tx_date:date,created_at:date+'T08:00:00Z',
 description:'Transaksi '+id,notes:'Catatan '+id,expense_id
});

test('Cash Opname reported Rp14.637.500 physical shortage without fictitious ledger expense',()=>{
 const opening=50000000;
 const l=ledger(opening,[]);
 const count={physical_total:35362500,book_balance:50000000,difference:-14637500,pending_reimbursement:0};
 const r=cashOpnamePrintReconciliation(opening,l,count);
 assert.equal(r.unbookedShortage,14637500);
 assert.equal(r.netForPhysicalSummary,14637500);
 assert.equal(r.endingPhysicalSummary,35362500);
 assert.equal(r.book,50000000);
 assert.equal(r.difference,-14637500);
 assert.equal(l.outstanding,0);
 assert.equal(l.rows.length,0,'No invented expense added to source ledger');
});

test('Cash Opname cash book and physical summary agree when all expenses are recorded',()=>{
 const opening=50000000;
 const l=ledger(opening,[
  tx('expense','expense',20000000,'2026-12-01'),
  tx('refund','refund',5000000,'2026-12-02','expense')
 ]);
 const r=cashOpnamePrintReconciliation(opening,l,{physical_total:35000000});
 assert.equal(l.balance,35000000);
 assert.equal(l.outstanding,15000000);
 assert.equal(r.netForPhysicalSummary,15000000);
 assert.equal(r.endingPhysicalSummary,35000000);
 assert.equal(r.unbookedShortage,0);
 assert.equal(r.book,35000000);
});

test('Cash Opname separates additional physical shortfall from booked transactions',()=>{
 const l=ledger(50000000,[tx('expense','expense',10000000,'2026-12-01')]);
 const r=cashOpnamePrintReconciliation(50000000,l,{physical_total:39000000});
 assert.equal(r.bookedNet,10000000);
 assert.equal(r.unbookedShortage,1000000);
 assert.equal(r.netForPhysicalSummary,11000000);
 assert.equal(r.endingPhysicalSummary,39000000);
 assert.equal(r.book,40000000);
 assert.equal(r.difference,-1000000);
});

test('Monitoring print has exactly No, Tanggal, Uraian, Debit, Kredit, Saldo, Keterangan',()=>{
 assert.deepEqual(MONITORING_PRINT_COLUMNS,[
  'No','Tanggal','Uraian','Debit','Kredit','Saldo','Keterangan'
 ]);
 const entries=[
  tx('expense','expense',6000000,'2026-12-01'),
  tx('refund','refund',2000000,'2026-12-02','expense'),
  tx('expense2','expense',1000000,'2026-12-03')
 ];
 const r=monitoringPrintLedger(50000000,entries,'2026-12-01','2026-12-03');
 assert.deepEqual(r.rows.map(x=>[x.no,x.debit,x.credit,x.balance]),[
  [1,0,6000000,44000000],
  [2,2000000,0,46000000],
  [3,0,1000000,45000000]
 ]);
 assert.equal(r.totalDebit,2000000);
 assert.equal(r.totalCredit,7000000);
 assert.equal(r.bookBalance,45000000);
 const filtered=monitoringPrintLedger(50000000,entries,'2026-12-02','2026-12-03');
 assert.equal(filtered.rows[0].balance,46000000,'Running balance keeps transactions preceding print start');
 assert.equal(filtered.bookBalance,45000000);
});

test('Cash print uses physical reconciled net and dated ledger saldo; no misleading generic note',()=>{
 assert.ok(app.includes("rp(recon.netForPhysicalSummary)"));
 assert.ok(app.includes("rp(recon.endingPhysicalSummary)"));
 assert.ok(app.includes("rp(recon.book)"));
 assert.ok(app.includes("cashOpnamePrintReconciliation(M.account.opening_balance,l,c)"));
 assert.ok(app.includes("Selisih kas fisik yang belum dibukukan:"));
 assert.ok(app.includes("!/^dana sudah sesuai dengan balance"));
 assert.ok(!app.includes("Keterangan: '+e(c.notes||'—')"));
});

test('Three Cash Opname signers: two actual signed digital stamps plus manual third',()=>{
 assert.ok(app.includes('function signatureColumns(prepared,reviewed,manual)'));
 assert.ok(app.includes('Disusun Oleh'));
 assert.ok(app.includes('Diperiksa Oleh'));
 assert.ok(app.includes('Disetujui Oleh'));
 assert.ok(app.includes('pc-manual-approval-step'));
 assert.ok(app.includes('Disetujui Oleh (Manual)'));
 assert.ok(app.includes('Digital Approved'));
 assert.ok(!app.includes('Persetujuan Elektronik'));
 assert.ok(app.includes('formatApprovalDate(approval.approved_at||approval.created_at)'));
 assert.ok(app.includes("external_approver_name"));
 assert.ok(app.includes("external_approver_title"));
 assert.ok(css.includes('.cash-print .signatures{display:grid;grid-template-columns:repeat(3'));
 assert.ok(css.includes('Tanda tangan manual')||app.includes('Tanda tangan manual'));
});

test('Monitoring approval settings require two logged-in actors and an external manual approver',()=>{
 assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.pc_monitoring_approval_roles'));
 assert.ok(sql.includes('prepared_id uuid NOT NULL REFERENCES auth.users'));
 assert.ok(sql.includes('reviewed_id uuid NOT NULL REFERENCES auth.users'));
 assert.ok(sql.includes('external_approver_name text NOT NULL'));
 assert.ok(sql.includes('external_approver_title text NOT NULL'));
 assert.ok(!sql.includes('external_approver_id'));
 assert.ok(sql.includes('ENABLE ROW LEVEL SECURITY'));
 assert.ok(app.includes("if(id==='monitoring-roles')"));
 assert.ok(app.includes("if(id==='approval-roles')"));
 assert.ok(app.includes("Approval Cetak Monitoring Dana Kas"));
});

test('Monitoring approval signatures are genuine and bound to current report fingerprint',()=>{
 assert.ok(sql.includes('pc_monitoring_fingerprint'));
 assert.ok(sql.includes('pc_private.validate_monitoring_signoff'));
 assert.ok(sql.includes('new.fingerprint<>public.pc_monitoring_fingerprint'));
 assert.ok(sql.includes("new.stage='reviewed' AND NOT EXISTS"));
 assert.ok(sql.includes('new.actor_id=auth.uid()'));
 assert.ok(app.includes("if(b.dataset.monitorSign)"));
 assert.ok(app.includes("if(b.id==='print-monitoring')"));
 assert.ok(app.includes("monitoringApprovalStage('prepared')"));
 assert.ok(app.includes("monitoringApprovalStage('reviewed')"));
 assert.ok(app.includes("M.monitorDigest=await store.rpc('pc_monitoring_fingerprint'"));
 assert.ok(app.includes('BELUM LENGKAP PERSETUJUAN DIGITAL'));
});

test('Monitoring print only renders 7 transaction fields and official summary/signers outside table',()=>{
 const start=app.indexOf('function printMonitoring(){'),end=app.indexOf('function printCash(c){',start);
 const fn=app.slice(start,end);
 assert.ok(fn.includes('monitoringPrintLedger('));
 assert.ok(fn.includes('MONITORING_PRINT_COLUMNS.map('));
 assert.ok(fn.includes("colspan=\"7\""));
 assert.ok(fn.includes('rp(rec.bookBalance)'));
 assert.ok(fn.includes('signatureColumns('));
 assert.ok(!fn.includes('Nomor Bukti'));
 assert.ok(!fn.includes('Link Bukti'));
 assert.ok(!fn.includes("function recap("));
});
