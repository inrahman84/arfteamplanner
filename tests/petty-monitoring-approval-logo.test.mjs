import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync(new URL('../public/petty-cash.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../public/petty-cash.css',import.meta.url),'utf8');
const monitor=app.slice(app.indexOf('function monitoring(l){'),app.indexOf('function refunds(l){'));
const printMonitor=app.slice(app.indexOf('function printMonitoring(){'),app.indexOf('function printCash(c){'));
const printCount=app.slice(app.indexOf('function printCash(c){'),app.indexOf('function render(){'));

test('Approval Cetak Monitoring is a persistent visible action independent of logged-in role',()=>{
 assert.ok(monitor.includes('id="pc-monitor-approval-toggle"'));
 assert.ok(monitor.includes('Approval Cetak Monitoring Dana Kas'));
 assert.ok(monitor.includes('aria-expanded="'+String(M.monitorApprovalExpanded)'));
 assert.ok(monitor.includes('id="pc-monitor-approval-details"'));
 assert.ok(monitor.includes('pc-monitor-approval-details'));
 assert.ok(app.includes("if(b.id==='pc-monitor-approval-toggle')"));
 assert.ok(app.includes("M.monitorApprovalExpanded=!M.monitorApprovalExpanded;render();"));
});

test('Monitoring print is enabled only after both authenticated approval stages',()=>{
 assert.ok(monitor.includes('const canPrint=ready&&!!prepared&&!!reviewed;'));
 assert.ok(monitor.includes("id=\"print-monitoring\""));
 assert.ok(monitor.includes("canPrint?'':'disabled aria-disabled=\"true\""));
 assert.ok(monitor.includes("data-monitor-sign=\"prepared\""));
 assert.ok(monitor.includes("data-monitor-sign=\"reviewed\""));
 assert.ok(monitor.includes('canPrepare=ready&&!prepared&&actor()===roles.prepared_id'));
 assert.ok(monitor.includes('canReview=ready&&!!prepared&&!reviewed&&actor()===roles.reviewed_id'));
 assert.ok(app.includes("if(b.id==='print-monitoring')"));
 assert.ok(app.includes("!monitoringApprovalStage('prepared')||!monitoringApprovalStage('reviewed')"));
 assert.ok(app.includes("await refreshMonitorSignoffs();"));
});

test('Monitoring has transparent stage labels and offline third signer without app credentials',()=>{
 for(const stage of ['Disusun Oleh','Diperiksa Oleh','Disetujui Oleh'])assert.ok(monitor.includes(stage));
 assert.ok(monitor.includes('Digitally')===false||monitor.includes('Digital Approved'));
 assert.ok(monitor.includes('Ditandatangani secara manual pada dokumen'));
 assert.ok(monitor.includes('Atur Petugas Approval'));
 assert.ok(monitor.includes('0/2 Disetujui'));
 assert.ok(monitor.includes('2/2 Disetujui'));
});

test('Printed Monitoring and Cash Opname reuse identical inlined Abdul Rasyid Foundation logo',()=>{
 assert.match(app,/const ARF_PRINT_LOGO_SRC='data:image\/png;base64,[A-Za-z0-9+/=]+'/);
 const inlineReferences=(app.match(/<img class="arf-print-logo" src="'\+ARF_PRINT_LOGO_SRC\+'" alt="Abdul Rasyid Foundation">/g)||[]);
 assert.equal(inlineReferences.length,2,'Both print formats must reuse the SAME ARF artwork');
 assert.ok(printMonitor.includes("ARF_PRINT_LOGO_SRC"));
 assert.ok(printCount.includes("ARF_PRINT_LOGO_SRC"));
 assert.ok(!printMonitor.includes('src="/petty-cash-icon.svg"'));
 assert.ok(!printMonitor.includes('alt="Petty Cash Management"'));
});

test('Approval workflow stays compact and usable on desktop and mobile',()=>{
 assert.ok(css.includes('.pc-monitoring-approval-top{display:grid;'));
 assert.ok(css.includes('.pc-monitoring-approval #pc-monitor-approval-details[hidden]{display:none!important}'));
 assert.ok(css.includes('.pc-print-monitor-button:disabled'));
 assert.ok(css.includes('@media(max-width:700px){.pc-monitoring-approval-top{grid-template-columns:1fr}'));
});
