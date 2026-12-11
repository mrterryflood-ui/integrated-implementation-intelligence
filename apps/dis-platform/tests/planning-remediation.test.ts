import test from 'node:test';import assert from 'node:assert/strict';
import {PLANNING_SCHEMA,PLANNING_SECTIONS,normalizeReport,reportText,reportFromText,planDigest,approvalStatus,EMPTY_GOVERNANCE,reconciliationInput,logicModelGaps,nonStateShare} from '../lib/planning-contract';
import {documentCapacity,checkReservation,MiB,GiB,documentType,safeFilename} from '../lib/document-capacity';
import {needsTexasWorkforce,workforceReadiness,texasWorkforceEvidence,TEXAS_WORKFORCE_ROUTES} from '../lib/texas-workforce';
const report=()=>normalizeReport({schemaVersion:PLANNING_SCHEMA,title:'Independent proposal',sections:Object.fromEntries(PLANNING_SECTIONS.map(([key])=>[key,'UNKNOWN']))});
test('canonical editable template round-trips without section loss',()=>assert.deepEqual(reportFromText(reportText(report())),report()));
test('unknown or duplicate section identifiers fail visibly',()=>{assert.throws(()=>normalizeReport({...report(),sections:{...report().sections,invented:'x'}}));assert.throws(()=>reportFromText(reportText(report()).replace('[DIS_END]','[DIS_FIELD:scope]\nx\n[DIS_END]')));});
test('administration confers no organizational decision authority',()=>assert.equal(approvalStatus(EMPTY_GOVERNANCE,report(),[]).state,'GOVERNANCE_REQUIRED'));
test('approval needs exact plan, current policy and unique authorized people',()=>{const r=report(),g={version:1,authoritySource:'Chapter-adopted decision policy',decisionBody:'Authorized committee',approverSubjects:['a','b'],quorum:2,confirmedAt:'2026-11-02T12:00:00Z'};const ballot={subject:'a',planDigest:planDigest(r),governanceVersion:1,decision:'approve' as const,recordedAt:'2026-11-02T13:00:00Z'};assert.equal(approvalStatus(g,r,[ballot,ballot]).state,'PENDING');assert.equal(approvalStatus(g,r,[ballot,{...ballot,subject:'admin'}]).state,'PENDING');assert.equal(approvalStatus(g,r,[ballot,{...ballot,subject:'b'}]).state,'APPROVED');assert.equal(approvalStatus(g,{...r,title:'Changed'},[ballot,{...ballot,subject:'b'}]).state,'PENDING');});
test('later withdrawal supersedes an earlier approval',()=>{const r=report(),g={version:1,authoritySource:'Policy',decisionBody:'Board',approverSubjects:['a'],quorum:1,confirmedAt:'2026-11-02T12:00:00Z'};assert.equal(approvalStatus(g,r,[{subject:'a',planDigest:planDigest(r),governanceVersion:1,decision:'approve',recordedAt:'2026-11-02T13:00:00Z'},{subject:'a',planDigest:planDigest(r),governanceVersion:1,decision:'reject',recordedAt:'2026-11-02T14:00:00Z'}]).state,'PENDING');});
test('private reports and duplicate perspectives cannot enter reconciliation',()=>{const x={id:'a',revision:1,authorLabel:'Member',visibility:'private' as const,report:report()};assert.throws(()=>reconciliationInput([x]));const y={...x,visibility:'submitted' as const};assert.throws(()=>reconciliationInput([y,y]));assert.equal(reconciliationInput([y]).chatIncluded,false);});
test('different recommendations are preserved rather than averaged',()=>{const a=report(),b=report();b.sections.recommendation='Alternative';const x=reconciliationInput([{id:'a',revision:1,authorLabel:'A',visibility:'submitted',report:a},{id:'b',revision:1,authorLabel:'B',visibility:'submitted',report:b}]);assert.equal(x.sections.find(x=>x.id==='recommendation')?.requiresDiscussion,true);assert.equal(x.mode,'COMPARISON_NOT_CONSENSUS');});
test('logic model missing mechanisms and context remain explicit',()=>{assert.ok(logicModelGaps({context:'Austin',mechanisms:'UNKNOWN'}).includes('mechanisms'));assert.ok(!logicModelGaps({context:'Austin'}).includes('context'));});
test('forty percent is a share of total cost, not of grant',()=>{const x=nonStateShare(60000);assert.equal(x.totalCost,100000);assert.equal(x.nonStateFunding,40000);assert.throws(()=>nonStateShare(-1));assert.throws(()=>nonStateShare(1,1));});
test('storage policy separates file capacity from total workspace usage',()=>{const c=documentCapacity();assert.equal(c.fileBytes,250*MiB);assert.equal(c.workspaceBytes,25*GiB);assert.doesNotThrow(()=>checkReservation(100*MiB,2*GiB,0));assert.throws(()=>checkReservation(251*MiB,0,0));assert.throws(()=>checkReservation(100*MiB,25*GiB,0));assert.throws(()=>documentCapacity({DIS_MAX_FILE_BYTES:'NaN'}));});
test('macro-enabled and executable uploads are blocked',()=>{assert.throws(()=>documentType('payload.docm'));assert.throws(()=>documentType('payload.exe'));assert.equal(documentType('Working.DOCX'),'application/vnd.openxmlformats-officedocument.wordprocessingml.document');assert.ok(!safeFilename('../a\\b.txt').includes('/'));});
test('Texas workforce is anticipated from a Texas organizational funding question',()=>{assert.equal(needsTexasWorkforce('Austin nonprofit needs funding for parent and youth training'),true);assert.equal(needsTexasWorkforce('general astronomy question'),false);});
test('a nonprofit label does not certify workforce grant eligibility',()=>{const x=workforceReadiness('LSWF',{});assert.equal(x.qualification,'NOT_CERTIFIED');assert.ok(x.gaps.some(g=>g.includes('Third-party')));assert.ok(x.gaps.some(g=>g.includes('40%')));assert.ok(workforceReadiness('SDF',{}).gaps.some(g=>g.includes('partnership')));});
test('source access failure remains visible; no fabricated successful evidence',async()=>{const x=await texasWorkforceEvidence(async()=>new Response('blocked',{status:403}) as any);assert.equal(x.records.length,0);assert.equal(x.errors.length,TEXAS_WORKFORCE_ROUTES.length);});
test('retrieved public source passages retain hashes and uncertainty',async()=>{const html='<html>third-party 40 percent high demand only in partnership Sec. 303.003. JET grants TWC will release the 2027 application period for the Texas Talent Connection Sec. 309.002. support services low-income</html>';const x=await texasWorkforceEvidence(async()=>new Response(html,{headers:{'content-type':'text/html'}}) as any);assert.equal(x.records.length,5);assert.ok(x.receipts.every(r=>/^[a-f0-9]{64}$/.test(r.sha256)));assert.ok(x.records.every(r=>r.eligibilityStatus==='UNVERIFIED'));});

