/** Claim-to-passage accounting for a preliminary public answer.
 * A matching quotation proves only that the retained passage contains those
 * words. It does not establish truth, applicability, causality or entailment of
 * a paraphrase. No model or network request is made by this module. */
export type PublicClaimSource={id:string;url:string;passages:readonly string[]};
export const PUBLIC_CLAIM_CHECK_LABEL='IDENTIFIER_AND_PASSAGE_AUDIT' as const;
export type PublicClaimKind='answer'|'evidence'|'interpretation'|'proposal'|'limitation'|'conflict';
export type PublicClaimDisposition='QUOTED_PASSAGE'|'UNVERIFIED_INTERPRETATION'|'PROPOSED_ACTION'|'MODEL_LIMITATION'|'UNRESOLVED_CONFLICT'|'WITHHELD';
export type PublicClaim={id:string;kind:PublicClaimKind;text:string;disposition:PublicClaimDisposition;citations:{sourceId:string;quote:string;passageMatched:boolean}[];reasons:string[]};
export type PublicClaimAudit={
 kind:'PUBLIC_CLAIM_AUDIT';format:'structured'|'legacy';
 state:'PASSAGE_CHECKED_DRAFT'|'QUALIFIED_DRAFT'|'CLAIM_SUPPORT_REVIEW_REQUIRED'|'FORMAT_REVIEW_REQUIRED';
 claimSupport:'NOT_INDEPENDENTLY_VERIFIED';claims:PublicClaim[];omittedCount:number;
 citedIds:string[];unknownIds:string[];renderedAnswer:string;limitations:string[];
};
const KINDS:readonly PublicClaimKind[]=['answer','evidence','interpretation','proposal','limitation','conflict'];
const DISPOSITIONS:readonly PublicClaimDisposition[]=['QUOTED_PASSAGE','UNVERIFIED_INTERPRETATION','PROPOSED_ACTION','MODEL_LIMITATION','UNRESOLVED_CONFLICT','WITHHELD'];
const STATES:readonly PublicClaimAudit['state'][]=['PASSAGE_CHECKED_DRAFT','QUALIFIED_DRAFT','CLAIM_SUPPORT_REVIEW_REQUIRED','FORMAT_REVIEW_REQUIRED'];
const MAX_BLOCKS=32,MAX_TEXT=2000,MAX_QUOTE=600,MAX_BODY=48000;
const normalize=(text:string)=>text.replace(/\s+/g,' ').trim();
const record=(value:unknown):value is Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const unique=(values:string[])=>[...new Set(values)];
const idsIn=(text:string)=>unique([...text.matchAll(/\[(S\d+)\]/g)].map(match=>match[1]));
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const claimWording=(text:string)=>normalize(text.replace(/\[S\d+\]/g,'').trim().replace(/^[“"']|[”"']$/g,''));
// A genuine quotation does not license a different statistic in the answer.
function ungroundedNumber(text:string,citations:PublicClaim['citations']){
 const numbers=(s:string)=>claimWording(s).match(/[-+]?\d+(?:[.,]\d+)*(?:\s*%)?/g)?.map(n=>n.replace(/\s/g,''))??[];
 const cited=new Set(citations.flatMap(c=>numbers(c.quote)));
 return numbers(text).some(n=>!cited.has(n));
}
function visibleDisposition(kind:PublicClaimKind,text:string,citations:PublicClaim['citations']):Exclude<PublicClaimDisposition,'WITHHELD'>{
 if(kind==='proposal')return 'PROPOSED_ACTION';
 if(kind==='limitation')return 'MODEL_LIMITATION';
 if(kind==='conflict')return 'UNRESOLVED_CONFLICT';
 return citations.some(c=>c.passageMatched&&normalize(c.quote)===claimWording(text))?'QUOTED_PASSAGE':'UNVERIFIED_INTERPRETATION';
}
const limitations=[
 'A matched passage is a text check, not independent verification of a claim or its relevance.',
 'Population, place, reference period, outcome, omitted context and conflicting evidence still require review.',
 'Different source IDs or URLs do not by themselves establish independent studies or observations.',
 'Interpretations, proposed actions and model-stated limitations are not established facts or authorization.'
];
export const PUBLIC_CLAIM_INSTRUCTIONS=`Return only one JSON object with exactly one key, "blocks". Its value is an ordered array of at most 32 objects, each with exactly these keys: "kind", "text", "citations". Kind is answer, evidence, interpretation, proposal, limitation, or conflict. Start with the direct answer, then relevant evidence, interpretations, feasible proposed next steps and limitations. Each block must contain one claim or one proposed action, in at most 2,000 characters. Every answer, evidence, interpretation and conflict block must cite the supplied source passage it relies on: citations is an array of {"sourceId":"S1","quote":"an exact contiguous quotation from the supplied passage"}. Each quotation is 20–600 characters. Use only supplied source IDs and passages; never add a URL, source, number or result from memory. Cite conflicting claims separately and use at least two distinct sources for a conflict block. Do not claim that a matching quotation validates an interpretation. Proposals and limitations may have an empty citations array; they will be labeled as unverified model proposals or limitations. Do not place factual conclusions into those kinds to evade evidence checks. If no supplied evidence can support an answer, return only limitations and say what is missing. No Markdown code fence or additional prose.`;

function render(claims:PublicClaim[]):string{
 return claims.filter(claim=>claim.disposition!=='WITHHELD').map(claim=>{
  const label:Record<Exclude<PublicClaimDisposition,'WITHHELD'>,string>={
   QUOTED_PASSAGE:'Quoted source passage — applicability not verified',
   UNVERIFIED_INTERPRETATION:'Unverified interpretation — check the cited source',
   PROPOSED_ACTION:'Proposed action — confirm owner, feasibility and authority',
   MODEL_LIMITATION:'Limitation stated by the model — not independently checked',
   UNRESOLVED_CONFLICT:'Potential conflict — independent resolution required'
  };
  const sourceIds=unique(claim.citations.map(citation=>citation.sourceId));
  const suffix=sourceIds.filter(id=>!idsIn(claim.text).includes(id)).map(id=>'['+id+']').join(' ');
  return '**'+label[claim.disposition as Exclude<PublicClaimDisposition,'WITHHELD'>]+'**\n'+claim.text+(suffix?' '+suffix:'');
 }).join('\n\n');
}
function failure(format:PublicClaimAudit['format'],state:PublicClaimAudit['state'],reason:string,claims:PublicClaim[]=[],unknownIds:string[]=[]):PublicClaimAudit{
 return {kind:'PUBLIC_CLAIM_AUDIT',format,state,claimSupport:'NOT_INDEPENDENTLY_VERIFIED',claims,omittedCount:claims.filter(c=>c.disposition==='WITHHELD').length,citedIds:[],unknownIds,renderedAnswer:'',limitations:[reason,...limitations]};
}

export function auditPublicAnswer(body:string,sources:readonly PublicClaimSource[],options:{format:'structured'|'legacy'}={format:'structured'}):PublicClaimAudit{
 const format=options.format;
 if(typeof body!=='string'||body.length<20||body.length>MAX_BODY||!Array.isArray(sources)||sources.length>24)return failure(format,'FORMAT_REVIEW_REQUIRED','The response or source collection was outside the reviewed bounds.');
 const sourceMap=new Map<string,PublicClaimSource>();
 for(const source of sources){
  if(!record(source)||typeof source.id!=='string'||typeof source.url!=='string')return failure(format,'FORMAT_REVIEW_REQUIRED','A source record was malformed.');
  let safeUrl=false;try{const url=new URL(source.url);safeUrl=url.protocol==='https:'&&!url.username&&!url.password;}catch{}
  if(!/^S\d+$/.test(source.id)||sourceMap.has(source.id)||!safeUrl||!Array.isArray(source.passages)||!source.passages.length||source.passages.length>12||source.passages.some(p=>typeof p!=='string'||!p.trim()||p.length>16000))return failure(format,'FORMAT_REVIEW_REQUIRED','Source identity or retained passages could not be reconciled.');
  sourceMap.set(source.id,{id:source.id,url:source.url,passages:source.passages as string[]});
 }
 let blocks:unknown[];
 if(format==='structured'){
  let parsed:unknown;try{parsed=JSON.parse(body.trim().replace(/^```(?:json)?\s*\n([\s\S]*)\n```$/,'$1'));}catch{return failure(format,'FORMAT_REVIEW_REQUIRED','The model did not return the required claim and passage structure.');}
  if(!record(parsed)||!same(Object.keys(parsed),['blocks'])||!Array.isArray(parsed.blocks))return failure(format,'FORMAT_REVIEW_REQUIRED','The claim envelope was missing or had unrecognized fields.');
  blocks=parsed.blocks;
 }else{
  // The existing peer protocol returns prose. Preserve that wire contract and
  // audit its bounded response units conservatively; every non-exact paraphrase
  // stays visibly unverified. No quote-format support is inferred for the peer.
  blocks=body.trim().split(/\n\s*\n|(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean).map(text=>({kind:'interpretation',text:text.trim(),citations:idsIn(text).map(sourceId=>{
   const candidate=normalize(text.replace(/\[S\d+\]/g,'').replace(/^\s*[-*#]+\s*/,''));
   const quote=candidate.length>=20&&candidate.length<=MAX_QUOTE&&sourceMap.get(sourceId)?.passages.some(p=>normalize(p).includes(candidate))?candidate:'';
   return {sourceId,quote};
  })}));
 }
 if(!blocks.length||blocks.length>MAX_BLOCKS)return failure(format,'FORMAT_REVIEW_REQUIRED','No bounded claim sequence was available.');
 const claims:PublicClaim[]=[],unknownIds:string[]=[];
 for(const [index,block] of blocks.entries()){
  if(!record(block)||Object.keys(block).some(key=>!['kind','text','citations'].includes(key))||!KINDS.includes(block.kind as PublicClaimKind)||typeof block.text!=='string'||!block.text.trim()||block.text.length>MAX_TEXT||!Array.isArray(block.citations)||block.citations.length>6)return failure(format,'FORMAT_REVIEW_REQUIRED','At least one claim had invalid fields, kind or size.');
  const kind=block.kind as PublicClaimKind,text=block.text.trim(),citations:PublicClaim['citations']=[],reasons:string[]=[];
  for(const citation of block.citations){
   if(!record(citation)||!same(Object.keys(citation).sort(),['quote','sourceId'])||typeof citation.sourceId!=='string'||!/^S\d+$/.test(citation.sourceId)||typeof citation.quote!=='string'||citation.quote.length>MAX_QUOTE)return failure(format,'FORMAT_REVIEW_REQUIRED','A claim citation was malformed or unbounded.');
   const source=sourceMap.get(citation.sourceId),quote=normalize(citation.quote);
   if(!source)unknownIds.push(citation.sourceId);
   const passageMatched=Boolean(source&&quote.length>=20&&source.passages.some(p=>normalize(p).includes(quote)));
   citations.push({sourceId:citation.sourceId,quote:passageMatched?citation.quote:'',passageMatched});
   if(!source)reasons.push('UNKNOWN_SOURCE');
   else if(!passageMatched)reasons.push(format==='legacy'?'NO_VERIFIABLE_PASSAGE_SUPPLIED':'PASSAGE_NOT_FOUND');
  }
  const declared=unique(citations.map(c=>c.sourceId));
  for(const id of idsIn(text)){
   if(!sourceMap.has(id))unknownIds.push(id);
   if(!declared.includes(id))reasons.push('UNDECLARED_IDENTIFIER');
  }
  const needsEvidence=!['proposal','limitation'].includes(kind);
  if(needsEvidence&&format==='structured'&&ungroundedNumber(text,citations))reasons.push('NUMBER_NOT_IN_QUOTATION');
  if(needsEvidence&&!citations.length)reasons.push('NO_CITATION');
  if(kind==='conflict'&&(declared.length<2||new Set(declared.map(id=>sourceMap.get(id)?.url).filter(Boolean)).size<2))reasons.push('CONFLICT_NEEDS_DISTINCT_SOURCES');
  const blocked=reasons.some(reason=>reason!=='NO_VERIFIABLE_PASSAGE_SUPPLIED');
  let disposition:PublicClaimDisposition='WITHHELD';
  if(!blocked){
   disposition=visibleDisposition(kind,text,citations);
  }
  claims.push({id:'C'+(index+1),kind,text:disposition==='WITHHELD'?'':text,disposition,citations,reasons:unique(reasons)});
 }
 if(unknownIds.length)return failure(format,'CLAIM_SUPPORT_REVIEW_REQUIRED','An unknown source identifier was returned; the answer was withheld.',claims,unique(unknownIds));
 const supported=claims.filter(c=>c.disposition!=='WITHHELD'&&!['proposal','limitation'].includes(c.kind));
 if(!supported.length)return failure(format,'CLAIM_SUPPORT_REVIEW_REQUIRED','No answer claim had usable source references and the required passage evidence. Proposals alone are not an answer.',claims);
 const citedIds=unique(claims.filter(c=>c.disposition!=='WITHHELD').flatMap(c=>c.citations.map(citation=>citation.sourceId)));
 return {kind:'PUBLIC_CLAIM_AUDIT',format,state:supported.every(c=>c.citations.every(citation=>citation.passageMatched))?'PASSAGE_CHECKED_DRAFT':'QUALIFIED_DRAFT',claimSupport:'NOT_INDEPENDENTLY_VERIFIED',claims,omittedCount:claims.filter(c=>c.disposition==='WITHHELD').length,citedIds,unknownIds:[],renderedAnswer:render(claims),limitations:[...(format==='legacy'?['This provider returned prose. Response units were checked; uncited units were withheld and non-exact interpretations remain unverified.']:[]),...limitations]};
}

/** Display-shape and internal consistency validation, never scientific review. */
export function isPublicClaimAudit(value:unknown):value is PublicClaimAudit{
 if(!record(value)||value.kind!=='PUBLIC_CLAIM_AUDIT'||!['structured','legacy'].includes(String(value.format))||!STATES.includes(value.state as PublicClaimAudit['state'])||value.claimSupport!=='NOT_INDEPENDENTLY_VERIFIED'||typeof value.renderedAnswer!=='string'||value.renderedAnswer.length>96000||!Number.isInteger(value.omittedCount))return false;
 const strings=(v:unknown,max:number)=>Array.isArray(v)&&v.length<=max&&v.every(s=>typeof s==='string'&&s.length<=600);
 if(!strings(value.citedIds,24)||!strings(value.unknownIds,32)||!strings(value.limitations,12)||!Array.isArray(value.claims)||value.claims.length>MAX_BLOCKS)return false;
 if(![...value.citedIds as string[],...value.unknownIds as string[]].every(id=>/^S\d+$/.test(id)))return false;
 for(const [index,c] of value.claims.entries()){
  if(!record(c)||c.id!=='C'+(index+1)||!KINDS.includes(c.kind as PublicClaimKind)||!DISPOSITIONS.includes(c.disposition as PublicClaimDisposition)||typeof c.text!=='string'||c.text.length>MAX_TEXT||!strings(c.reasons,12)||!Array.isArray(c.citations)||c.citations.length>6)return false;
  if(c.disposition==='WITHHELD'&&c.text!=='')return false;
  if(!c.citations.every(s=>record(s)&&typeof s.sourceId==='string'&&/^S\d+$/.test(s.sourceId)&&typeof s.quote==='string'&&s.quote.length<=MAX_QUOTE&&typeof s.passageMatched==='boolean'&&(s.passageMatched?normalize(s.quote).length>=20:s.quote==='')))return false;
  if(c.disposition!=='WITHHELD'){
   const citations=c.citations as PublicClaim['citations'];
   if(c.disposition!==visibleDisposition(c.kind as PublicClaimKind,c.text,citations)||!c.text.trim()||(c.reasons as string[]).some(reason=>reason!=='NO_VERIFIABLE_PASSAGE_SUPPLIED'))return false;
   if(value.format==='structured'&&!['proposal','limitation'].includes(c.kind as string)&&ungroundedNumber(c.text,citations))return false;
   if(value.format==='structured'&&citations.some(citation=>!citation.passageMatched))return false;
   if(idsIn(c.text).some(id=>!citations.some(citation=>citation.sourceId===id)))return false;
   if(!['proposal','limitation'].includes(c.kind as string)&&!citations.length)return false;
   if(c.kind==='conflict'&&unique(citations.map(citation=>citation.sourceId)).length<2)return false;
  }
 }
 const claims=value.claims as PublicClaim[],draft=['PASSAGE_CHECKED_DRAFT','QUALIFIED_DRAFT'].includes(value.state as string);
 if(value.omittedCount!==claims.filter(c=>c.disposition==='WITHHELD').length)return false;
 if(!draft)return value.renderedAnswer===''&&(value.citedIds as string[]).length===0;
 const evidence=claims.filter(c=>c.disposition!=='WITHHELD'&&!['proposal','limitation'].includes(c.kind));
 const expectedState=evidence.every(c=>c.citations.every(citation=>citation.passageMatched))?'PASSAGE_CHECKED_DRAFT':'QUALIFIED_DRAFT';
 return evidence.length>0&&evidence.every(c=>c.citations.length>0)&&value.state===expectedState&&(value.unknownIds as string[]).length===0&&same(value.citedIds,unique(claims.filter(c=>c.disposition!=='WITHHELD').flatMap(c=>c.citations.map(s=>s.sourceId))))&&value.renderedAnswer===render(claims);
}
