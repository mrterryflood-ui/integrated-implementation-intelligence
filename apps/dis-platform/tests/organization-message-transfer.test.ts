import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ORGANIZATION_MESSAGE_MAX_CHARS,prepareOrganizationMessageDraft} from "../lib/organization-message-transfer";
test("exact 8,000-character scientific draft is retained byte-for-byte",()=>{
 const content="Research finding: "+("A".repeat(ORGANIZATION_MESSAGE_MAX_CHARS-"Research finding: ".length));
 const r=prepareOrganizationMessageDraft(content);
 assert.equal(r.ok,true);
 if(r.ok){assert.equal(r.body,content);assert.equal(r.length,8000);}
});
test("9,000-character source cannot be silently truncated or inserted",()=>{
 const source="Stakeholder observations: "+"漢".repeat(9000-("Stakeholder observations: ".length));
 const r=prepareOrganizationMessageDraft(source);
 assert.equal(r.ok,false);
 if(!r.ok){assert.equal(r.length,9000);assert.equal(r.limit,8000);assert.match(r.message,/Nothing was inserted or shortened/);}
});
test("full recipient attribution is preserved without rewriting",()=>{
 const source="Observed 2026-11-28\nRecipient: said 'Not yet approved'\nMethod: study protocol";
 const r=prepareOrganizationMessageDraft(source);
 assert.ok(r.ok);if(r.ok)assert.equal(r.body,source);
});
test("empty drafts are rejected without producing empty organization messages",()=>{
 const r=prepareOrganizationMessageDraft("    ");
 assert.equal(r.ok,false);if(!r.ok)assert.match(r.message,/no current draft/i);
});
test("actual collaboration component uses the same bounded nontruncating handoff on insertion and post",()=>{
 const code=readFileSync("app/perspective-collaboration.tsx","utf8");
 assert.match(code,/prepareOrganizationMessageDraft\(draftText\)/);
 assert.match(code,/prepareOrganizationMessageDraft\(message\)/);
 assert.match(code,/body:prepared\.body/);
 assert.doesNotMatch(code,/draftText\.slice\(/);
 assert.match(code,/role="alert"/);
});
