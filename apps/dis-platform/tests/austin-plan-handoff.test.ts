import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileAustinSave,claimAustinPreparation,isAustinPrivateReceipt,austinHandoffChoices,austinPlanReport,readAustinPlan,writeAustinPlan,discardAustinPlan,AUSTIN_PLAN_PREFIX,AUSTIN_PLAN_TTL} from '../lib/austin-plan-handoff';
import {planningReturnPath} from '../lib/planning-navigation';
const nonce='6fbb0b34-45ab-49de-a89f-a09531db7e44';
function storage(){const data=new Map<string,string>();return {get length(){return data.size;},key:(i:number)=>[...data.keys()][i]??null,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}}}
test('Austin plan carries only selected enumerated needs and reported statuses, and maps to existing private draft sections',()=>{
 const choices=austinHandoffChoices(['Transportation','Childcare and education'],{Transportation:'barrier','Childcare and education':'waiting','Housing stability':'self-confirmed'});
 const store=storage();writeAustinPlan(store,nonce,choices,1000);const saved=readAustinPlan(store,nonce,2000);assert.deepEqual(saved?.choices,choices);
 assert.ok(!JSON.stringify(saved).includes('Housing stability'));
 const report=austinPlanReport(saved!.choices);
 assert.match(report.sections.gaps,/Transportation — Encountered a barrier/);
 assert.match(report.sections.gaps,/Childcare and education — Waiting for a response/);
 assert.match(report.sections.implementation,/operating hours/);assert.match(report.sections.measures,/actual service delivery/);
 assert.match(report.sections.scope,/not verified eligibility or service delivery/);
 assert.equal(report.sections.recommendation,'');
 discardAustinPlan(store,nonce);assert.equal(readAustinPlan(store,nonce,2000),null);
});
test('expired and malformed preparations are removed; extra data and duplicate choices are refused',()=>{
 const store=storage();const choices=austinHandoffChoices(['Transportation'],{Transportation:'waiting'});
 writeAustinPlan(store,nonce,choices,1000);assert.equal(readAustinPlan(store,nonce,1000+AUSTIN_PLAN_TTL),null);assert.equal(store.length,0);
 assert.throws(()=>austinHandoffChoices(['Transportation','Transportation'],{}));
 assert.throws(()=>austinHandoffChoices(['Transportation'],{Transportation:'provider approved'}));
 assert.throws(()=>austinHandoffChoices(['Unrecognized need'],{}));
 writeAustinPlan(store,nonce,choices,2000);
 const key=AUSTIN_PLAN_PREFIX+nonce;const payload=JSON.parse(store.getItem(key)!);payload.choices[0].privateNote='must not enter draft';
 store.setItem(key,JSON.stringify(payload));assert.equal(readAustinPlan(store,nonce,3000),null);assert.equal(store.length,0);
});
test('sign-in return preserves only an opaque Austin reference and no private choices',()=>{
 assert.equal(planningReturnPath({view:'plans',austinDraft:nonce,priorities:'Transportation',progress:'barrier'}),'/planning?view=plans&austinDraft='+nonce);
 assert.equal(planningReturnPath({view:'plans',austinDraft:'https://example.com/redirect'}),'/planning?view=plans');
 assert.equal(planningReturnPath({view:'connections',austinDraft:nonce}),'/planning?view=connections');
});

test('check-ins are optional per need, bounded and separate from completion',()=>{
 const check={timing:'This week',barrier:'No reply yet',hasNextStep:true} as const;
 const store=storage();
 const choices=austinHandoffChoices(['Transportation','Housing stability'],{Transportation:'waiting'},{Transportation:check,'Financial security':check});
 writeAustinPlan(store,nonce,choices,1000);
 const saved=readAustinPlan(store,nonce,2000)!;
 assert.deepEqual(saved.choices,[{priority:'Transportation',status:'waiting',check},{priority:'Housing stability',status:'exploring'}]);
 const report=austinPlanReport(saved.choices);
 assert.match(report.sections.gaps,/This week · No reply yet · I have a next step/);
 assert.match(report.sections.questions,/Is this timing still right/);
 assert.doesNotMatch(report.sections.gaps,/Self-reported addressed/);
 const key=AUSTIN_PLAN_PREFIX+nonce;
 for(const invalid of [{...check,timing:'home address'},{...check,barrier:'custom'},{...check,hasNextStep:'yes'},{...check,note:'private'},null]){
  store.setItem(key,JSON.stringify({...saved,choices:[{...choices[0],check:invalid}]}));
  assert.equal(readAustinPlan(store,nonce,2000),null);
  assert.equal(store.length,0);
 }
});

