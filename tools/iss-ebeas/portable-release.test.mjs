// Synthetic cryptographic denial/acceptance fixtures; never product evidence.
import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,sign} from "node:crypto";
import {mkdtempSync,writeFileSync,readFileSync,rmSync,symlinkSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {FORMAT,sha256,verifyPortablePacket} from "./portable-release.mjs";
const repo="mrterryflood-ui/finlitspark", revision="a".repeat(40), project="b".repeat(64);
const roles=["builder","reviewer","owner"];
function stable(v){if(Array.isArray(v))return v.map(stable);if(v&&typeof v==="object")return Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])]));return v;}
function fixture(t,{ownerReviews=false,repository=repo}={}) {
 const directory=mkdtempSync(join(tmpdir(),"iss-portable-test-")); t.after(()=>rmSync(directory,{recursive:true,force:true}));
 const pair=Object.fromEntries(roles.map(role=>[role,generateKeyPairSync("ed25519")]));
 const p={format:FORMAT,repository,projectIdSha256:project,roles:Object.fromEntries(roles.map(role=>[role,{
   principal:"fixture-"+role,publicKeyPem:pair[role].publicKey.export({type:"spki",format:"pem"})}]))};
 if(ownerReviews){pair.reviewer=pair.owner;p.roles.reviewer={...p.roles.owner};}
 const policyBytes=Buffer.from(JSON.stringify(p)), policySha256=sha256(policyBytes);
 const now=Date.now(), sourceDigest="c".repeat(64), validationDigest="d".repeat(64);
 const ids=["G0-INVOCATION","G1-MANIFEST","G2-RISK-PROFILE","G3-SOURCE-SCOPE","G4-TRACEABILITY","G4-VALIDATION-INPUTS",
 "G5-RUNTIME-ARTIFACTS","G6-REVISION","G7-EXECUTED-EVIDENCE","G8-IRON-ACCEPTANCE"];
 const detail={"G3-SOURCE-SCOPE":{sourceDigest},"G4-VALIDATION-INPUTS":{validationDigest},
 "G7-EXECUTED-EVIDENCE":{evidenceSha256:"e".repeat(64)},
 "G6-REVISION":{revision,source:"git"},"G8-IRON-ACCEPTANCE":{receiptConsistency:"PASSED"}};
 const receipt={stage:"evidence",status:"PASS",releaseReadiness:"PROVENANCE_PENDING",revision,revisionSource:"git",platformId:repository===repo?"iss-finlitspark":"iss-tradespark-pro",
 signature:"UNSIGNED_LOCAL_RECEIPT",deployment:"NOT_ESTABLISHED",storeApproval:"NOT_ESTABLISHED",timestamp:new Date(now-1000).toISOString(),
 checks:ids.map(id=>({id,status:"PASSED",detail:detail[id]??{fixture:true}}))};
 receipt.sha256Attestation=sha256(JSON.stringify(stable(receipt)));
 const files={[repository===repo?"frontend.zip":"runtime.zip"]:Buffer.from("synthetic archive bytes"),"activate.mjs":Buffer.from("throw new Error('fixture must not execute')"),
 ...(repository===repo?{"check-auth-backend.mjs":Buffer.from("synthetic"),"production-backend.mjs":Buffer.from("synthetic"),"static-archive.py":Buffer.from("synthetic")}: {"archive.py":Buffer.from("synthetic")}),
 "evidence-receipt.json":Buffer.from(JSON.stringify(receipt))};
 const m={format:FORMAT,repository,revision,projectIdSha256:project,policySha256,
 issuedAt:new Date(now).toISOString(),expiresAt:new Date(now+86400000).toISOString(),buildRecipe:"ISS-LOCAL-LOCKED-BUILD-V1",
 sourceDigest,validationDigest,evidenceSha256:"e".repeat(64),roles:Object.fromEntries(roles.map(r=>[r,p.roles[r].principal])),
 files:Object.fromEntries(Object.entries(files).map(([name,b])=>[name,{bytes:b.length,sha256:sha256(b)}]))};
 for(const [name,b] of Object.entries(files))writeFileSync(join(directory,name),b);
 const args={directory,repository,revision,projectIdSha256:project,policyBytes,policySha256,now};
 function resign(){
  const b=Buffer.from(JSON.stringify(m));writeFileSync(join(directory,"manifest.json"),b);
  for(const r of roles)writeFileSync(join(directory,r+".sig"),sign(null,b,pair[r].privateKey));
  args.manifestSha256=sha256(b);
 }
 resign();return {args,m,p,pair,resign,receipt};
}
test("portable verifier checks independently signed exact byte snapshots without executing them",t=>{
 const x=fixture(t),v=verifyPortablePacket(x.args);assert.equal(v.manifest.revision,revision);
 assert.equal(v.data.get("frontend.zip").toString(),"synthetic archive bytes");
});
test("the authorized owner may review and approve with the same pinned key while the builder remains separate",t=>{
 const x=fixture(t,{ownerReviews:true}),v=verifyPortablePacket(x.args);
 assert.equal(v.manifest.roles.reviewer,v.manifest.roles.owner);
 assert.notEqual(v.manifest.roles.builder,v.manifest.roles.owner);
});
for(const role of ["reviewer","owner"])test("owner review does not waive the required "+role+" signature file",t=>{
 const x=fixture(t,{ownerReviews:true});rmSync(join(x.args.directory,role+".sig"));
 assert.throws(()=>verifyPortablePacket(x.args),{code:"ENOENT"});
});
test("TradeSpark portable packets preserve their own artifact and activation contract",t=>{
 const x=fixture(t,{ownerReviews:true,repository:"mrterryflood-ui/tradespark-pro"});
 const v=verifyPortablePacket(x.args);
 assert.ok(v.data.has("runtime.zip"));assert.ok(v.data.has("archive.py"));assert.equal(v.data.has("frontend.zip"),false);
});
for(const [name,mutate,expected] of [
 ["wrong source pin",x=>x.args.revision="f".repeat(40)],
 ["wrong owner envelope pin",x=>x.args.manifestSha256="f".repeat(64)],
 ["wrong host",x=>x.args.projectIdSha256="f".repeat(64)],
 ["wrong product",x=>x.args.repository="mrterryflood-ui/tradespark-pro"],
 ["wrong policy pin",x=>x.args.policySha256="f".repeat(64)],
 ["expired approval",x=>x.args.now+=2*86400000],
 ["missing reviewer",x=>rmSync(join(x.args.directory,"reviewer.sig"))],
 ["tampered artifact",x=>writeFileSync(join(x.args.directory,"frontend.zip"),"tampered")],
 ["tampered activation code",x=>writeFileSync(join(x.args.directory,"activate.mjs"),"tampered")],
 ["wrong signer",x=>writeFileSync(join(x.args.directory,"owner.sig"),readFileSync(join(x.args.directory,"builder.sig")))],
 ["signed wrong revision",x=>{x.m.revision="f".repeat(40);x.resign();}],
 ["validly signed post-gate evidence substitution",x=>{x.m.evidenceSha256=sha256(Buffer.from("changed after G7"));x.resign();},/EVIDENCE_GATE_BINDING_MISMATCH/],
 ["signed extra payload",x=>{x.m.files["evil.mjs"]={bytes:1,sha256:"f".repeat(64)};x.resign();}],
 ["signed false receipt",x=>{const b=Buffer.from(JSON.stringify({...x.receipt,status:"FAIL"}));writeFileSync(join(x.args.directory,"evidence-receipt.json"),b);x.m.files["evidence-receipt.json"]={bytes:b.length,sha256:sha256(b)};x.resign();}],
 ["symlink payload",x=>{const target=join(x.args.directory,"frontend.zip");rmSync(target);symlinkSync(join(x.args.directory,"activate.mjs"),target);}],
 ["same role keys",x=>{x.p.roles.owner.publicKeyPem=x.p.roles.builder.publicKeyPem;x.args.policyBytes=Buffer.from(JSON.stringify(x.p));x.args.policySha256=sha256(x.args.policyBytes);x.m.policySha256=x.args.policySha256;x.resign();}],
 ["same role identity",x=>{x.p.roles.owner.principal=x.p.roles.builder.principal;x.args.policyBytes=Buffer.from(JSON.stringify(x.p));x.args.policySha256=sha256(x.args.policyBytes);x.m.policySha256=x.args.policySha256;x.resign();}],
 ["distinct claimed reviewer and owner sharing a key",x=>{x.p.roles.reviewer.publicKeyPem=x.p.roles.owner.publicKeyPem;x.args.policyBytes=Buffer.from(JSON.stringify(x.p));x.args.policySha256=sha256(x.args.policyBytes);x.m.policySha256=x.args.policySha256;x.resign();}],
 ["normalized impossible calendar date",x=>{x.args.now=Date.parse("2026-03-02T12:00:00.000Z");x.m.issuedAt="2026-02-30T00:00:00.000Z";x.m.expiresAt="2026-03-03T00:00:00.000Z";x.resign();},/INVALID_PORTABLE_TIME/],
])test("portable rejects "+name,t=>{const x=fixture(t);mutate(x);assert.throws(()=>verifyPortablePacket(x.args),expected);});
