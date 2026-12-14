"use client";
import Link from "next/link";
import {publicPanoramaHandoff} from "../../lib/public-inquiry";
import {useEffect,useMemo,useState} from "react";
import {auditInquiry,buildRosettaInquiryTransfer,createBrief,FRASI,validRate,type Inquiry,type Observation,type Stratum,type GateState,type Depth} from "../../lib/rosetta-public-inquiry";
import "./rosetta.css";
import {IMPLEMENTATION_TERMS,IMPLEMENTATION_TERM_SOURCES} from '../../lib/implementation-science';

const initialGates:Inquiry["gates"]={Feasible:"unassessed",Reasonable:"unassessed",Acceptable:"unassessed",Sustainable:"unassessed",Implementable:"unassessed"};
const freshInstrument=(id:string):Observation=>({id,name:"",reading:"",source:"",detects:"",misses:"",scope:"",kind:"Other",enabled:true});
const freshLayer=(id:string):Stratum=>({id,name:"",observed:"",eligible:"",source:"",finding:""});
const baseline:Inquiry={speaker:"",audience:"",discipline:"",question:"",purpose:"",depth:"Simple",terrain:"",atmosphere:"",activeIngredient:"",withoutIngredient:"",route:"",detour:"",recipientWords:"",delivererWords:"",mechanism:"",transferReason:"",transferLimit:"",observations:[freshInstrument("i1"),freshInstrument("i2")],strata:[],gates:initialGates};
type TextKey=Exclude<keyof Inquiry,"observations"|"strata"|"gates">;
const clip=(value:string,max=500)=>value.slice(0,max);
const shorten=(value:string,max=75)=>value.length>max?value.slice(0,max-1)+"…":value;
function downloadContent(content:string,filename:string,type:string){
 const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');
 a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export default function RosettaPage(){
 const [q,setQ]=useState<Inquiry>(baseline);
 const [hydrated,setHydrated]=useState(false);
 useEffect(()=>{setHydrated(true)},[]);
 const [withCondition,setWithCondition]=useState(true);
 const [sequence,setSequence]=useState(2);
 const [notice,setNotice]=useState("");
 const [exporting,setExporting]=useState(false),[transferError,setTransferError]=useState(""),[transferNotice,setTransferNotice]=useState("");
 const [showAdvanced,setShowAdvanced]=useState(false);
 const audit=useMemo(()=>auditInquiry(q),[q]);
 const report=useMemo(()=>createBrief(q),[q]);
 const councilHandoff=publicPanoramaHandoff(q.question,q.depth);
 const selected=q.observations.filter(o=>o.enabled&&o.name.trim()&&o.reading.trim());
 const update=(key:TextKey,value:string)=>setQ(p=>({...p,[key]:value}));
 const editInstrument=(id:string,change:Partial<Observation>)=>setQ(p=>({...p,observations:p.observations.map(o=>o.id===id?{...o,...change}:o)}));
 const editLayer=(id:string,change:Partial<Stratum>)=>setQ(p=>({...p,strata:p.strata.map(s=>s.id===id?{...s,...change}:s)}));
 const addInstrument=()=>{if(q.observations.length<8){const id=sequence+1;setSequence(id);setQ(p=>({...p,observations:[...p.observations,freshInstrument("i"+id)]}));}};
 const addLayer=()=>{if(q.strata.length<8){const id=sequence+1;setSequence(id);setQ(p=>({...p,strata:[...p.strata,freshLayer("s"+id)]}));}};
 const download=()=>{downloadContent(report,'panorama-inquiry-unverified.txt','text/plain;charset=utf-8');setNotice("Your unverified inquiry has been exported; no information was sent to a server.");};
 const downloadInquiry=async()=>{
  if(exporting||!hydrated)return;
  setExporting(true);setTransferError('');setTransferNotice('');
  try{
   const bundle=await buildRosettaInquiryTransfer(q,{selectedFactor:withCondition?'with':'without'});
   downloadContent(JSON.stringify(bundle,null,2)+'\n','panorama-rosetta-inquiry.json','application/json;charset=utf-8');
   setTransferNotice('The full inquiry at the time you selected export is in your downloaded file. Review it in planning before choosing a private save. Nothing was sent, shared or approved.');
  }catch(error){setTransferError(error instanceof Error?error.message:'The inquiry could not be exported. Your entries remain here.');}
  finally{setExporting(false);}
 };
 const explanation=q.depth==="Research"
  ?"The observations below were entered by the operator. Check construct validity, measurement error, selection, temporal ordering, competing hypotheses, and causal-identification assumptions before interpreting mechanisms."
  :q.depth==="Deep"
  ?"Each instrument may illuminate a different part of the system. Compare scope, construct, provenance, missing populations and time before attempting any inference."
  :q.depth==="Moderate"
  ?"These readings may describe different parts of the situation. Ask what each measures, who might be absent, and which changing conditions could alter the interpretation."
  :"Different sources can tell different parts of the story. Find out what each tells us and what is missing before deciding what to do.";
 const noGate=audit.gateConcerns.length>0||audit.gateUnassessed.length>0;
 return <main className="rosetta-root" data-rosetta-hydrated={hydrated?"true":"false"}>
  <header className="rosetta-top"><Link prefetch={false} className="rosetta-logo" href="/">DYNAMIC INTELLIGENCE <span> / PANORAMA</span></Link><nav aria-label="Rosetta navigation"><a href="#ask">Ask</a><a href="#instruments">Investigate</a><a href="#picture">Picture + Script</a><a href="#navigation">Navigate</a><Link prefetch={false} href="/decision-lab">Decision lab</Link></nav></header>
  <section className="rosetta-hero" id="ask"><p className="rosetta-eyebrow">PUBLIC INQUIRY WORKBENCH · ANY ROLE · ANY DISCIPLINE</p><h1>Start with your question. <em>See the bigger picture.</em></h1><p>Describe who you are, who you want to reach, and what you need to understand. The underlying evidence stays the same when the audience or explanation depth changes.</p>
   <p className="rosetta-warning" role="note">Public, browser-only inquiry: no login, saved workspace, AI calls, verified citations, or diagnosis. Do not enter confidential, patient, employee or student information. User-entered observations and source names have not been independently verified.</p>
   <div className="rosetta-form">
    <label className="wide">What's your question?<textarea aria-label="Your question" value={q.question} rows={2} maxLength={1600} placeholder="Describe the situation in your own words…" onChange={e=>update("question",e.target.value)}/></label>
    <label>Who are you or what experience do you bring?<input aria-label="Your role or experience" value={q.speaker} maxLength={160} placeholder="Describe yourself freely" onChange={e=>update("speaker",e.target.value)}/></label>
    <label>Who should understand the result?<input aria-label="Intended audience" value={q.audience} maxLength={160} placeholder="Any audience, in your own words" onChange={e=>update("audience",e.target.value)}/></label>
    <label>Where does your work take place?<input aria-label="Discipline or setting" value={q.discipline} maxLength={180} placeholder="Any field, discipline or setting" onChange={e=>update("discipline",e.target.value)}/></label>
    <label>What do you want to accomplish?<input aria-label="Desired outcome" value={q.purpose} maxLength={300} placeholder="The change or understanding you seek" onChange={e=>update("purpose",e.target.value)}/></label>

   </div>
   <div className="rosetta-depth"><span>Explanation depth</span>{(["Simple","Moderate","Deep","Research"] as Depth[]).map(d=><button type="button" key={d} aria-pressed={q.depth===d} className={q.depth===d?"active":""} onClick={()=>update("depth",d)}>{d}</button>)}</div>
   <div className="rosetta-panel" aria-label="Continue this question with Panorama Council">
    <h2>Want a multidisciplinary investigation?</h2>
    <p>Keep this evidence workbench open. Carry only your public question and explanation level to the Council in a new tab. Your observations, source notes and other fields stay here. Do not use confidential or identifiable information. External research requires a separate choice on the next screen.</p>
    {councilHandoff.ok?<a className="rosetta-actionlink" href={councilHandoff.href} target="_blank" rel="noopener noreferrer">Continue with Council (opens new tab)</a>:<p className="rosetta-note">{q.question.trim()?councilHandoff.message:"Enter a nonsensitive question to continue."}</p>}
    <details style={{marginTop:16}}><summary>Keep the full inquiry together in a private plan</summary>
     <p>Download your complete inquiry, including source notes, excluded readings, denominators and unanswered questions. Open planning, choose Connections, and select this file under “Bring an investigation into the plan.” Review the copy and its destination before saving it privately.</p>
     <p>Sharing and model review are separate choices. Review the exact transfer preview before allowing a model to receive any part of your inquiry; a retained original does not mean every field was sent.</p>
     <button type="button" className="rosetta-download" disabled={!hydrated||exporting||!q.question.trim()} onClick={()=>void downloadInquiry()}>{exporting?'Preparing full inquiry…':'Download full inquiry for planning'}</button>
     <Link prefetch={false} className="rosetta-actionlink" href="/planning?view=connections" target="_blank" rel="noopener noreferrer">Open private planning (new tab)</Link>
     {transferNotice&&<p role="status" className="rosetta-note">{transferNotice}</p>}
     {transferError&&<p role="alert" className="rosetta-warning">{transferError}</p>}
    </details>
   </div>
  </section>
  <section className="rosetta-panel" id="context-meanings" aria-labelledby="context-meanings-title" style={{scrollMarginTop:100}}><span className="rosetta-eyebrow">ROSETTA STONE · SHARED UNDERSTANDING, NOT FORCED EQUIVALENCE</span><h2 id="context-meanings-title">The same word can mean different things.</h2><p>Preserve the speaker's original term, role, discipline, setting, purpose, measure, unit, population, time period, evidence, source version and limits. Translate the explanation for the audience; do not change the meaning, evidentiary status, or authority. Use teach-back with the person to check understanding rather than assuming agreement.</p><details><summary>Rosetta: meanings and boundaries</summary>{IMPLEMENTATION_TERMS.map(item=><section key={item.id}><h3>{item.term}</h3><p>{item.definition}</p><p>{item.boundary}</p></section>)}<p>These examples clarify interpretation; they do not replace applicable disciplinary standards, individual preferences or qualified review. Implementation-science references: {IMPLEMENTATION_TERM_SOURCES.map(item=><a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer">{item.title} </a>)}</p></details></section>
  <div className="rosetta-columns">
   <div className="rosetta-left">
    <section className="rosetta-panel" id="instruments"><div className="rosetta-panelhead"><div><span className="rosetta-eyebrow">01 · MULTI-INSTRUMENT INQUIRY</span><h2>What are the sources telling us?</h2><p>Choose any instruments appropriate to the task. An instrument could be an article, measurement, report, interview, operational record, or firsthand account.</p></div><button type="button" onClick={addInstrument} disabled={q.observations.length>=8}>Add instrument</button></div>
     {q.observations.map((o,i)=><div className="rosetta-item" key={o.id}><div className="rosetta-itemhead"><strong>Instrument {i+1}</strong><label className="smallcheck"><input type="checkbox" checked={o.enabled} onChange={e=>editInstrument(o.id,{enabled:e.target.checked})}/> Include</label>{q.observations.length>1&&<button type="button" className="minimal" onClick={()=>setQ(p=>({...p,observations:p.observations.filter(x=>x.id!==o.id)}))}>Remove</button>}</div>
      <div className="rosetta-form">
       <label>What is the instrument?<input aria-label={"Instrument "+(i+1)+" name"} value={o.name} maxLength={200} placeholder="The source or method" onChange={e=>editInstrument(o.id,{name:e.target.value})}/></label>
       <label>What does it report?<input aria-label={"Instrument "+(i+1)+" reading"} value={o.reading} maxLength={500} placeholder="The actual reading or observation" onChange={e=>editInstrument(o.id,{reading:e.target.value})}/></label>
       <label>Original reference<input aria-label={"Instrument "+(i+1)+" source"} value={o.source} maxLength={300} placeholder="Study, URL, record ID, author/date…" onChange={e=>editInstrument(o.id,{source:e.target.value})}/></label>
       <label>What reality does it represent?<select aria-label={"Instrument "+(i+1)+" reality"} value={o.kind} onChange={e=>editInstrument(o.id,{kind:e.target.value as Observation["kind"]})}><option>Other</option><option>Designed</option><option>Operational</option><option>Experienced</option></select></label>
       <label>What does it measure?<input aria-label={"Instrument "+(i+1)+" detects"} value={o.detects} maxLength={400} placeholder="What does this source detect?" onChange={e=>editInstrument(o.id,{detects:e.target.value})}/></label>
       <label>What could it miss?<input aria-label={"Instrument "+(i+1)+" misses"} value={o.misses} maxLength={400} placeholder="Limits, exclusions, unknowns…" onChange={e=>editInstrument(o.id,{misses:e.target.value})}/></label>
      </div>
     </div>)}
    </section>
    <div className="rosetta-reveal"><button type="button" aria-expanded={showAdvanced} onClick={()=>setShowAdvanced(v=>!v)}>{showAdvanced?"Hide advanced investigation":"Explore deeper methods and decisions"}</button><p>Optional instruments for atmosphere, nested populations, cross-disciplinary transfer, FRASI and teach-back. Your original question and evidence remain intact.</p></div>
    {showAdvanced&&<>
    <section className="rosetta-panel" id="conditions"><span className="rosetta-eyebrow">02 · ENVIRONMENT AND ATMOSPHERE</span><h2>What is the terrain, and what is moving?</h2><p>Distinguish standing conditions from active pressures and convergences. Specify what would be delivered under each alternative, to whom, where, and over what period.</p>
     <p><a href="#context-meanings">Review Rosetta meanings and boundaries before comparing settings.</a></p>
     <div className="rosetta-form"><label>Standing environment<textarea aria-label="Standing environment" rows={2} maxLength={900} value={q.terrain} placeholder="Structures, capacities, resources, constraints…" onChange={e=>update("terrain",e.target.value)}/></label><label>Live atmosphere<textarea aria-label="Live atmosphere" rows={2} maxLength={900} value={q.atmosphere} placeholder="Pressures, timing, triggers, stabilizers…" onChange={e=>update("atmosphere",e.target.value)}/></label><label>Accompanying condition<input aria-label="Condition present" maxLength={400} value={q.activeIngredient} placeholder="What factor might change the interaction?" onChange={e=>update("activeIngredient",e.target.value)}/></label><label>If absent or changed<input aria-label="Condition absent" maxLength={400} value={q.withoutIngredient} placeholder="Hypothesis, not a forecast" onChange={e=>update("withoutIngredient",e.target.value)}/></label></div>
     <div className="rosetta-switch"><button type="button" aria-pressed={withCondition} className={withCondition?"active":""} onClick={()=>setWithCondition(true)}>With factor</button><button type="button" aria-pressed={!withCondition} className={!withCondition?"active":""} onClick={()=>setWithCondition(false)}>Without / altered factor</button></div>
     <p className="rosetta-contrast">Selected hypothesis: {(withCondition?q.activeIngredient:q.withoutIngredient).trim()||"Describe both conditions to compare."} <small>Changing a factor does not calculate a causal effect.</small></p>
    </section>
    <section className="rosetta-panel" id="layers"><div className="rosetta-panelhead"><div><span className="rosetta-eyebrow">03 · NESTED DISCOVERY</span><h2>What is missing from the average?</h2><p>Define your own levels. Keep the original denominator visible; avoid claiming results for groups without data.</p></div><button type="button" onClick={addLayer} disabled={q.strata.length>=8}>Peel a layer</button></div>
     {q.strata.length===0&&<p className="rosetta-empty">No subgroup entered. This does not establish that all populations or operational layers are represented.</p>}
     {q.strata.map((s,i)=><div className="rosetta-item" key={s.id}><div className="rosetta-itemhead"><strong>Layer {i+1}</strong><button type="button" className="minimal" onClick={()=>setQ(p=>({...p,strata:p.strata.filter(x=>x.id!==s.id)}))}>Remove</button></div><div className="rosetta-form">
      <label>Layer or subgroup<input aria-label={"Layer "+(i+1)+" name"} value={s.name} maxLength={160} onChange={e=>editLayer(s.id,{name:e.target.value})}/></label><label>Reference<input aria-label={"Layer "+(i+1)+" reference"} value={s.source} maxLength={250} onChange={e=>editLayer(s.id,{source:e.target.value})}/></label>
      <label>Observed count<input aria-label={"Layer "+(i+1)+" observed"} value={s.observed} inputMode="numeric" maxLength={12} onChange={e=>editLayer(s.id,{observed:e.target.value})}/></label><label>Eligible denominator<input aria-label={"Layer "+(i+1)+" eligible"} value={s.eligible} inputMode="numeric" maxLength={12} onChange={e=>editLayer(s.id,{eligible:e.target.value})}/></label>
      <label className="wide">What does this layer reveal?<input aria-label={"Layer "+(i+1)+" finding"} maxLength={500} value={s.finding} onChange={e=>editLayer(s.id,{finding:e.target.value})}/></label>
     </div><p className="rosetta-rate">{validRate(s)===null?"No valid comparable rate":validRate(s)+"% based on user-entered counts (unverified)"}</p></div>)}
    </section>
    <section className="rosetta-panel" id="mechanisms"><span className="rosetta-eyebrow">04 · CROSS-DOMAIN ROSETTA STONE</span><h2>Has another discipline investigated this mechanism?</h2><p>Borrow an investigational pattern, not an unsupported conclusion. A mechanism proven elsewhere is still untested here until supported by relevant evidence.</p><div className="rosetta-form">
     <label>Candidate mechanism<input aria-label="Candidate mechanism" maxLength={260} value={q.mechanism} placeholder="What underlying pattern might connect them?" onChange={e=>update("mechanism",e.target.value)}/></label>
     <label>Why might it transfer?<input aria-label="Transfer rationale" maxLength={450} value={q.transferReason} onChange={e=>update("transferReason",e.target.value)}/></label>
     <label className="wide">Where might transfer fail?<textarea aria-label="Transfer limitations" rows={2} maxLength={600} value={q.transferLimit} onChange={e=>update("transferLimit",e.target.value)}/></label>
    </div></section>
    <section className="rosetta-panel" id="navigation"><span className="rosetta-eyebrow">05 · GPS-STYLE HUMAN DECISION SUPPORT</span><h2>Choose a route, check the constraints, adapt.</h2><p>Routes are operator proposals, not recommended outcomes. Review feasibility, reasonableness, acceptability, sustainability and implementability with the affected people.</p><div className="rosetta-form"><label>Proposed next route<textarea aria-label="Candidate route" rows={2} value={q.route} maxLength={650} onChange={e=>update("route",e.target.value)}/></label><label>Alternative / detour<textarea aria-label="Alternative route" rows={2} value={q.detour} maxLength={650} onChange={e=>update("detour",e.target.value)}/></label></div>
     <div className="rosetta-gates">{FRASI.map(g=><label key={g}>{g}<select aria-label={g+" review"} value={q.gates[g]} onChange={e=>setQ(p=>({...p,gates:{...p.gates,[g]:e.target.value as GateState}}))}><option value="unassessed">Not assessed</option><option value="concern">Concern</option><option value="user-supported">User reports support</option></select></label>)}</div>
     <p className="rosetta-warning">{noGate?"FRASI remains unresolved. Do not treat a proposed route as approved or ready to implement.":"All gates are reported as supported by the user, but this does not constitute independent verification or authorization."}</p>
    </section>
    <section className="rosetta-panel" id="teachback"><span className="rosetta-eyebrow">06 · TWO-WAY UNDERSTANDING</span><h2>What did they actually understand?</h2><p>Do not infer the recipient's opinion or mark comprehension as verified merely because the expert translated a message.</p><div className="rosetta-form"><label>Deliverer's actual words<textarea aria-label="Deliverer statement" rows={2} maxLength={750} value={q.delivererWords} onChange={e=>update("delivererWords",e.target.value)}/></label><label>Recipient's actual words<textarea aria-label="Recipient statement" rows={2} maxLength={750} value={q.recipientWords} onChange={e=>update("recipientWords",e.target.value)}/></label></div><p className="rosetta-note">{q.recipientWords.trim()?"A reported recipient statement is available; verify it directly before concluding comprehension.":"No recipient statement entered. Ask them to explain in their own words what the message means."}</p><Link prefetch={false} href="/#perspectives" className="rosetta-actionlink">Open perspective translation tools</Link></section>
    </>}
   </div>
   <aside className="rosetta-right" id="picture"><span className="rosetta-eyebrow">ONE SHARED EVIDENCE STATE</span><h2>Picture + Script</h2><p>The picture and explanation update from exactly the same user-supplied evidence.</p>
    <div className="rosetta-visual" aria-label={"Evidence map with "+audit.completeCount+" selected readings"}><div className="rosetta-center"><strong>{shorten(q.question.trim()||"Your question",80)}</strong><small>{q.discipline.trim()||"Any discipline"}</small></div>{q.observations.map(o=><div key={o.id} className={"rosetta-node "+(!o.enabled?"inactive":o.name.trim()&&o.reading.trim()?"complete":"incomplete")}><strong>{shorten(o.name.trim()||"Unspecified instrument",40)}</strong><span>{!o.enabled?"Not selected":o.reading.trim()?shorten(o.reading,85):"Reading missing"}</span><small>{o.source.trim()?"User-provided source: "+shorten(o.source,65):"No source entered"}</small></div>)}<div className="rosetta-counts"><span>{audit.completeCount} complete readings</span><span>{audit.withSource} with source names</span><span>{q.strata.length} nested layers</span></div></div>
    <div className="rosetta-script"><span className="rosetta-eyebrow">EXPLANATION · {q.depth.toUpperCase()}</span><h3>{q.question.trim()||"What would you like to investigate?"}</h3><p><strong>For:</strong> {q.audience.trim()||"Your intended audience"} · <strong>By:</strong> {q.speaker.trim()||"Not yet specified"}</p><p>{explanation}</p>{selected.length?<p>Currently considered: {selected.map(o=>o.name+" reports "+o.reading).join("; ")}. These are operator statements, not independently verified findings.</p>:<p>Add evidence above. The system will not manufacture a conclusion from an empty worksheet.</p>}<p><strong>Hypothetical factor:</strong> {(withCondition?q.activeIngredient:q.withoutIngredient).trim()||"No factor entered"}. This comparison does not identify causation.</p><p><strong>Next inquiry:</strong> {audit.unresolved[0]||"Challenge alternative explanations and examine original records."}</p></div>
    <div className="rosetta-uncertain"><strong>What remains unresolved?</strong>{audit.unresolved.length?audit.unresolved.slice(0,4).map((item,i)=><p key={i}>{item}</p>):<p>Validate the original sources and independently assess competing explanations.</p>}{audit.invalidCounts.length>0&&<p>Invalid denominators: {audit.invalidCounts.join(", ")}</p>}{audit.inactiveNames.length>0&&<p>Hidden instruments: {audit.inactiveNames.join(", ")}</p>}</div>
    <button className="rosetta-download" type="button" onClick={download}>Export full review with caveats</button>{notice&&<p role="status" className="rosetta-note">{notice}</p>}
    <p className="rosetta-footnote">This is a self-directed public investigation; it does not claim AI reasoning, real-time retrieval, private persistence, statistical validity, a verified causal result, or human approval.</p>
    <div className="rosetta-links"><Link prefetch={false} href="/research-program">Research pathways</Link><Link prefetch={false} href="/planning?view=knowledge">Organization knowledge</Link><a href="https://www.bettersciencelab.com/" target="_blank" rel="noopener noreferrer">BetterScience Lab</a></div>
   </aside>
  </div>
 </main>;
}