test('script and style content cannot satisfy workforce source terms through unusual closing tags or EOF',async()=>{
 const terms=TEXAS_WORKFORCE_ROUTES.flatMap(route=>route.terms).join(' ');
 for(const tag of ['script','style'])for(const close of [`</${tag} >`,`</${tag.toUpperCase()}\n>`,`</${tag} data-note=\"> not visible\">`,`</${tag}/>`, '', `</${tag}-not-an-end-tag>`]){
  const html=`<html><p>Ordinary page without program evidence.</p><${tag} data-note=\">\">${terms}${close}</html>`;
  const result=await texasWorkforceEvidence(async()=>new Response(html,{headers:{'content-type':'text/html'}}));
  assert.equal(result.records.length,0,tag+' '+close);assert.equal(result.receipts.length,0);assert.equal(result.errors.length,TEXAS_WORKFORCE_ROUTES.length);
 }
 const malformed=await texasWorkforceEvidence(async()=>new Response('<script data-note="unterminated>'+terms,{headers:{'content-type':'text/html'}}));
 assert.equal(malformed.records.length,0);assert.ok(malformed.errors.every(error=>error.includes('Malformed script or style block')));
});

test('visible workforce text survives omission while script and style markers never enter source receipts',async()=>{
 const terms=TEXAS_WORKFORCE_ROUTES.flatMap(route=>route.terms).join(' '),hidden='SYNTHETIC_HIDDEN_EXECUTABLE_CONTENT';
 const html=`<html><script data-edge=\">\">${hidden}</script > <style>${hidden}</style data-note=\">\"> <p>${terms}</p></html>`;
 const result=await texasWorkforceEvidence(async()=>new Response(html,{headers:{'content-type':'text/html'}}));
 assert.equal(result.records.length,5);assert.equal(result.errors.length,0);
 assert.ok(result.receipts.every(receipt=>receipt.passages.every(passage=>!passage.includes(hidden))));
 assert.deepEqual(result.records.filter(record=>record.kind==='REGULATION').map(record=>record.id),['TX-LSWF','TX-SDF','TX-SSF']);
 assert.deepEqual(result.records.filter(record=>record.kind==='TECHNICAL_REPORT').map(record=>record.id),['TX-JET','TX-TTC']);
});
