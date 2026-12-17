<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<title>San Antonio service guide • ISS sandbox</title>
<style>
*{box-sizing:border-box}body{background:#f4f5ef;color:#142e36;font:18px/1.45 system-ui;margin:0}main{max-width:760px;margin:auto;padding:24px 5% 65px}header{display:flex;justify-content:space-between;align-items:center;gap:12px}h1{font:normal clamp(35px,6vw,58px)/1.05 Georgia;margin:32px 0 14px;letter-spacing:-1px}h2{font-size:24px}button,textarea,select,input{font:inherit;color:inherit;max-width:100%;border:1px solid #597479;background:white;border-radius:8px;padding:11px}button{cursor:pointer;min-height:46px}button:hover{border-color:#006052;background:#d4eae6}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #ad4708;outline-offset:3px}input[type=checkbox]{width:21px;height:21px;vertical-align:middle}textarea,select,input[readonly]{width:100%;display:block;margin:6px 0 15px}label{display:block;margin-top:12px}#go{background:#005c50;color:white;font-weight:650}nav{display:flex;gap:10px;flex-wrap:wrap;margin:19px 0}#out:not(:empty){border-top:3px solid #006052;margin-top:24px}a{color:#00564c;display:block;margin:14px 0}pre{font:15px/1.5 monospace;white-space:pre-wrap;overflow-wrap:anywhere}summary{cursor:pointer;padding:10px 0}small{color:#425a61}strong{color:#05584b}button:disabled{opacity:.7}
</style><main><header><strong>ISS &nbsp; / &nbsp; San Antonio</strong><button id="lang">Español</button></header>
<h1 id="title"></h1><p id="intro"></p><label for="question" id="ask"></label><textarea id="question" rows="3" maxlength="500"></textarea>
<label for="address" id="choose"></label><select id="address"><option value="">—</option></select>
<label><input type="checkbox" id="ok"> <span id="consent"></span></label>
<nav><button id="go"></button><button id="reset"></button></nav>
<details id="opts"><summary id="test"></summary><label><input type="checkbox" id="down"> <span id="fail"></span></label></details>
<section id="out" aria-live="polite" tabindex="-1"></section>
</main><script>
ENGINE
const el=id=>document.getElementById(id), local=session(city)
let es=false,revision=0,timer
const tr=(a,b)=>es?b:a
const put=(id,a,b)=>el(id).textContent=tr(a,b)
function reset(){
 revision++;clearTimeout(timer);local.clear();el('out').replaceChildren();el('go').disabled=false
}
function setup(){
 reset(); document.documentElement.lang=es?'es':'en'
 put('lang','Español','English');put('title','Moving to San Antonio?','¿Te mudas a San Antonio?')
 put('intro','Try trash collection and water service together. This private simulation uses sample addresses. Nothing is submitted.','Prueba la recolección de basura y el servicio de agua juntos. Esta simulación privada usa direcciones de ejemplo. No se envía nada.')
 put('ask','What do you need? Use fictional details only.','¿Qué necesitas? Usa solo datos ficticios.')
 el('question').value=tr('I just moved. How do I set up trash pickup and water?','Me mudé. ¿Cómo inicio los servicios de basura y agua?')
 put('choose','Sample address for collection','Dirección de ejemplo para la recolección')
 el('address').value='';el('ok').checked=false;el('down').checked=false
 put('consent','Use my choices for this local simulation.','Usar mis opciones en esta simulación local.')
 put('go','Prepare my next steps','Preparar mis próximos pasos');put('reset','Start over','Reiniciar')
 put('test','Test a service interruption','Probar una interrupción');put('fail','Simulate an unavailable water partner','Simular que el servicio de agua no responde')
}
city.sample.forEach((v,i)=>el('address').add(new Option(v,i)))
el('lang').onclick=()=>{es=!es;setup()};el('reset').onclick=setup
for(const id of ['question','address','ok','down'])el(id).oninput=reset
function add(tag,text){const e=document.createElement(tag);e.textContent=text;el('out').append(e);return e}
el('go').onclick=async()=>{
 const rev=++revision;el('go').disabled=true;el('out').replaceChildren()
 const slot=el('address').value
 const result=await local.run({text:el('question').value,slot:slot===''?-1:Number(slot),consent:el('ok').checked,down:el('down').checked})
 if(rev!==revision)return
 el('go').disabled=false
 const help={CONSENT:tr('Check the permission box to continue.','Marca la casilla de permiso para continuar.'),ADDRESS:tr('Which sample address should we use? Choose one above.','Elige una dirección de ejemplo arriba.'),CLARIFY:tr('I can help with trash, water or both. Which do you need?','Puedo ayudarte con basura, agua o ambos. ¿Cuál necesitas?'),EXPIRED:tr('Start again.','Vuelve a empezar.')}
 if(help[result.state])add('p',help[result.state])
 else{
 add('h2',tr('Your next steps','Tus próximos pasos'))
 add('p',result.state==='READY'?tr('Your preview is ready. No services have been activated.','Tu vista previa está lista. No se activó ningún servicio.'):tr('Some information is unavailable. No services have been activated.','Falta información. No se activó ningún servicio.'))
 for(const r of result.results){
 if(r.form){
 add('label',tr('City collection inquiry · sample form','Consulta de recolección · formulario de ejemplo')).htmlFor='preview'
 const a=add('input','');a.readOnly=true;a.id='preview';a.value=r.form.address
 add('p',tr('Look up your real address on the City map to find your pickup days.','Busca tu dirección real en el mapa municipal para ver los días de recolección.'))
 }else add('p',r.status==='SIMULATED'?tr('Simulated SAWS reply. New customers can start water service online. Existing customers can sign in to transfer service.','Respuesta simulada de SAWS. Los clientes nuevos pueden iniciar el servicio en línea. Los clientes actuales pueden ingresar para transferirlo.'):tr('The simulated water service did not respond. Retry or contact SAWS directly.','El servicio simulado de agua no respondió. Vuelve a intentarlo o contacta a SAWS.'))
 const link=add('a',r.index?tr('SAWS · Start or transfer water service','SAWS · Iniciar o transferir el servicio'):tr('City · My Collection Day','Ciudad · Día de recolección'));link.href=city.sources[r.index];link.rel='noreferrer';link.target='_blank'
 }
 add('small',tr('Guidance reviewed December 16, 2026. Links open official sites. No live lookup.','Guía revisada el 16 de diciembre de 2026. Los enlaces abren sitios oficiales. Sin consulta en vivo.'))
 const details=add('details','');details.append(add('summary',tr('View execution record','Ver registro de ejecución')),add('pre',JSON.stringify(result,null,2)))
 }
 el('out').focus();clearTimeout(timer);timer=setTimeout(setup,600000)
}
setup()
</script></html>
