'use client';
import Link from 'next/link';
import {useCallback,useEffect,useRef,useState} from 'react';
import {usePanoramaSession} from '../panorama-session';
import {PUBLIC_QUESTION_KEY} from '../persistent-search';
import {supportingPassages} from '../../lib/research-fallback';
import {isPublicClaimAudit,type PublicClaim,type PublicClaimAudit} from '../../lib/public-inquiry-claim-audit';
import {PRIVACY_PROMISE,safetyPlanOpen} from '../../lib/safe-context';
import SearchFeedback from './search-feedback';
import {readSearch,safeScopes,safeSources,SEARCH_CONSENT,SEARCH_EVENT,SEARCH_KEY,type SearchRequest,type SearchScope,type SearchSource} from '../../lib/search-handoff';
type Guidance={answer:string;scope:string;steps:{title:string;description:string}[];sources:{title:string;url:string}[]};
type Result={kind:'answer'|'guidance'|'sources'|'none'|'urgent';notice:string;audit?:PublicClaimAudit;guidance?:Guidance;sources:SearchSource[];scopes:SearchScope[];model?:string;creditRefused?:boolean;limited?:boolean};
const LABEL:Record<PublicClaim['kind'],string>={answer:'',evidence:'Evidence',interpretation:'How to read it',proposal:'Possible next step',limitation:'What is missing',conflict:'Where sources disagree'};
const STATUS:Record<string,string>={RETURNED:'Found something',NO_RESULTS:'Nothing that fits',UNAVAILABLE:'Did not respond'};
function read(data:any):Result{
 const sources=safeSources(data?.sources),scopes=safeScopes(data?.sourceAudit?.searchedScopes),notice=typeof(data?.notice??data?.error)==='string'?String(data.notice??data.error):'';
 const model=typeof data?.modelProvenance?.models?.[0]==='string'?data.modelProvenance.models[0]:undefined;
 if(data?.state==='SAFETY_FIRST')return {kind:'urgent',notice,sources:[],scopes:[]};
 if(data?.guidance&&typeof data.guidance.answer==='string'&&Array.isArray(data.guidance.steps)&&Array.isArray(data.guidance.sources))return {kind:'guidance',notice,guidance:data.guidance,sources,scopes};
 if(data?.state==='PUBLIC_AI_DRAFT_REVIEW_REQUIRED'&&isPublicClaimAudit(data.claimAudit))return {kind:'answer',notice,audit:data.claimAudit,sources,scopes,model};
 return {kind:sources.length?'sources':'none',notice,sources,scopes,creditRefused:Array.isArray(data?.modelAttempts)&&data.modelAttempts.some((a:unknown)=>(a as {outcome?:unknown}|null)?.outcome==='PROVIDER_HTTP_402'),limited:/DAILY_LIMIT/.test(String(data?.state))};
}
export default function SearchResults(){
 const session=usePanoramaSession();
 const [reply,setReply]=useState('');
 const [request,setRequest]=useState<SearchRequest|null>(null),[ready,setReady]=useState(false),[asking,setAsking]=useState(false);
 const [result,setResult]=useState<Result|null>(null),[error,setError]=useState(''),[seconds,setSeconds]=useState<number|null>(null);
 const active=useRef<AbortController|null>(null),heading=useRef<HTMLHeadingElement>(null);
 const run=useCallback(async(next:SearchRequest)=>{
  active.current?.abort();const controller=new AbortController();active.current=controller;
  setRequest(next);setAsking(false);setResult(null);setError('');setSeconds(0);
  const started=Date.now(),timer=setInterval(()=>setSeconds(Math.round((Date.now()-started)/1000)),1000);
  try{
   const response=await fetch('/api/public-inquiry',{method:'POST',signal:controller.signal,headers:{'content-type':'application/json'},body:JSON.stringify({prompt:next.question,requestId:crypto.randomUUID(),depth:next.deep?'Deep':'Standard',allowExternalResearch:true,freeWeb:true,liveSearch:true,deepResearch:next.deep,routeAroundOutages:true,allowVerifiedModelFallbacks:true})});
   const data=await response.json();
   if(active.current!==controller)return;
   if(!response.ok&&!data?.state)setError(typeof data?.error==='string'?data.error:'The search could not finish. Your question is still here.');
   else setResult(read(data));
  }catch{if(active.current===controller)setError('The search could not finish. Check your connection and try again. Your question is still here.');}
  finally{clearInterval(timer);if(active.current===controller){setSeconds(null);requestAnimationFrame(()=>heading.current?.focus({preventScroll:true}));}}
 },[]);
 const receive=useCallback((next:SearchRequest)=>{
  let allowed=false;try{allowed=sessionStorage.getItem(SEARCH_CONSENT)==='yes';}catch{/* Ask each time. */}
  if(allowed)void run(next);else{active.current?.abort();active.current=null;setSeconds(null);setRequest(next);setResult(null);setError('');setAsking(true);}
 },[run]);
 useEffect(()=>{
  const take=()=>{try{const next=readSearch(sessionStorage.getItem(SEARCH_KEY));sessionStorage.removeItem(SEARCH_KEY);if(next)receive(next);}catch{/* Storage unavailable: the bar is still usable here. */}};
  const listen=(event:Event)=>{const next=readSearch((event as CustomEvent).detail);if(next){event.preventDefault();receive(next);}};
  take();setReady(true);addEventListener(SEARCH_EVENT,listen);
  return()=>removeEventListener(SEARCH_EVENT,listen);
 },[receive]);
 useEffect(()=>()=>active.current?.abort(),[]);
 // A cleared session must also clear what it asked.
 const reset=useRef(session.resetVersion);
 useEffect(()=>{if(reset.current!==session.resetVersion){reset.current=session.resetVersion;active.current?.abort();active.current=null;setRequest(null);setResult(null);setError('');setAsking(false);setSeconds(null);}},[session.resetVersion]);
 if(!request)return <div data-search-ready={ready}><h1>Search</h1><p className="plain-lede">Type a question in the bar above. Choose Deep research for a longer answer from more sources.</p>
  <p><Link href="/get-help">Get help with a need</Link> · <Link href="/tools">Browse tools and sites</Link></p></div>;
 const byId=new Map(result?.sources.map(source=>[source.id,source]));
 const claims=result?.audit?.claims.filter(claim=>claim.disposition!=='WITHHELD')??[],cited=new Set(claims.flatMap(claim=>claim.citations.map(citation=>citation.sourceId)));
 const quotes=result?.kind==='sources'?supportingPassages(request.question,result.sources.map(source=>({...source,abstract:source.abstract??null}))):[];
 // The model is asked to finish with one question. Show it as a question to the person, not as advice.
 const last=claims.at(-1),asks=last?.kind==='proposal'&&last.text.trim().endsWith('?')?last:null,shown=asks?claims.slice(0,-1):claims;
 const council=()=>{try{sessionStorage.setItem(PUBLIC_QUESTION_KEY,request.question);}catch{/* The Council opens empty. */}};
 return <div data-search-ready={ready}>
  <p className="search-mode">{request.deep?'Deep research':'Quick answer'}</p>
  <h1 ref={heading} tabIndex={-1}>{request.question}</h1>
  {asking&&<section className="search-consent" aria-labelledby="search-consent-title"><h2 id="search-consent-title">Before the first search</h2>
   <p>Panorama will send this question to public search services and an AI company, which may keep it under their own rules. Leave out names, addresses and medical or account numbers. {PRIVACY_PROMISE}</p>
   <button type="button" className="search-primary" onClick={()=>{try{sessionStorage.setItem(SEARCH_CONSENT,'yes');}catch{/* Ask again next time. */}void run(request);}}>Agree and search</button>
   <p><small>You will not be asked again in this tab.</small></p></section>}
  {seconds!==null&&<div className="search-progress" role="status"><strong>{request.deep?'Reading research, government pages and connected sites':'Searching and reading sources'}</strong><span>{request.deep?'This can take a minute or two.':'This usually takes under a minute.'}</span><span aria-hidden="true">{seconds} s</span></div>}
  {error&&<div role="alert" className="search-error"><p>{error}</p><button type="button" className="search-primary" onClick={()=>void run(request)}>Try again</button></div>}
  {result&&<>
   {result.kind==='urgent'&&<div role="alert" className="search-error"><p><strong>{result.notice}</strong></p><p><a href="tel:911">Call 911</a> · <a href="tel:988">Call or text 988</a> · <Link href="/get-help">Get help</Link></p></div>}
   {result.kind==='answer'&&<section aria-label="Answer" className="search-answer">
    {shown.map(claim=><div key={claim.id} className={'search-claim is-'+claim.kind}>{LABEL[claim.kind]&&<h2>{LABEL[claim.kind]}</h2>}
     <p>{claim.text} {[...new Set(claim.citations.map(citation=>citation.sourceId))].map(id=>byId.has(id)&&<a key={id} className="search-cite" href={'#source-'+id} aria-label={'Source: '+byId.get(id)!.title}>{id.slice(1)}</a>)}</p></div>)}
    <p className="search-note">Written by AI{result.model?' ('+result.model+')':''} from the numbered sources only. The quotes were matched to those sources, but the conclusions were not checked by a person.{(result.audit?.omittedCount??0)>0&&' '+result.audit!.omittedCount+' unsupported statement'+(result.audit!.omittedCount>1?'s were':' was')+' removed.'}</p></section>}
   {result.kind==='guidance'&&<section aria-label="Answer" className="search-answer"><p>{result.guidance!.answer}</p><ol>{result.guidance!.steps.map(step=><li key={step.title}><strong>{step.title}</strong> {step.description}</li>)}</ol><p className="search-note">{result.guidance!.scope} Reviewed guidance. No AI was used.</p><ul>{safeSources(result.guidance!.sources.map((source,index)=>({...source,id:'G'+index}))).map(source=><li key={source.id}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a></li>)}</ul></section>}
   {result.kind==='sources'&&(quotes.length?<section aria-label="What the sources say" className="search-answer"><div className="search-claim is-answer"><h2>What the sources say</h2></div>
     {quotes.map(quote=><blockquote key={quote.id}>“{quote.sentence}” <a className="search-cite" href={'#source-'+quote.id} aria-label={'Source: '+quote.title}>{quote.id.slice(1)}</a></blockquote>)}
     <p className="search-note">These are exact quotes, not a summary. {result.limited?'Today’s limit for AI summaries has been reached.':'The AI summary is not available right now.'} Open a source to read it in full.</p></section>
    :<div className="search-error" role="status"><p><strong>Search returned possible sources.</strong> I couldn’t verify a direct answer from them.</p></div>)}
   {result.kind==='sources'&&result.creditRefused&&<p role="status">The AI provider declined the paid request and no backup returned a verified answer. You can still open the sources below.</p>}
   {result.kind==='sources'&&!result.creditRefused&&!result.limited&&<button type="button" className="search-primary" onClick={()=>void run(request)}>Try the AI summary again</button>}
   {result.kind==='none'&&<div className="search-error" role="status"><p><strong>Nothing found that answers this.</strong> That does not mean no help or evidence exists. Try fewer or different words.</p>{result.notice&&<p>{result.notice}</p>}</div>}
   {result.sources.length>0&&<section aria-labelledby="search-sources"><h2 id="search-sources">Sources</h2><ol className="search-sources">{[...result.sources].sort((a,b)=>Number(cited.has(b.id))-Number(cited.has(a.id))).map(source=><li key={source.id} id={'source-'+source.id}><span aria-hidden="true">{source.id.slice(1)}</span><div><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a><small>{new URL(source.url).hostname.replace(/^www\./,'')}{source.year?' · '+source.year:''}{result.kind==='answer'&&!cited.has(source.id)?' · read, not used':''}</small></div></li>)}</ol></section>}
   {result.kind==='answer'&&<form className="search-reply" onSubmit={event=>{event.preventDefault();const detail=reply.trim();if(!detail)return;
     const question=(request.question+' — '+detail);if(question.length>1200){setError('Shorten your reply a little, then send it again.');return;}setReply('');void run({...request,question});}}>
     <label htmlFor="search-reply"><strong>{asks?asks.text:'What would make this fit your situation better?'}</strong></label>
     <input id="search-reply" value={reply} maxLength={400} onChange={event=>setReply(event.target.value)} placeholder="Add what matters, without names"/>
     <button type="submit" className="search-primary">Update the answer</button><small>You choose what to add. Sending starts a new search with it.</small></form>}
   {result.kind!=='urgent'&&safetyPlanOpen()&&<aside className="search-consent"><p><strong>You also started a plan for a safe place to stay.</strong> Do you need clothing, food, a warming center or anything else tonight?</p><p><Link href="/shelter">Go back to my options</Link> · <a href="tel:211">Call 211</a></p></aside>}
   {result.kind!=='urgent'&&<section aria-labelledby="search-next"><h2 id="search-next">Next</h2><div className="search-next">
    {!request.deep&&<button type="button" onClick={()=>void run({...request,deep:true})}>Research this deeper</button>}
    <Link href="/council" onClick={council}>Ask several perspectives</Link><Link href="/get-help">Find local help</Link><Link href="/planning">Make a plan</Link>{/\b(?:311|3-1-1|crime|reported|requests?)\b/i.test(request.question)&&/\baustin\b/i.test(request.question)&&<Link href="/city?community=austin#city-requests">See Austin 3-1-1 reports</Link>}{/\baustin\b/i.test(request.question)&&<Link href="/austin">Austin resources</Link>}</div></section>}
   {result.kind!=='urgent'&&<SearchFeedback key={request.question+String(request.deep)} austin={/\baustin\b/i.test(request.question)}/>}
   {result.scopes.length>0&&<details className="search-scopes"><summary>Where Panorama looked ({result.scopes.length})</summary><ul>{result.scopes.map(scope=><li key={scope.provider}><strong>{scope.provider}</strong> {STATUS[scope.status]??scope.status}</li>)}</ul></details>}
  </>}
 </div>;
}
