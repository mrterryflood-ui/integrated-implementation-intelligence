import test from "node:test";
import assert from "node:assert/strict";
import {DISCIPLINE_ASSURANCE_PROFILES,buildDisciplineAssurancePlan} from "../lib/consultation-focus";
import {MEMBERS} from "../lib/council";
import {assemble} from "../lib/council-assembly";

test("all profiles retain distinct evidence, execution, acceptance and sustainment controls",()=>{
 const plan=buildDisciplineAssurancePlan(null);
 assert.equal(plan.mode,"ALL_CONSIDERED");
 assert.equal(plan.state,"PLANNING_NOT_EXECUTED");
 assert.equal(plan.profiles.length,DISCIPLINE_ASSURANCE_PROFILES.length);
 assert.ok(plan.profiles.length>=12);
 assert.equal(new Set(plan.profiles.map(p=>p.id)).size,plan.profiles.length);
 const groups=new Set(MEMBERS.map(m=>m.group));
 for(const p of plan.profiles){
  for(const field of [p.stakeholders,p.evidence,p.methods,p.execution,p.pressure,p.acceptance,p.sustainment])assert.ok(field.length>30,p.id);
  assert.ok(p.groups.every(g=>groups.has(g)),p.id);
 }
 assert.deepEqual(plan.councilGroups,[...groups].sort());
});

test("planning focus drives real council assembly without dropping shared controls",()=>{
 const selected=buildDisciplineAssurancePlan(["contracts","manufacturing"]);
 assert.equal(selected.mode,"USER_SELECTED");
 assert.deepEqual(selected.profiles.map(p=>p.id),["contracts","manufacturing"]);
 assert.deepEqual(selected.mandatoryControls,buildDisciplineAssurancePlan(null).mandatoryControls);
 const roster=assemble({prompt:"Evaluate production workforce capacity for a contract",count:8,focusGroups:selected.councilGroups});
 assert.equal(roster.errors.length,0);
 for(const group of selected.councilGroups)assert.ok(roster.primary.some(m=>m.group===group),group);
 assert.ok(roster.red.every(m=>!roster.primary.some(p=>p.id===m.id)));
 assert.equal(selected.state,"PLANNING_NOT_EXECUTED");
});

test("software assurance remains explicit and stronger than generic planning",()=>{
 const [profile]=buildDisciplineAssurancePlan(["software"]).profiles;
 for(const requirement of ["IRON-ENG-001","ISS-EBEAS","Playwright","HoundDog","Bugbot","99.9%","three batches of 100","zero critical failures","Weekly advisory review"]){
  assert.ok(Object.values(profile).join(" ").includes(requirement),requirement);
 }
 const science=buildDisciplineAssurancePlan(["science"]).profiles[0];
 assert.ok(science.acceptance.includes("reproducible analysis"));
 assert.ok(!science.acceptance.includes("99.9%"));
});

test("empty, duplicate and unknown profiles fail closed instead of pretending coverage",()=>{
 for(const ids of [[],["unknown"],["software","software"]])assert.throws(()=>buildDisciplineAssurancePlan(ids));
});

test("every discipline retains evidence and owner-review semantics without another mandatory human",()=>{
 const plan=buildDisciplineAssurancePlan(null);
 assert.ok(plan.mandatoryControls.some(c=>c.includes("Owner may be sole human reviewer")));
 assert.ok(plan.mandatoryControls.some(c=>c.includes("Adversarial challenge")));
 assert.equal(plan.state,"PLANNING_NOT_EXECUTED");
 assert.match(plan.profiles.find(p=>p.id==="software")!.acceptance,/owner or authorized reviewer acceptance/);
});
