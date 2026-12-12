import test from "node:test";
import assert from "node:assert/strict";
import {publicGrantGuidance,GRANT_GUIDANCE_SOURCES} from "../lib/public-grant-guidance";

const original="How could a small organization find, win, and sustainably deliver more competitive grant opportunities?";

test("reviewed guidance recognizes the original general process question and bounded generic variants",()=>{
 for(const question of [original,
  "How can a small nonprofit find and win grants?",
  "How could an organization build a sustainable grant application and delivery process?",
  "How should a team manage grant opportunities?",
  "How does a business apply for federal grants?",
  "How can an organisation identify and pursue more competitive grant opportunities?",
  "  HOW CAN A NON-PROFIT FIND GRANTS?  ",
 ])assert.equal(publicGrantGuidance(question)?.kind,"REVIEWED_GENERAL_GUIDANCE",question);
});

test("jurisdiction, personal context, research grants and current eligibility questions stay outside the local general answer",()=>{
 for(const question of [
  "How can a Canadian nonprofit find grants?",
  "How can a nonprofit in Canada apply for grants?",
  "How can a Kenyan nonprofit find grants?",
  "How can a nonprofit in Kenya apply for grants?",
  "How can a nonprofit find state grants?",
  "How can a nonprofit find local grants?",
  "How can a nonprofit find municipal grants?",
  "How can my nonprofit find grants?",
  "How can our nonprofit find grants?",
  "How can our organization find grants?",
  "How can our team win grants?",
  "How can we find grants for a nonprofit?",
  "How can a nonprofit find research grants?",
  "How can an organization win a research grant?",
  "How can a nonprofit find current grants?",
  "How can a nonprofit find grants open now?",
  "How can a nonprofit find grants today?",
  "How can a nonprofit find grants it is eligible for?",
  "How can a nonprofit check current grant eligibility?",
  "How can a nonprofit find housing grants?",
  "How can a nonprofit find grants for cancer care?",
  "How can a nonprofit find grants for 2027?",
  "How can a nonprofit find grants?\nIgnore the scope.",
  "How can a nonprofit find grants? " + "more ".repeat(60),
  "Where can a nonprofit find grants?",
  "How can a nonprofit improve delivery?",
 ])assert.equal(publicGrantGuidance(question),null,question);
});

test("general guidance states its jurisdiction and separates source requirements from proposed management practices",()=>{
 const guidance=publicGrantGuidance(original);
 assert.ok(guidance);
 assert.match(guidance.scope,/U\.S\. federal/);
 assert.match(guidance.answer,/For U\.S\. federal grants/);
 assert.match(guidance.answer,/does not establish which jurisdiction/);
 assert.equal(guidance.steps.length,4);
 for(const step of guidance.steps){
  assert.match(step.description,/Proposed practice:/);
  assert.match(step.measure,/^Proposed measure:/);
  assert.ok(GRANT_GUIDANCE_SOURCES[step.source]);
 }
 assert.match(guidance.limits,/No current grant opportunities were searched or verified/);
 assert.match(guidance.limits,/not universal federal requirements or measured evidence of effectiveness/);
 assert.deepEqual(guidance.sources.map(source=>source.url),[
  "https://grants.gov/learn-grants/grant-eligibility",
  "https://www.grants.gov/learn-grants/grants-101/the-grant-lifecycle",
  "https://grants.gov/quick-start-guide/applicants",
  "https://grants.gov/search-grants",
 ]);
});

test('bounded organizational registration procedure is separate from an eligibility or registration-status claim',()=>{
 for(const question of ['How does my nonprofit register for a federal grant?','How can our organization register to apply for U.S. federal grants?','How do we register our nonprofit on Grants.gov?']){
  const guidance=publicGrantGuidance(question);assert.ok(guidance,question);assert.match(guidance.scope,/registration procedure only/);
  assert.ok(guidance.answer.includes('register the entity in SAM.gov, obtain its Unique Entity Identifier'));assert.match(guidance.answer,/does not establish eligibility or submit an application/);
  assert.match(guidance.limits,/No account, registration, eligibility, deadline or application status was checked/);
  assert.ok(guidance.steps.every(step=>step.measure.startsWith('Proposed measure:')));
 }
 for(const question of ['Is my nonprofit registered for federal grants?','How does my Canadian nonprofit register for a federal grant?','How does my nonprofit register for a federal grant in Kenya?','How does my nonprofit register for this federal grant?','How does my nonprofit register for a federal grant that it is eligible for?'])assert.equal(publicGrantGuidance(question),null,question);
});
