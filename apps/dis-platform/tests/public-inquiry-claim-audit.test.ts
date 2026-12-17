import test from 'node:test';
import assert from 'node:assert/strict';
import {auditPublicAnswer,isPublicClaimAudit,PUBLIC_CLAIM_INSTRUCTIONS,type PublicClaimSource} from '../lib/public-inquiry-claim-audit';

const passage='The synthetic trial reported more completed referrals after the intervention, but did not measure long-term patient outcomes.';
const other='The synthetic comparison found no difference in completed referrals and reported substantial missing follow-up information.';
const sources:PublicClaimSource[]=[{id:'S1',url:'https://example.org/study-one',passages:[passage]},{id:'S2',url:'https://example.org/study-two',passages:[other]}];
const envelope=(blocks:unknown[])=>JSON.stringify({blocks});
const block=(text=passage,quote=passage,sourceId='S1',kind='answer')=>({kind,text,citations:[{sourceId,quote}]});

test('a quoted retained passage is checked without upgrading applicability or scientific truth',()=>{
 const result=auditPublicAnswer(envelope([block()]),sources);
 assert.equal(result.state,'PASSAGE_CHECKED_DRAFT');
 assert.equal(result.claimSupport,'NOT_INDEPENDENTLY_VERIFIED');
 assert.equal(result.claims[0].disposition,'QUOTED_PASSAGE');
 assert.equal(result.claims[0].citations[0].quote,passage);
 assert.match(result.renderedAnswer,/applicability not verified/);
 assert.deepEqual(result.citedIds,['S1']);
 assert.equal(isPublicClaimAudit(result),true);
});
test('a paraphrase remains visibly unverified even with a genuine supporting quotation',()=>{
 const result=auditPublicAnswer(envelope([block('This intervention will improve every patient outcome.',passage)]),sources);
 assert.equal(result.state,'PASSAGE_CHECKED_DRAFT');
 assert.equal(result.claims[0].disposition,'UNVERIFIED_INTERPRETATION');
 assert.match(result.renderedAnswer,/Unverified interpretation/);
 assert.equal(result.claimSupport,'NOT_INDEPENDENTLY_VERIFIED');
 assert.equal(isPublicClaimAudit(result),true);
});
test('existing identifiers do not admit an invented or unrelated quotation',()=>{
 const invented='This programme cures every cancer with no adverse effects.';
 const result=auditPublicAnswer(envelope([block(invented,invented)]),sources);
 assert.equal(result.state,'CLAIM_SUPPORT_REVIEW_REQUIRED');
 assert.equal(result.renderedAnswer,'');
 assert.equal(result.claims[0].text,'');
 assert.deepEqual(result.claims[0].reasons,['PASSAGE_NOT_FOUND']);
 assert.equal(JSON.stringify(result).includes(invented),false);
 assert.equal(isPublicClaimAudit(result),true);
});
test('an unsupported decisive claim is omitted while a separate supported claim remains qualified',()=>{
 const result=auditPublicAnswer(envelope([block(),block('The missing success rate is 100 percent.','A fabricated quotation about guaranteed results.')]),sources);
 assert.equal(result.state,'PASSAGE_CHECKED_DRAFT');
 assert.equal(result.omittedCount,1);
 assert.equal(result.claims[1].disposition,'WITHHELD');
 assert.equal(result.renderedAnswer.includes('100 percent'),false);
 assert.equal(isPublicClaimAudit(result),true);
});
test('unknown IDs and undeclared inline IDs cannot masquerade as accepted evidence',()=>{
 const unknown=auditPublicAnswer(envelope([block(),block('Another unsupported conclusion.','A fabricated source passage sufficient in length.','S99')]),sources);
 assert.equal(unknown.state,'CLAIM_SUPPORT_REVIEW_REQUIRED');
 assert.deepEqual(unknown.unknownIds,['S99']);
 assert.equal(unknown.renderedAnswer,'');
 const undeclared=auditPublicAnswer(envelope([block(passage+' [S2]')]),sources);
 assert.equal(undeclared.state,'CLAIM_SUPPORT_REVIEW_REQUIRED');
 assert.ok(undeclared.claims[0].reasons.includes('UNDECLARED_IDENTIFIER'));
});
test('a potential conflict needs distinct sources and remains unresolved',()=>{
 const valid=auditPublicAnswer(envelope([{kind:'conflict',text:'The two synthetic reports disagree about referral completion.',citations:[{sourceId:'S1',quote:passage},{sourceId:'S2',quote:other}]}]),sources);
 assert.equal(valid.claims[0].disposition,'UNRESOLVED_CONFLICT');
 assert.match(valid.renderedAnswer,/independent resolution required/);
 const invalid=auditPublicAnswer(envelope([block('There is a conflict.',passage,'S1','conflict')]),sources);
 assert.equal(invalid.renderedAnswer,'');
 assert.ok(invalid.claims[0].reasons.includes('CONFLICT_NEEDS_DISTINCT_SOURCES'));
 const sameUrl=auditPublicAnswer(envelope([{kind:'conflict',text:'Two directory records appear to disagree.',citations:[{sourceId:'S1',quote:passage},{sourceId:'S2',quote:other}]}]),[sources[0],{...sources[1],url:sources[0].url}]);
 assert.equal(sameUrl.state,'CLAIM_SUPPORT_REVIEW_REQUIRED');
});
test('proposals and model limitations are labeled, and alone cannot be a supported answer',()=>{
 const proposal={kind:'proposal',text:'Ask the participating service owner to agree a denominator before a pilot.',citations:[]};
 const limitation={kind:'limitation',text:'Local capacity and patient-valued outcomes remain unknown.',citations:[]};
 const alone=auditPublicAnswer(envelope([proposal,limitation]),sources);
 assert.equal(alone.state,'CLAIM_SUPPORT_REVIEW_REQUIRED');
 assert.equal(alone.renderedAnswer,'');
 const withEvidence=auditPublicAnswer(envelope([block(),proposal,limitation]),sources);
 assert.match(withEvidence.renderedAnswer,/Proposed action — confirm owner/);
 assert.match(withEvidence.renderedAnswer,/Limitation stated by the model/);
 assert.equal(withEvidence.claimSupport,'NOT_INDEPENDENTLY_VERIFIED');
});
test('whitespace normalization retains a real passage but never invents omitted text',()=>{
 const spacing=auditPublicAnswer(envelope([block(passage,passage.replace(/ /g,'\n '))]),sources);
 assert.equal(spacing.claims[0].citations[0].passageMatched,true);
 const omitted=auditPublicAnswer(envelope([block('An omitted result proves effectiveness.','An omitted result proves effectiveness.')]),[{...sources[0],passages:['The retained excerpt contains no effectiveness result.']}]);
 assert.equal(omitted.renderedAnswer,'');
});
test('legacy peer prose keeps its existing wire contract and cannot acquire verified support',()=>{
 const result=auditPublicAnswer('This programme might improve referral completion [S1].',{...sources} as any,{format:'legacy'});
 assert.equal(result.state,'FORMAT_REVIEW_REQUIRED');
 const valid=auditPublicAnswer('This programme might improve referral completion [S1].\n\nIt guarantees full recovery for everyone.',sources,{format:'legacy'});
 assert.equal(valid.state,'QUALIFIED_DRAFT');
 assert.equal(valid.omittedCount,1);
 assert.match(valid.renderedAnswer,/Unverified interpretation/);
 assert.equal(valid.renderedAnswer.includes('guarantees full recovery'),false);
 assert.equal(valid.claims[0].citations[0].passageMatched,false);
 assert.equal(valid.claimSupport,'NOT_INDEPENDENTLY_VERIFIED');
 assert.equal(isPublicClaimAudit(valid),true);
});
test('an exact legacy quotation can be matched but remains a source report',()=>{
 const result=auditPublicAnswer(passage+' [S1]',sources,{format:'legacy'});
 assert.equal(result.state,'PASSAGE_CHECKED_DRAFT');
 assert.match(result.renderedAnswer,/Quoted source passage — applicability not verified/);
});
test('legacy unknown references withhold the complete answer and uncited prose is not evidence',()=>{
 for(const body of ['A plausible claim that cites an invented record [S99].','A long claim with no citation to any retrieved source.']){
  const result=auditPublicAnswer(body,sources,{format:'legacy'});
  assert.equal(result.state,'CLAIM_SUPPORT_REVIEW_REQUIRED');
  assert.equal(result.renderedAnswer,'');
 }
});
test('untrusted structured responses fail closed on malformed kinds, fields and bounds',()=>{
 const invalid=[
  'Here is a draft that only mentions [S1].',
  JSON.stringify({blocks:[block()],verified:true}),
  envelope([{...block(),kind:'verified'}]),
  envelope([{...block(),authority:'approved'}]),
  envelope([{...block(),citations:[{sourceId:'S1',quote:passage,verified:true}]}]),
  envelope([{...block(),text:'x'.repeat(2001)}]),
  envelope([{...block(),citations:[{sourceId:'S1',quote:'x'.repeat(601)}]}]),
  envelope(Array.from({length:33},()=>block())),
  envelope([]),
  'x'.repeat(48001)
 ];
 for(const body of invalid){const result=auditPublicAnswer(body,sources);assert.equal(result.state,'FORMAT_REVIEW_REQUIRED');assert.equal(result.renderedAnswer,'');assert.equal(isPublicClaimAudit(result),true);}
});
test('ambiguous source identities, unsafe URLs and absent passages are rejected',()=>{
 const cases=[
  [sources[0],sources[0]],
  [{...sources[0],url:'javascript:alert(1)'}],
  [{...sources[0],url:'https://name:secret@example.org/'}],
  [{...sources[0],passages:[]}],
  [{...sources[0],passages:['']}],
 ];
 for(const input of cases)assert.equal(auditPublicAnswer(envelope([block()]),input).state,'FORMAT_REVIEW_REQUIRED');
});
test('display validation rejects changed text, inconsistent counts, bad quote fields and invented verification',()=>{
 const good=auditPublicAnswer(envelope([block()]),sources);
 const mutations=[
  {...good,renderedAnswer:'A replacement claim not in the audited blocks.'},
  {...good,omittedCount:1},
  {...good,claimSupport:'VERIFIED'},
  {...good,unknownIds:['S99']},
  {...good,citedIds:['S2']},
  {...good,claims:[{...good.claims[0],citations:[{sourceId:'S1',quote:[],passageMatched:true}]}]},
  {...good,claims:[{...good.claims[0],disposition:'WITHHELD'}]},
  {...good,claims:[]},
 ];
 for(const value of mutations)assert.equal(isPublicClaimAudit(value),false);
 assert.match(PUBLIC_CLAIM_INSTRUCTIONS,/Do not claim that a matching quotation validates an interpretation/);
});
test('a quotation label cannot be retained after its claim text or kind is changed consistently',()=>{
 const good=auditPublicAnswer(envelope([block()]),sources);
 const invented='A clinically important conclusion absent from the retained passage.';
 const changed={...good,claims:[{...good.claims[0],text:invented}],renderedAnswer:good.renderedAnswer.replace(passage,invented)};
 assert.equal(isPublicClaimAudit(changed),false);
 assert.equal(isPublicClaimAudit({...good,claims:[{...good.claims[0],kind:'proposal'}]}),false);
 assert.equal(isPublicClaimAudit({...good,claims:[{...good.claims[0],text:passage+' [S99]'}],renderedAnswer:good.renderedAnswer.replace(passage,passage+' [S99]')}),false);
});
test('reject an invented percentage even if a real passage is cited',()=>{
 const quote='The simulated observation covered 24 residents and reported an 8% difference.';
 const source={...sources[0],passages:[quote]};
 for(const text of ['The difference was 80% [S1].','The difference was 24% [S1].']){
  const audit=auditPublicAnswer(envelope([block(text,quote)]),[source]);
  assert.equal(audit.renderedAnswer,'');
  assert.ok(audit.claims[0].reasons.includes('NUMBER_NOT_IN_QUOTATION'));
 }
 assert.ok(auditPublicAnswer(envelope([block(quote,quote)]),[source]).renderedAnswer);
});