test('a separate tab does not retrieve prepared choices and a download is not a transfer consent',()=>{
 const original=storage(),separate=storage();
 const choices=austinHandoffChoices(['Transportation'],{Transportation:'waiting'});
 writeAustinPlan(original,nonce,choices,1000);
 assert.equal(readAustinPlan(separate,nonce,2000),null);
 const saved=readAustinPlan(original,nonce,2000);
 assert.ok(saved);
 assert.equal(Object.hasOwn(saved,'externalConsent'),false);
 assert.equal(Object.hasOwn(saved,'transferConsent'),false);
 assert.deepEqual(saved.choices,choices);
 assert.equal(readAustinPlan(original,nonce,1000+AUSTIN_PLAN_TTL),null);
});

test('a failed or interrupted Austin save preserves the original tab preparation only for its first signed-in account',async()=>{
 const store=storage(),now=Date.now();
 const choices=austinHandoffChoices(['Transportation'],{Transportation:'barrier'});
 writeAustinPlan(store,nonce,choices,now);
 const first=await claimAustinPreparation(store,nonce,'owner-one');
 assert.deepEqual(first?.choices,choices);
 assert.equal(first?.expiresAt,now+AUSTIN_PLAN_TTL);
 assert.equal(await claimAustinPreparation(store,nonce,'other-person'),null);
 assert.equal(await claimAustinPreparation(store,nonce,''),null);
 assert.deepEqual(await claimAustinPreparation(store,nonce,'owner-one'),first);
 assert.equal(store.getItem(AUSTIN_PLAN_PREFIX+nonce+'.owner')?.includes('owner-one'),false);
 assert.equal(readAustinPlan(store,nonce,now+AUSTIN_PLAN_TTL),null);
 assert.equal(store.length,0);
});
test('only this person’s acknowledged private draft in this workspace can release the recovery copy',()=>{
 const receipt={id:'draft-id',version:1,owner_subject:'user',organization_id:'org',visibility:'private',kind:'draft'};
 const accepted=(row:unknown)=>isAustinPrivateReceipt(row,'user','org');
 assert.equal(accepted(receipt),true);
 for(const patch of [{id:''},{version:0},{owner_subject:'other'},{organization_id:'wrong'},{visibility:'organization'},{kind:'proposal'}]){
  assert.equal(accepted({...receipt,...patch}),false);
 }
 for(const missing of [null,undefined,{},'OK'])assert.equal(accepted(missing),false);
});

test('Austin interrupted save reconciles an exact new private draft and rejects ambiguous or mismatched records',async()=>{
 const store=storage(),subject='owner',org='workspace',report=austinPlanReport(austinHandoffChoices(['Transportation'],{}));
 const row={kind:'draft',visibility:'private',owner_subject:subject,title:report.title,id:'87ca45aa-32a4-42ed-928d-33ac69a83dd0',version:1,digest:'digest'};
 const saved={...row,organization_id:org,body:{report,baseBaselineId:null,baseReference:null,originalUploadId:null}};
 const records:typeof row[]=[];let role='contributor',record=saved;
 const read=async(url:string)=>url.includes('recordId=')?{record}:{organization:{id:org},me:{subject_id:subject,role},records,nextCursor:null};
 const check=(approve=false)=>reconcileAustinSave(store,nonce,subject,org,report,read,()=>approve);
 assert.equal(await check(),null);
 assert.ok(!store.getItem(AUSTIN_PLAN_PREFIX+nonce+'.pending')!.includes(report.title));
 await assert.rejects(check(),/Unable to reconcile/);
 assert.equal(await check(true),null);
 records.push(row);
 assert.equal(await check(),saved);
 role='viewer';await assert.rejects(check());role='contributor';
 record={...saved,owner_subject:'another'};await assert.rejects(check());
 record={...saved,body:{...saved.body,report:{...report,title:'Other'}}};await assert.rejects(check());
 record=saved;records.push({...row,id:'42ec45aa-32a4-42ed-928d-33ac69a83dd1'});await assert.rejects(check());
 await assert.rejects(reconcileAustinSave(store,nonce,subject,'other-org',report,read,()=>true));
 discardAustinPlan(store,nonce);assert.equal(store.length,0);
});
