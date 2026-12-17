import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {publicQuestion,publicInquiryIntent,publicAiModel,publicSourceLeads,publicResearchQueries,publicInquiryCapacity,publicPanoramaHandoff} from "../lib/public-inquiry";
import {COUNCIL_JOURNEYS,PANORAMA_STAKEHOLDERS,councilJourneyQuestion,panoramaJourneyQuestion} from "../lib/council-stakeholder-journeys";

test("anonymous public question accepts valid nonsensitive text without requiring an account",()=>{
 const q=publicQuestion("How does evidence change an implementation decision?");
 assert.equal(q.ok,true);if(q.ok)assert.equal(q.question,"How does evidence change an implementation decision?");
});
test("public question rejects empty/oversize/identifying private information",()=>{
 for(const item of ["", "short","a".repeat(3001),"What about John@example.org?", "My MRN: A912302 diagnosis", "Patient DOB: 01/01/2000 and medicine"]){
  const result=publicQuestion(item);
  assert.equal(result.ok,false,"must reject "+item.slice(0,25));
 }
});
test("scholarly scope refuses recognized official-source decisions while ordinary question handoffs retain the text",()=>{
 for(const question of [
  "Which grants are currently open in Texas?",
  "How can a Canadian nonprofit find grants?",
  "How can a nonprofit in Kenya apply for grants?",
  "Is our nonprofit eligible for this grant?",
  "What are the eligibility requirements for housing benefits?",
  "According to research, is my organization eligible for this grant?",
  "Where can I find a free dental clinic near me?",
  "Which clinics are accepting patients?",
  "Find nearby transportation services.",
  "What are the current rules for school accommodations in Connecticut?",
  "Which regulations apply to a nonprofit in Canada?",
  "Review the literature on grant funding; then find grants in Canada.",
  "Which studies are relevant, and find dental clinics near me?",
 ]){
  const scoped=publicQuestion(question,"Standard","SCHOLARLY_ABSTRACTS");
  assert.equal(scoped.ok,false,question);
  if(!scoped.ok){assert.equal(scoped.code,"AUTHORITATIVE_SOURCE_REQUIRED");assert.match(scoped.message,/scholarly abstracts/);assert.match(scoped.message,/No external search or AI request was made/);}
  const ordinary=publicQuestion(question);
  assert.equal(ordinary.ok,true,"source requirements must not change general input validation");
  if(ordinary.ok)assert.equal(ordinary.question,question);
  assert.equal(publicPanoramaHandoff(question,"Simple").ok,true,"preparation remains distinct from scholarly dispatch");
 }
});
test("literature questions about funding, eligibility barriers, local services and policy remain in scope",()=>{
 for(const question of [
  "What does research say about barriers to grant eligibility?",
  "Review the literature on grant funding and implementation outcomes.",
  "What evidence shows the effects of housing benefit eligibility on health?",
  "Which studies show effective interventions to improve access to local dental services?",
  "What is the impact of state regulations on service access?",
  "How does Medicaid eligibility affect healthcare access?",
  "What does research say about how nonprofits find grants?",
  "Which studies compare strategies that help patients find affordable dental clinics?",
  "Review the literature on how communities find local housing services.",
  "Which synthetic implementation strategies support community education outcomes?",
 ])assert.equal(publicQuestion(question,"Standard","SCHOLARLY_ABSTRACTS").ok,true,question);
});
test("all 84 story-role inquiries and 84 three-role compositions retain their research and coordination scope",()=>{
 let singleCount=0,composedCount=0;
 for(const journey of COUNCIL_JOURNEYS)for(let i=0;i<PANORAMA_STAKEHOLDERS.length;i++){
  const primary=PANORAMA_STAKEHOLDERS[i];
  const question=councilJourneyQuestion(journey.id,primary.id);
  const single=publicQuestion(question,"Standard","SCHOLARLY_ABSTRACTS");
  assert.equal(single.ok,true,`${journey.id}/${primary.id}`);
  if(single.ok)assert.equal(single.question,question);
  singleCount++;
  const additions=[1,2].map(n=>PANORAMA_STAKEHOLDERS[(i+n)%PANORAMA_STAKEHOLDERS.length].id);
  const composed=panoramaJourneyQuestion(journey.id,primary.id,additions,{setting:"Community partnerships",place:"Local services and care access",audience:"Households, providers and funders",purpose:"Research a feasible coordination plan"});
  const checked=publicQuestion(composed,"Standard","SCHOLARLY_ABSTRACTS");
  assert.equal(checked.ok,true,`${journey.id}/${primary.id} with ${additions.join(", ")}`);
  if(checked.ok)assert.equal(checked.question,composed);
  composedCount++;
 }
 assert.equal(singleCount,84);assert.equal(composedCount,84);
});
test("story framing never exempts an appended concrete eligibility, availability or governing-rule request",()=>{
 for(const journey of COUNCIL_JOURNEYS)for(const stakeholder of PANORAMA_STAKEHOLDERS){
  const story=councilJourneyQuestion(journey.id,stakeholder.id);
  for(const request of ["Is this household eligible for housing benefits?","Which dental clinics in Jackson are accepting patients now?","What current laws govern school accommodations in Connecticut?"]){
   const checked=publicQuestion(story+"\n"+request,"Standard","SCHOLARLY_ABSTRACTS");
   assert.equal(checked.ok,false,`${journey.id}/${stakeholder.id}: ${request}`);
   if(!checked.ok)assert.equal(checked.code,"AUTHORITATIVE_SOURCE_REQUIRED");
  }
 }
});
test("public provider selection never implicitly selects a fallback or retired or implicit vendor",()=>{
 assert.equal(publicAiModel({DIS_AI_TRANSPORT:"openrouter",AI_GATEWAY_MODEL:"openai/gpt-5-4-mini"}),"openai/gpt-5-4-mini");
 assert.equal(publicAiModel({DIS_AI_TRANSPORT:"openrouter",AI_GATEWAY_MODEL:""}),null);
 assert.equal(publicAiModel({DIS_AI_TRANSPORT:"direct",AI_GATEWAY_MODEL:"openai/gpt-5-4-mini"}),null);
 assert.equal(publicAiModel({DIS_AI_TRANSPORT:"openrouter",AI_GATEWAY_MODEL:"evil/path/other"}),null);
});
test("only nonempty public HTTPS scholarly passages are passed to a public model",()=>{
 const records=[
  {id:"S1",title:"Evidence one",url:"https://doi.org/10.0000/test",abstract:"This is a hypothetical public research passage.",year:2025},
  {id:"S2",title:"Empty",url:"https://example.org",abstract:null,year:2025},
  {id:"E1",title:"Private",url:"https://example.org",abstract:"Do not transfer",year:2025},
  {id:"S3",title:"Insecure",url:"http://example.org",abstract:"Do not transfer",year:2025}
 ];
 const leads=publicSourceLeads(records);
 assert.deepEqual(leads.map(x=>x.id),["S1"]);
 assert.equal(leads[0].abstract,records[0].abstract);
});
test("public depth budgets increase meaningfully and remain bounded",()=>{
 assert.deepEqual(["Quick","Standard","Deep","Research"].map(depth=>publicInquiryCapacity(depth).maxOutputTokens),[1000,2000,4000,6000]);
 assert.deepEqual(["Quick","Standard","Deep","Research"].map(depth=>publicInquiryCapacity(depth).questionCharacters),[1000,3000,6000,10000]);
 assert.equal(publicQuestion("a".repeat(10000),"Research").ok,true);
 assert.equal(publicQuestion("a".repeat(10001),"Research").ok,false);
 assert.equal(publicQuestion("a".repeat(1001),"Quick").ok,false);
});
test("public API enforces same-origin consent and optional identity cannot authorize private records",()=>{
 const src=readFileSync("app/api/public-inquiry/route.ts","utf8");
 assert.match(src,/sameOriginRequestFailure\(req\)/);
 assert.match(src,/allowExternalResearch!==true/);
 assert.match(src,/publicQuestion\(data\?\.prompt,capacity.depth\)/);
 assert.match(src,/publicCaller\(req,secret,verifiedSubject\)/);
 assert.doesNotMatch(src,/requestNeonInference|getVercelOidcToken|ai-gateway\.vercel\.sh/);
});
test("existing public Council UI uses the public endpoint and permits deeper saves only for authenticated accepted drafts",()=>{
 const src=readFileSync("app/council-lab.tsx","utf8");
 const page=readFileSync("app/page.tsx","utf8");
 assert.match(src,/usePrivate\?"\/api\/council":"\/api\/public-inquiry"/);
 assert.match(src,/\{usePrivate&&answerVisible&&<div className="case-save"/);
 assert.match(src,/async function saveCurrentCase\(\)\{if\(!usePrivate\|\|!result\|\|!answerVisible\)return;/);
 assert.match(page,/authenticated=\{Boolean\(userId\)\}/);
 assert.doesNotMatch(src,/loading\|\|!privateReady\|\|prompt/);
});

test("full natural-language scientific request searches real topic terms, not instructions",()=>{
 const question="According to recent peer-reviewed research, which implementation strategies improve follow-up colonoscopy completion after a positive fecal immunochemical test (FIT)? Distinguish the evidence from uncertainty and cite supporting source links.";
 const q=publicResearchQueries(question);
 assert.deepEqual(q,["colonoscopy completion positive fecal immunochemical test fit","follow-up colonoscopy fit"]);
 assert.equal(q.length,2);
 for(const phrase of q){
  assert.ok(!phrase.includes("distinguish"),"instructions must not contaminate the search");
  assert.ok(!phrase.includes("peer-reviewed"),"scientific boilerplate must not constrain term search");
 }
});
test("unknown domains use the user's terms, never fabricated synonyms or paid search",()=>{
 const q=publicResearchQueries("How can a small nonprofit improve workforce retention and scheduling?");
 assert.ok(q[0]?.includes("workforce"));
 assert.ok(q[0]?.includes("retention"));
 assert.ok(q.length<=2);
 assert.deepEqual(publicResearchQueries("What is it?"),[]);
});
test("public API performs no more than two scientific searches before model availability",()=>{
 const source=readFileSync("app/api/public-inquiry/route.ts","utf8");
 assert.match(source,/publicResearchQueries\(question\)/);
 assert.match(source,/for\(const query of queries\)/);
 assert.match(source,/admitPublicSources\(question,rawCandidates,capacity.depth,sourceAudit\)/);
 assert.match(source,/sources.length>=capacity.maxSources/);
 assert.match(source,/scholarlyQueries:plan.route==='SCHOLARLY'\?attempted:\[\]/);
 assert.doesNotMatch(source,/research\(question\)/);
});


test("bounded source intent distinguishes official decisions from explanation, research and planning",()=>{
 const examples:Array<[string,ReturnType<typeof publicInquiryIntent>]>=[
  ["What is an implementation strategy?","GENERAL_EXPLANATION"],
  ["What do studies show about school mental health access?","SCIENTIFIC_RESEARCH"],
  ["Plan a feasible coordination pilot and name evidence needed.","DECISION_PLANNING"],
  ["What grants can pay for dental equipment for a nonprofit in Georgia?","OFFICIAL_FUNDING"],
  ["How does my nonprofit register for a federal grant?","OFFICIAL_FUNDING"],
  ["Find U.S. federal grants for dental equipment.","OFFICIAL_FUNDING"],
  ["Which clinics accept Medicaid in Harris County?","SERVICE_DISCOVERY"],
  ["Browse unfiltered public veteran resources.","SERVICE_DISCOVERY"],
  ["Search Federal Register notices about dental equipment.","OFFICIAL_RULES"],
 ];
 for(const [question,expected] of examples)assert.equal(publicInquiryIntent(question),expected,question);
});

test("public research keeps Spanish and Unicode concepts intact, including decomposed accents",()=>{
 const spanish="¿Qué intervenciones mejoran la atención después del parto?";
 assert.equal(publicInquiryIntent(spanish),"SCIENTIFIC_RESEARCH");
 assert.deepEqual(publicResearchQueries(spanish.normalize("NFD")),["atención después parto"]);
 assert.deepEqual(publicResearchQueries("¿Qué evidencia existe sobre la hipertensión posparto?"),["hipertensión posparto"]);
 assert.deepEqual(publicResearchQueries("What evidence shows whether transportation improves postpartum follow-up?"),["transportation postpartum follow-up"]);
 assert.deepEqual(publicResearchQueries("研究 産後ケア"),["研究 産後ケア"]);
 assert.deepEqual(publicResearchQueries("What evidence supports β-blockers after COVID-19?"),["β-blockers covid-19"]);
});
test("research declines empty topic prompts and protects Spanish decision boundaries",()=>{
 for(const q of ["¿Qué evidencia existe?", "What evidence shows whether it works?", "¿Qué estudios hay?", "🔎 2026", "Please show the latest research."])assert.deepEqual(publicResearchQueries(q),[],q);
 for(const [q,kind] of [
  ["¿Qué estudios hay? Busca una clínica cerca de mí.","SERVICE_DISCOVERY"],
  ["Necesito transporte para una cita médica.","SERVICE_DISCOVERY"],
  ["Busca subvenciones disponibles para investigación.","OFFICIAL_FUNDING"],
  ["¿Qué leyes vigentes se aplican a la investigación?","OFFICIAL_RULES"]
 ] as const){
  assert.equal(publicInquiryIntent(q),kind,q);
  assert.equal(publicQuestion(q,"Standard","SCHOLARLY_ABSTRACTS").ok,false,q);
 }
 assert.equal(publicInquiryIntent("¿Qué estudios hay sobre transporte para citas médicas?"),"SCIENTIFIC_RESEARCH");
});
