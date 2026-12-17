import assert from "node:assert/strict";
import test from "node:test";
import {serviceGuidance} from "../lib/service-guidance";

const cases:[string,boolean,string][]=[
  ["The clinic will not provide a Spanish interpreter",false,"www.hhs.gov"],
  ["La clínica no ofrece intérprete",true,"www.hhs.gov"],
  ["My SNAP was denied, what evidence should I provide?",false,"www.usa.gov/food-stamps"],
  ["The agency won't answer my calls",false,"www.211.org"],
  ["My caseworker hasn't called back",false,"www.211.org"],
  ["The benefits office is not responding",false,"www.211.org"],
  ["My caseworker does not respond",false,"www.211.org"],
  ["The clinic is not responding to my messages",false,"www.211.org"],
  ["My SNAP was denied. Can I appeal?",false,"www.usa.gov/food-stamps"],
  ["They cut off my Medicaid. How do I challenge it?",false,"www.medicaid.gov"],
  ["I was fired because I am pregnant",false,"www.eeoc.gov"],
  ["The bus won't let me board with a wheelchair",false,"www.transit.dot.gov"],
  ["I called the agency you recommended but nobody called me back",false,"www.211.org"],
  ["Me negaron los cupones de comida, ¿cómo puedo apelar?",true,"www.usa.gov/food-stamps"],
  ["I can't get an interpreter for my appointment",false,"www.hhs.gov"],
  ["No me dejan subir al autobús con mi silla de ruedas",true,"www.transit.dot.gov"],
  ["Me despidieron por mi discapacidad",true,"www.eeoc.gov"],
  ["I need help with child care",false,"www.usa.gov/child-care-head-start"],
  ["My child's IEP was denied",false,"www.usa.gov/special-education"],
  ["I need a doctor but I am uninsured",false,"findahealthcenter.hrsa.gov"],
  ["My electricity is being shut off",false,"www.usa.gov/help-with-utility-bills"],
  ["I can't use the application with my screen reader",false,"www.ada.gov"],
  ["Necesito un abogado para el desalojo",true,"www.lsc.gov"],
  ["Necesito comida para hoy",true,"www.usa.gov/food-help"],
  ["I need transportation to work",false,"www.211.org"],
  ["I lost my job",false,"www.usa.gov/unemployment-benefits"],
  ["I was denied benefits",false,"www.usa.gov/state-social-services"],
  ["Two caseworkers gave me different answers",false,"www.211.org"],
  ["Me cortaron Medicaid",true,"www.medicaid.gov"],
];
test("US service pathways identify appropriate organizations without echoing the question",()=>{
  for(const [q,es,source] of cases){
    const result=serviceGuidance(q+" user@example.org");
    assert.ok(result,q);
    assert.equal(result.es,es,q);
    const g=result.guidance;
    assert.equal(g.kind,"REVIEWED_GENERAL_GUIDANCE");
    assert.ok(g.sources.some(s=>s.url.startsWith("https://"+source)),q);
    assert.doesNotMatch(JSON.stringify(result),/user@example/);
    assert.ok(g.steps.every(step=>g.sources[step.source]?.url.startsWith("https://")),q);
    assert.match(g.scope,es?/No se ha contactado/:/No one has been contacted/);
  }
});
test("concurrent needs retain separate next steps and never imply completion",()=>{
  const g=serviceGuidance("I need housing and a job")!.guidance;
  assert.deepEqual(g.steps.map(s=>s.title),["Rental help","Find work"]);
  const combined=serviceGuidance("I have no food and my SNAP was denied. Nobody called me back.")!.guidance;
  assert.deepEqual(combined.steps.map(s=>s.title),["Food assistance","SNAP","Another way to get help"]);
  assert.match(combined.steps[1].description,/fair hearing/);
  assert.match(combined.steps[2].measure,/callback date/);
  assert.match(serviceGuidance("Me negaron los cupones de comida")!.guidance.steps[0].description,/audiencia imparcial/);
  assert.match(serviceGuidance("I got conflicting information")!.guidance.steps[0].description,/supervisor/);
});
test("preserve safety, evidence, local journeys and questions needing specific provider verification",()=>{
  for(const q of [
    "I need housing but I can't breathe","My SNAP was denied and I have chest pain",
    "Necesito vivienda y tengo dolor de pecho","I need a lawyer for domestic violence",
    "I need help with rent and I am pregnant with a severe headache","I need a job "+"x".repeat(2401),
    "Where can I find a dental clinic near me?","Which clinics accept Medicaid in Harris County?",
    "I need a systematic review of rental assistance","I need grant proposals for education",
    "My child is not responding", "The app is not responding", "What is a wheelchair?","Food stamp research","I need a ride home","My fridge is empty",
    "I need child care pickup after my shift ends","I need help making payroll",
  ]) assert.equal(serviceGuidance(q),null,q.slice(0,80));
});
