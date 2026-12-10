import test from "node:test";
import assert from "node:assert/strict";
import {buildRecheckObservations,RECHECK_OBSERVATION_INTERPRETATION} from "../lib/recheck-observations";

/**
 * Precision closure test for the council reassessment input path (ledger C04, limb (b)).
 * AI-authored, unverified by human - not scientific acceptance, not clinical acceptance,
 * no patient benefit claimed or measured.
 *
 * The row it closes: "the report says the integration correction preserves evidence text,
 * numeric tokens, prior reports, and current plans". Assertion (i) below is the residual
 * defect C-S1448-3 named: a metric value posted as a 21-digit integer is re-serialised as an
 * IEEE-754 double, so it reaches the prompt with its low digits replaced by zeros. The
 * control test states why the text route is required rather than merely preferred.
 */

const saved=[
 '{"tasks":[{"id":"t-1","phase":"prepare","title":"Call the clinic about the abnormal result","why":"the result needs a follow-up test","success":"follow-up appointment booked","owner":"household","due":"2026-12-12","done":false,"evidence":"portal message","review":"none","sourceGapId":null}],',
 '"metrics":[{"id":"m-1","label":"Screening rate","baseline":41.2,"target":60,"observed":900719925474099312345,"unit":"pct","verified":false,"source":"portal","observedAt":"2026-12-09"}],',
 '"progressNotes":"called twice"}'
].join("");

test("a posted metric value arrives in the observations byte-exact",()=>{
 const observations=buildRecheckObservations(saved);
 assert.ok(observations.includes('"observed":900719925474099312345'),"the 21-digit token must survive intact");
 const parsed=JSON.parse(observations) as {metrics:Array<{observed:string|number}>};
 assert.equal(parsed.metrics.length,1);
 assert.ok(!observations.includes("900719925474099300000"),"the truncated token must not appear");
});

test("a comparator that parses numbers must disagree with the text comparator",()=>{
 // Control: this is the pre-fix behaviour, reproduced deliberately. If the two comparators
 // ever agree on this token the test above would prove nothing about the token route.
 const parsedRoute=JSON.stringify((JSON.parse(saved) as {metrics:Array<{observed:number}>}).metrics);
 const textRoute=buildRecheckObservations(saved);
 assert.ok(!parsedRoute.includes("900719925474099312345"),"the parsed route is expected to lose the token");
 assert.notEqual(parsedRoute.includes("900719925474099312345"),textRoute.includes("900719925474099312345"));
});

test("negative zero and an 18-decimal scale survive the prompt construction",()=>{
 const text='{"metrics":[{"id":"m-1","baseline":0.123456789012345678,"target":9007199254740993.000000000000001,"observed":-0}]}';
 const observations=buildRecheckObservations(text);
 assert.ok(observations.includes('"baseline":0.123456789012345678'));
 assert.ok(observations.includes('"target":9007199254740993.000000000000001'));
 assert.ok(observations.includes('"observed":-0'));
 assert.doesNotThrow(()=>JSON.parse(observations));
});

test("the saved field set is unchanged, so precision is the only difference",()=>{
 const observations=buildRecheckObservations(saved) as string;
 const parsed=JSON.parse(observations) as {status:string;independentlyVerified:boolean;interpretation:string;tasks:Array<Record<string,unknown>>;metrics:Array<Record<string,unknown>>;progressNotes:string};
 assert.equal(parsed.status,"USER_REPORTED_UNVERIFIED");
 assert.equal(parsed.independentlyVerified,false);
 assert.equal(parsed.interpretation,RECHECK_OBSERVATION_INTERPRETATION);
 assert.deepEqual(Object.keys(parsed.tasks[0]),["id","phase","title","why","success","owner","due","done","evidence","review","sourceGapId"]);
 assert.deepEqual(Object.keys(parsed.metrics[0]),["id","label","baseline","target","observed","unit","verified","source","observedAt"]);
 assert.equal(parsed.progressNotes,"called twice");
});

test("a blank playbook yields explicit nulls rather than an empty object",()=>{
 for(const value of [null,undefined,"   "]){
  const parsed=JSON.parse(buildRecheckObservations(value)) as {tasks:unknown;metrics:unknown;progressNotes:unknown};
  assert.equal(parsed.tasks,null);
  assert.equal(parsed.metrics,null);
  assert.equal(parsed.progressNotes,null);
 }
});
