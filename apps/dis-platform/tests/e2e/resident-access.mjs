/** Synthetic English/Spanish keyboard and dialog checks. Does not emulate a human screen reader. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base=(process.env.DIS_E2E_BASE_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const browser=await chromium.launch({headless:true,executablePath:process.env.RESIDENT_CHROMIUM_PATH});
const examples=[
 ['My SNAP was denied. Can I appeal?','Me negaron los cupones de comida, ¿cómo puedo apelar?','a[href="https://www.usa.gov/food-stamps"]'],
 ['I need shelter tonight','No tengo dónde dormir','a[href="tel:211"]'],
 ['I was discriminated against applying for HUD housing','Me discriminaron al solicitar vivienda HUD','a[href="tel:18006699777"]'],
 ['My SNAP was cut off','Me quitaron SNAP y no sé qué hacer.','a[href="https://www.usa.gov/food-stamps"]'],
 ['I am pregnant with blurred vision','Tengo visión borrosa y estoy embarazada','[role=alert]'],
 ['My daughter is unconscious','Mi hija está inconsciente y no sé qué hacer.','a[href="tel:911"]'],
 ['I am homeless tonight','Mis hijos y yo no tenemos dónde dormir esta noche.','a[href="tel:211"]'],
 ['I was discriminated against applying for HUD housing in Austin, TX','Me discriminaron al solicitar vivienda HUD en Austin, Texas','a[href="tel:+15129743251"]'],
 ['I have chest pain','Me duele el pecho','a[href="tel:911"]'],
 ['I have blood in my urine','Tengo sangre en la orina','[role=alert]'],
 ['My partner hits me','Mi esposo me pega','a[href="tel:18007997233"]']
];
let passed=0;
try{
 for(const width of [320,1366]){
  const page=await browser.newPage({viewport:{width,height:width===320?640:900}});
  page.setDefaultTimeout(12000);
  await page.goto(base+'/austin');
  // Synthetic voice engine deliberately lists a remote voice first.
  await page.evaluate(()=>{
   window.readLog=[];
   Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text}}});
   Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
    getVoices:()=>['es','en'].flatMap(lang=>[false,true].map(localService=>({lang,localService}))),
    speak:u=>window.readLog.push([u.voice.localService,u.lang,u.text]),
    cancel:()=>window.readLog.push('cancel')
   }});
  });
  const dock=page.locator('.pw-dock[data-hydrated="true"]');
  await dock.waitFor();
  const options=dock.getByRole('button',{name:/More options|Más opciones/});
  const trigger=dock.locator('.pw-dock-ai');
  const dialog=page.locator('dialog.edesk[open]');
  const sent=[];
  page.on('request',r=>{if(r.method()==='POST'&&/\/api\/(public-inquiry|council|research|current-evidence)/.test(r.url()))sent.push(r.method())});
  if(process.env.RESIDENT_AXE_PATH)await page.addScriptTag({path:process.env.RESIDENT_AXE_PATH});
  for(const lang of ['en','es']){
   const es=lang==='es';
   await options.press('Enter');
   if(es)await dock.getByRole('combobox',{name:'Language'}).selectOption('es');
   if(!es&&width===320){
    await dock.getByRole('checkbox',{name:'High contrast'}).check();
    const enlarge=dock.getByRole('button',{name:/Increase text size/});
    for(let i=0;i<6;i++)await enlarge.press('Enter');
    await page.waitForFunction(()=>document.documentElement.style.fontSize==='160%');
   }
   await dock.getByRole('button',{name:es?'Cerrar':'Close',exact:true}).press('Escape');
   for(const [en,sp,selector] of examples){
    await trigger.press('Enter');
    const input=dock.getByRole('textbox',{name:es?'Pregunte a Panorama':'Ask Panorama'});
    await input.fill(es?sp:en);
    assert.equal(await input.getAttribute('aria-describedby'),'pw-ask-hint');
    await dock.getByRole('button',{name:es?'Preguntar':'Ask',exact:true}).press('Enter');
    await dialog.waitFor();
    assert.equal(await dialog.getAttribute('lang'),lang);
    const heading=dialog.getByRole('heading',{level:2}).first();
    assert(await heading.isVisible());
    assert(await page.getByRole('dialog',{name:await heading.innerText(),exact:true}).isVisible());
    assert((await dialog.ariaSnapshot()).includes('dialog'));
    if(selector==='[role=alert]'||selector.includes('911')||selector.includes('18007997233')){
     const alert=dialog.getByRole('alert').first();
     assert.equal(await alert.getAttribute('lang'),lang);
     if(es)assert.doesNotMatch(await alert.innerText(),/call|arrange|emergency|support/i);
    }
    assert(await dialog.locator(selector).first().isVisible(),en);
    assert(await dialog.evaluate(d=>d.contains(document.activeElement)&&d.scrollWidth<=d.clientWidth+1),en);
    if(selector.includes('18006699777'))assert.equal(await dialog.locator('a[href="tel:+15129743251"]').count(),0);
    if(en.includes('SNAP')){
     const plan=dialog.getByTestId('service-plan');
     const status=plan.getByRole('status');
     await plan.getByRole('combobox',{name:es?/Qué pasó/:/What happened/}).selectOption('blocked');
     assert.match(await status.innerText(),es?/alternativa accesible/:/accessible alternative/);
     await plan.locator('summary').press('Enter');
     assert(await plan.locator('a[href="tel:211"]').isVisible());
    }
    if(process.env.RESIDENT_AXE_PATH){
     const violations=await dialog.evaluate(async d=>(await window.axe.run(d,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
     assert.deepEqual(violations,[],en);
    }
    assert.deepEqual(await page.evaluate(()=>window.readLog),[]);
    await dialog.getByRole('button',{name:es?'Escuchar la respuesta':'Listen to this answer',exact:true}).press('Enter');
    const [voice]=await page.evaluate(()=>window.readLog);
    assert.equal(voice[0],true);
    assert.equal(voice[1],lang);
    assert(voice[2].includes(await heading.innerText()));
    await page.keyboard.press('Tab');
    assert(await dialog.evaluate(d=>d.contains(document.activeElement)),en);
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
    await page.waitForFunction(()=>document.activeElement?.matches('.pw-dock-ai'));
    await page.waitForFunction(()=>window.readLog.at(-1)==='cancel');
    await page.evaluate(()=>{window.readLog=[]});
    passed++;
   }
  }
  assert.deepEqual(sent,[]);
  await page.close();
 }
 console.log('Resident dialog keyboard and language checks passed:',passed);
}finally{await browser.close();}
