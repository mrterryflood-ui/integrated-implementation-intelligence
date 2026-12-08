/** Actual rendered controls and validators with synthetic dates. No participant,
 * production identity, live database or service outcome is represented. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
import {coverageUtcDay} from '../lib/coverage/calendar';
import {emptyCoveragePlan,validateCoveragePlan,COVERAGE_HELPER_PLAN_SCHEMA,type CoveragePlan} from '../lib/coverage/contracts';
import {emptyHelperContact,validateHelperContact,helperContactStatus,helperConversationBrief,type HelperContact} from '../lib/coverage/helper-contact';
import {coverageRoute} from '../lib/coverage/navigation';

// Reuse the existing component-test approach. CSS is not the instrument for
// calendar behavior; desktop/mobile layout and assistive use remain separate.
const bundle=buildSync({stdin:{contents:"export {default as CoverageFields} from './app/coverage/coverage-fields';",resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',jsx:'automatic',loader:{'.css':'empty','.module.css':'empty'}});
const component={exports:{} as {CoverageFields:typeof import('../app/coverage/coverage-fields').default}};
new Function('module','exports','require',bundle.outputFiles[0].text)(component,component.exports,createRequire(import.meta.url));

const contact=(day:string):HelperContact=>({...emptyHelperContact(),sharingChoice:'contact-chosen',choiceDate:'2026-01-01',helperRole:'assister',channel:'phone',contactDate:'2026-01-01',response:'can-help',responseDate:'2026-01-01',responseSource:'phone-conversation',nextActor:'household',nextStep:'confirm-next-step',followUpDate:day});
const plan=(helperContact:HelperContact):CoveragePlan=>({...emptyCoveragePlan(),schemaVersion:COVERAGE_HELPER_PLAN_SCHEMA,helperContact});

for(const [zone,instant,localDay,utcDay] of [
  ['Pacific/Kiritimati','2026-12-08T10:30:00Z','2026-12-09','2026-12-08'],
  ['America/Chicago','2026-12-08T00:30:00Z','2026-12-07','2026-12-08'],
  ['UTC','2026-12-08T00:30:00Z','2026-12-08','2026-12-08'],
  ['Pacific/Kiritimati','2026-12-31T10:30:00Z','2027-01-01','2026-12-31'],
  ['America/Chicago','2028-03-01T00:30:00Z','2028-02-29','2028-03-01'],
] as const){
  test(`rendered coverage dates and save/export agree at ${zone} ${instant}`,t=>{
    const previousZone=process.env.TZ;
    process.env.TZ=zone;
    t.mock.timers.enable({apis:['Date'],now:new Date(instant).getTime()});
    try{
      const now=new Date();
      const observedLocal=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
      assert.equal(observedLocal,localDay,'the fixture must actually cross the declared browser-calendar boundary');
      assert.equal(coverageUtcDay(now),utcDay);
      const body=plan(contact(utcDay));
      const html=renderToStaticMarkup(createElement(component.exports.CoverageFields,{value:body,onChange:()=>{}}));
      const bounds=[...html.matchAll(/type="date"[^>]*max="([^"]+)"/g)].map(match=>match[1]);
      assert.ok(bounds.length>0,'exercise the actual rendered date controls');
      for(const bound of bounds)assert.equal(bound,utcDay,'a rendered date must never offer a later day than the server accepts');
      assert.match(html,/Checklist dates use Coordinated Universal Time \(UTC\)/);
      assert.doesNotMatch(html,/Follow-up is overdue/,'a follow-up due today UTC cannot be made overdue by browser timezone');
      assert.deepEqual(validateCoveragePlan(body,now),body);
      assert.doesNotThrow(()=>helperConversationBrief(body,coverageRoute(body.state,body.year),now));
      const priorDay=coverageUtcDay(new Date(now.getTime()-86_400_000));
      const overdue=plan(contact(priorDay));
      assert.match(renderToStaticMarkup(createElement(component.exports.CoverageFields,{value:overdue,onChange:()=>{}})),/Follow-up is overdue/);
      assert.equal(helperContactStatus(overdue.helperContact!,now).overdue,true);
    }finally{
      t.mock.timers.reset();
      if(previousZone===undefined)delete process.env.TZ;else process.env.TZ=previousZone;
    }
  });
}

test('UTC midnight advances the record day without relaxing future, chronology or consent checks',()=>{
  const before=new Date('2026-12-08T23:59:59.999Z'),after=new Date('2026-12-09T00:00:00.000Z');
  const nextDay='2026-12-09';
  const h={...contact(nextDay),choiceDate:nextDay,contactDate:nextDay,responseDate:nextDay};
  assert.equal(coverageUtcDay(before),'2026-12-08');
  assert.equal(coverageUtcDay(after),nextDay);
  assert.throws(()=>validateHelperContact(h,before),/future/);
  assert.deepEqual(validateHelperContact(h,after),h);
  assert.throws(()=>validateHelperContact({...h,sharingChoice:'not-chosen'},after),/Choose to contact a helper/);
  assert.throws(()=>validateHelperContact({...h,responseDate:'2026-12-08'},after),/prior contact/);
  const body=plan(h);body.steps.help={state:'reported',responsibleRole:'self',eventDate:nextDay,dueDate:'',evidenceKind:'self-report'};
  assert.throws(()=>validateCoveragePlan(body,before),/future/);
  assert.deepEqual(validateCoveragePlan(body,after),body);
  body.steps.help.eventDate='2026-12-10';
  assert.throws(()=>validateCoveragePlan(body,after),/future/);
});

test('existing date-only records are retained without timezone conversion',()=>{
  const body=plan(contact('2026-12-08')),bytes=JSON.stringify(body);
  assert.equal(JSON.stringify(validateCoveragePlan(body,new Date('2026-12-08T23:30:00Z'))),bytes);
  assert.equal(JSON.stringify(body),bytes);
});
