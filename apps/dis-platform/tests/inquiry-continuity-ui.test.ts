/** Synthetic data/component checks. Browser, authentication and human acceptance are separate. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {Children,createElement,isValidElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
import ts from 'typescript';
import {INQUIRY_EXAMPLES,type InquiryExample} from '../lib/inquiry-examples';
import {inquiryExampleConsultation} from '../lib/inquiry-example-consultation';
import {preserveDraftExportArtifacts} from '../lib/consultation-export-artifacts';
import {buildConsultationPlanningSnapshot,validateConsultationPlanningSnapshot,consultationPlanningReport,consultationPlanningSections,type SavedConsultationRow} from '../lib/consultation-planning-handoff';
import {buildPanoramaInquirySnapshot,type InquiryTransfer} from '../lib/panorama-inquiry-transfer';
import RetainedInquiry,{retainedInquirySharingKey,retainedInquirySharingInput} from '../app/planning/retained-inquiry';
import SavedSourcePlanningHandoff from '../app/planning/saved-source-handoff';
import InquiryImport from '../app/planning/inquiry-import';

const ids={session:'10000000-0000-4000-8000-000000000001',workspace:'40000000-0000-4000-8000-000000000001',organization:'20000000-0000-4000-8000-000000000001',draft:'30000000-0000-4000-8000-000000000001',request:'50000000-0000-4000-8000-000000000001'};
function savedExample(example:InquiryExample){
 const next=inquiryExampleConsultation(example);
 // The actual consultation PATCH route applies this document normalizer.
 const savedDocuments=preserveDraftExportArtifacts(next.pkg,next.pkg.documents).documents;
 const row:SavedConsultationRow={id:ids.session,workspace_id:ids.workspace,version:3,title:example.title,intake:{...next.intake,mode:'general'},research:{...next.intelligence,designTheme:'midnight',mode:'general',stakeholderNotes:'',parallax:null,ecosystemContext:null},artifacts:savedDocuments,slides:next.pkg.slides,review_status:'DRAFT'};
 return {next,row,snapshot:buildConsultationPlanningSnapshot(row)};
}
const status=(wanted:number)=>(error:unknown)=>typeof error==='object'&&error!==null&&(error as {status?:number}).status===wanted;
const unescape=(value:string)=>value.replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');

test('every published example survives current save-document normalization and retained planning/export sections',()=>{
 for(const example of INQUIRY_EXAMPLES){
  const {next,row,snapshot}=savedExample(example);
  assert.equal(next.intake.mission,example.question);
  assert.equal(next.intelligence.retrievedAt,'Not retrieved live');
  assert.equal(next.intelligence.coverage.liveSearch,'NOT_RUN');
  assert.equal(next.intelligence.coverage.localStudy,'NOT_RUN');
  const original=next.pkg.documents.find(d=>d.id==='published-investigation-example')!;
  const retained=snapshot.artifacts.find(d=>d.id==='published-investigation-example')!;
  assert.equal(retained.body,original.body,'The full brief is retained, including parts absent from the small planning summary');
  assert.equal(retained.title,original.title);assert.equal(retained.validation,'DRAFT');
  assert.match(String(retained.note),/not independent evidence verification/);
  const records=snapshot.research.records as typeof next.intelligence.records;
  for(const source of example.sources){
   const record=records.find(r=>r.id===source.id)!;
   assert.equal(record.url,source.url);assert.equal(record.title,source.title);assert.equal(record.sourceStatus,'DISCOVERY_ONLY');
   assert.ok(record.summary?.includes(source.citation));assert.ok(record.summary?.includes(source.reviewDepth));
   assert.ok(String(retained.body).includes(source.url));assert.ok(String(retained.body).includes(source.doi));
  }
  for(const finding of example.evidence){
   const source=records.find(r=>r.id===finding.sourceId)!;
   assert.ok(source.summary?.includes(finding.finding));assert.ok(source.summary?.includes(finding.limitations));
   assert.ok(String(retained.body).includes(finding.finding));assert.ok(String(retained.body).includes(finding.limitations));
  }
  for(const limit of example.limitations)assert.ok(String(retained.body).includes(limit));
  for(const choice of example.userChoices)for(const option of choice.options)assert.ok(String(retained.body).includes(option));
  for(const responsibility of example.sustainment)assert.ok(String(retained.body).includes(responsibility.action));
  assert.equal(snapshot.claimState,'RECORDED_NOT_INDEPENDENTLY_VERIFIED');
  assert.equal(snapshot.interventionAuthorized,false);assert.equal(snapshot.externalCommunicationAuthorized,false);
  assert.deepEqual(validateConsultationPlanningSnapshot(JSON.parse(JSON.stringify(snapshot))),snapshot);
  const plan=consultationPlanningReport(snapshot);assert.equal(plan.sections.question,example.question);assert.equal(plan.sections.recommendation,'UNKNOWN');
  const sections=consultationPlanningSections(snapshot);
  assert.deepEqual(JSON.parse(sections.find(section=>section.title==='Full retained consultation snapshot (JSON)')!.text),snapshot);
  assert.ok(Buffer.byteLength(JSON.stringify(row),'utf8')<240_000,'Each current example fits the existing save request boundary');
  assert.ok(JSON.stringify(row.research).length<65_000,'Each current source set fits the research field boundary');
 }
});

test('clinical and navigation counterevidence keep their denominators, time points and study-design limits after transfer',()=>{
 const oral=savedExample(INQUIRY_EXAMPLES.find(e=>e.id==='oral_health_glycemic')!);
 const oralBody=String(oral.snapshot.artifacts.find(d=>d.id==='published-investigation-example')!.body);
 assert.match(oralBody,/−0\.30/);assert.match(oralBody,/−0\.05/);assert.match(oralBody,/included in/);assert.match(oralBody,/six.month|6.month/i);
 const navigation=savedExample(INQUIRY_EXAMPLES.find(e=>e.id==='whole_life_navigation')!);
 const body=String(navigation.snapshot.artifacts.find(d=>d.id==='published-investigation-example')!.body);
 for(const quantity of ['1,224','461','400','37.7%','32.7%','86.8%'])assert.ok(body.includes(quantity));
 assert.match(body,/resolved OR resolution in progress/);assert.match(body,/not.*head.to.head/i);assert.match(body,/not.*equivalence/i);
 assert.ok(body.includes('30–31%'),'Both reported percentages remain visible');
 assert.match(body,/Abstract and main text differ/);
 const school=savedExample(INQUIRY_EXAMPLES.find(e=>e.id==='school_policy_learning')!);
 const schoolBody=String(school.snapshot.artifacts.find(d=>d.id==='published-investigation-example')!.body);
 assert.match(schoolBody,/scheduled/);assert.match(schoolBody,/noninferiority/i);assert.match(schoolBody,/not.*unique|not.*deduplicated/i);
 assert.match(schoolBody,/93\.4%/);assert.match(schoolBody,/interval-based rule does not demonstrate noninferiority/);
 assert.match(schoolBody,/10\.1186\/s12966-025-01776-x/);assert.match(schoolBody,/accelerometer-measured increase of 3\.0 minutes/);
 assert.doesNotMatch(schoolBody,/96%|Not established: Actual learner activity/);
});

test('retained consultation is detached from later edits and rejects content or authority tampering',()=>{
 const {row,snapshot}=savedExample(INQUIRY_EXAMPLES[0]);
 const original=structuredClone(snapshot);
 (row.artifacts as Array<{body:string}>)[0].body='A later local edit';
 assert.deepEqual(snapshot,original);
 for(const mutate of [
  (s:any)=>{s.artifacts[0].body+=' Unrecorded change';},
  (s:any)=>{s.source.sessionVersion++;},
  (s:any)=>{s.reviewStatus='APPROVED';},
  (s:any)=>{s.interventionAuthorized=true;},
  (s:any)=>{s.source.extra='Unrecognized origin';},
  (s:any)=>{s.scientificallyVerified=true;},
 ]){const changed=structuredClone(snapshot);mutate(changed);assert.throws(()=>validateConsultationPlanningSnapshot(changed),status(409));}
});

test('invalid and excessive consultation content fails closed without a shortened copy',()=>{
 const {row}=savedExample(INQUIRY_EXAMPLES[0]);
 assert.throws(()=>buildConsultationPlanningSnapshot({...row,version:0}),status(400));
 assert.throws(()=>buildConsultationPlanningSnapshot({...row,id:'not-a-session'}),status(400));
 assert.throws(()=>buildConsultationPlanningSnapshot({...row,research:{result:Infinity}}),status(400));
 assert.throws(()=>buildConsultationPlanningSnapshot({...row,intake:{mission:'short'}}),status(400));
 const excessive={...row,research:{original:'é'.repeat(300_001)}};
 assert.throws(()=>buildConsultationPlanningSnapshot(excessive),status(413));
 assert.equal(excessive.research.original.length,300_001);
 const deep:any={};let cursor=deep;for(let i=0;i<50;i++){cursor.next={};cursor=cursor.next;}
 assert.throws(()=>buildConsultationPlanningSnapshot({...row,research:deep}),status(413));
});

test('retained-source view contains complete parseable originals and explicit evidence/authority limits',async()=>{
 const consultationSnapshot=savedExample(INQUIRY_EXAMPLES[1]).snapshot;
 const bundle=JSON.parse(readFileSync('tests/fixtures/bsl-panorama-inquiry-v1.json','utf8')) as InquiryTransfer;
 const panoramaInquiry=await buildPanoramaInquirySnapshot(bundle,{requestId:ids.request,organizationId:ids.organization,receivedBy:'synthetic-investigator'});
 const html=renderToStaticMarkup(createElement(RetainedInquiry,{record:{id:ids.draft,version:1,body:{panoramaInquiry,consultationSnapshot}}}));
 const originals=[...html.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)].map(match=>JSON.parse(unescape(match[1])));
 assert.equal(originals.length,2);assert.deepEqual(originals[0],bundle);assert.deepEqual(originals[1],consultationSnapshot);
 assert.match(html,/Neither this copy nor its fingerprint establishes scientific validity or permission to intervene/);
 assert.match(html,/fixed source copy/);assert.equal(renderToStaticMarkup(createElement(RetainedInquiry,{record:{body:{}}})), '');
});

test('sharing confirmation keys bind saved identity, version and source bytes without granting further authority',async()=>{
 const consultationSnapshot=savedExample(INQUIRY_EXAMPLES[2]).snapshot;
 const record={id:ids.draft,version:2,body:{consultationSnapshot}};
 const key=retainedInquirySharingKey(record);
 for(const variant of [{...record,id:ids.session},{...record,version:3},{...record,body:{consultationSnapshot:{...consultationSnapshot,sourceDigest:'f'.repeat(64)}}}])assert.notEqual(retainedInquirySharingKey(variant),key);
 assert.deepEqual(retainedInquirySharingInput(record),{confirmedConsultationSharing:true,confirmedConsultationSha256:consultationSnapshot.sourceDigest});
 const bundle=JSON.parse(readFileSync('tests/fixtures/bsl-panorama-inquiry-v1.json','utf8')) as InquiryTransfer;
 const panoramaInquiry=await buildPanoramaInquirySnapshot(bundle,{requestId:ids.request,organizationId:ids.organization,receivedBy:'synthetic-investigator'});
 assert.deepEqual(retainedInquirySharingInput({body:{panoramaInquiry}}),{confirmedInquirySharing:true,confirmedInquirySha256:panoramaInquiry.custody.bundleSha256});
 assert.equal(retainedInquirySharingKey({body:{}}),'');assert.deepEqual(retainedInquirySharingInput({body:{}}),{});
});

test('handoff/import first render offers review actions without preconfirmed sharing or a success receipt',()=>{
 const handoff=renderToStaticMarkup(createElement(SavedSourcePlanningHandoff,{kind:'consultation',sourceId:ids.session,sourceVersion:3,sourceTitle:'Synthetic saved question'}));
 assert.match(handoff,/Choose a planning workspace/);assert.match(handoff,/saved consultation version 3/);assert.match(handoff,/Save any current edits first/);
 assert.doesNotMatch(handoff,/checked=|Private draft saved|Download Word/);
 const importer=renderToStaticMarkup(createElement(InquiryImport,{organizationId:ids.organization,organizationName:'Synthetic organization',onImported:()=>{throw Error('Render must not import');}}));
 assert.match(importer,/type="file"/);assert.match(importer,/Inquiry JSON file/);assert.match(importer,/Saving is separate from sharing/);
 assert.doesNotMatch(importer,/checked=|Private copy saved|Create private inquiry draft/);
});

test('the actual project-title control allows naming a new consultation and preserves a saved server title',()=>{
 // Bundle only the actual exported control. Unrelated studio CSS is irrelevant
 // to this DOM/handler contract; the browser fixture checks the complete studio.
 const bundled=buildSync({stdin:{contents:"export {ConsultationProjectTitle} from './app/consultation-studio';",resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',jsx:'automatic',loader:{'.css':'empty','.module.css':'empty'}});
 const module={exports:{} as any};new Function('module','exports','require',bundled.outputFiles[0].text)(module,module.exports,createRequire(import.meta.url));
 const Title=module.exports.ConsultationProjectTitle;
 const changes:string[]=[];
 const inputIn=(element:any):any=>{
  if(!isValidElement(element))return undefined;
  if(element.type==='input')return element;
  return Children.toArray((element.props as any).children).map(inputIn).find(Boolean);
 };
 const draft=Title({value:'New investigation',saved:false,onChange:(value:string)=>changes.push(value)});
 assert.equal(inputIn(draft).props.readOnly,false);inputIn(draft).props.onChange({target:{value:'Chosen new title'}});assert.deepEqual(changes,['Chosen new title']);
 const saved=Title({value:'Actual server-returned title',saved:true,onChange:(value:string)=>changes.push(value)});
 const input=inputIn(saved);assert.equal(input.props.value,'Actual server-returned title');assert.equal(input.props.readOnly,true);
 input.props.onChange({target:{value:'Unpersisted replacement'}});assert.deepEqual(changes,['Chosen new title'],'A saved-title change is ignored even if an input event is supplied');
 const html=renderToStaticMarkup(saved);assert.match(html,/readOnly=""/);assert.match(html,/This is the saved project title/);assert.match(html,/Start a new consultation to choose a different title/);
 const handoff=renderToStaticMarkup(createElement(SavedSourcePlanningHandoff,{kind:'consultation',sourceId:ids.session,sourceVersion:3,sourceTitle:input.props.value}));
 assert.ok(handoff.includes('Actual server-returned title'));assert.ok(!handoff.includes('Unpersisted replacement'));
});

test('all actual intake fields name their visible prompt explicitly when retained textarea content is present',()=>{
 const source=ts.createSourceFile('consultation-studio.tsx',readFileSync('app/consultation-studio.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 let field:ts.JsxElement|undefined,labels:ts.Expression|undefined;
 const visit=(node:ts.Node)=>{
  if(ts.isVariableDeclaration(node)&&node.name.getText(source)==='label')labels=node.initializer;
  if(ts.isJsxElement(node)&&node.openingElement.tagName.getText(source)==='label'&&node.openingElement.attributes.getText(source).includes('htmlFor={"ci-"+k}'))field=node;
  ts.forEachChild(node,visit);
 };visit(source);assert.ok(field);assert.ok(labels);
 // Execute the actual mapped JSX subtree with a retained value, without mounting
 // the unrelated studio services. The unchanged exact-name browser check remains.
 const program='const label='+labels.getText(source)+';module.exports={labels:label,render:(k,value)=>{const i=0,intake={[k]:value},update=()=>{};return ('+field.getText(source)+');}};';
 const compiled=ts.transpileModule(program,{fileName:'actual-intake-field.tsx',compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText;
 const module={exports:{} as any};new Function('module','exports','require',compiled)(module,module.exports,createRequire(import.meta.url));
 const subject=module.exports;assert.equal(Object.keys(subject.labels).length,9);
 for(const key of Object.keys(subject.labels)){
  const retained='SYNTHETIC retained answer: '+key;
  const actual=subject.render(key,retained),[prompt,textarea]=Children.toArray(actual.props.children) as any[];
  assert.equal(prompt.props.children,subject.labels[key]);assert.equal(textarea.props.value,retained);
  assert.equal(actual.props.htmlFor,textarea.props.id);assert.equal(textarea.props['aria-labelledby'],prompt.props.id);
  assert.ok(prompt.props.id,'The name must refer to visible prompt text, not the wrapping label containing the answer');
  assert.notEqual(prompt.props.id,textarea.props.id);
 }
 assert.equal(subject.labels.mission,'What problem or opportunity brought you here?');
});
