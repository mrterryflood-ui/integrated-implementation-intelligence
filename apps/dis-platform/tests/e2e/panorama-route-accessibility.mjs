/** Actual candidate titles and keyboard navigation only. This does not replace
 * a screen-reader evaluation or establish overall WCAG conformance. */
import assert from 'node:assert/strict';

export const routeAccessibilitySources=[
 'app/council/page.tsx','app/integrations/page.tsx','app/planning/page.tsx',
 'app/rosetta/layout.tsx','app/research-program/layout.tsx','app/decision-lab/layout.tsx',
 'app/workspace/page.tsx','app/workspace/case/page.tsx',
 'app/research-program/method-validation/page.tsx','app/research-program/evidence-action/page.tsx',
 'app/panorama-anchor-navigation.tsx','tests/e2e/panorama-route-accessibility.mjs',
];

export async function verifyPanoramaRouteAccessibility(page,navigate){
 const observations={titles:[],keyboard:[]};
 for(const [path,title] of [
  ['/council','Council | Panorama Wraparound'],
  ['/rosetta','Rosetta — Explanation and Perspectives | Panorama Wraparound'],
  ['/planning','Planning Workspace | Panorama Wraparound'],
  ['/integrations','Connections and Integrations | Panorama Wraparound'],
  ['/decision-lab','Decision Lab — Evidence and Alternatives | Panorama Wraparound'],
  ['/research-program','Research and Implementation | Panorama Wraparound'],
  ['/research-program/method-validation','DIS ChainWeb | Implementation Methods Validation'],
  ['/research-program/evidence-action','DIS | Evidence-to-Action Research Bridge'],
 ]){
  // A server-rendered title exists before Council's client effects initialize.
  // Observe this settled-route check only after its read-only registry appears
  // in the UI; rapid replacement during hydration is a separate lifecycle case.
  // No response is intercepted and no browser fault is suppressed here.
  await navigate(path);
  if(path==='/council')await page.locator('[aria-label="Disciplines for automatic selection"] input').first().waitFor({state:'attached'});
  await page.waitForFunction(expected=>document.title===expected,title);
  assert.equal(await page.title(),title,'the current route needs a descriptive browser title');
  observations.titles.push({path,title,...(path==='/council'?{readOnlyRegistryRendered:true}:{})});
 }
 // The shared layout must also replace its title on a client-side transition.
 await navigate('/');
 await page.getByRole('navigation',{name:'Research and planning tools'}).getByRole('link',{name:'Translate a finding for another audience',exact:true}).click();
 await page.waitForFunction(()=>document.title==='Rosetta — Explanation and Perspectives | Panorama Wraparound');
 observations.titles.push({path:'/rosetta',navigation:'client-side',title:await page.title()});

 for(const id of ['wraparound','consult','perspectives']){
  await navigate('/');
  await page.locator('#perspectives[data-hydrated="true"]').waitFor({state:'attached'});
  const link=page.locator(`a[href="#${id}"]`).first();
  await link.focus();await page.keyboard.press('Enter');
  await page.locator('#'+id).waitFor({state:'visible'});
  await page.keyboard.press('Tab');
  const result=await page.evaluate(id=>{
   const target=document.getElementById(id),active=document.activeElement;
   return {inside:target.contains(active),tag:active.tagName,control:active.id||active.getAttribute('aria-label')||active.textContent?.trim().slice(0,100)};
  },id);
  assert.equal(result.inside,true,`${id}: keyboard navigation must continue in the revealed section`);
  observations.keyboard.push({id,...result});
 }
 return observations;
}
