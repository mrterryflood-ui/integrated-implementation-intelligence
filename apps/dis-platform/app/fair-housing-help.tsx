import {fairHousing} from '../lib/fair-housing';

export default function FairHousingHelp({question}:{question:string}){
 const result=fairHousing(question);
 if(!result)return null;
 const {es,guidance:g}=result;
 return <section lang={es?'es':'en'}>
  <p>{g.answer}</p>
  <ol>{g.steps.map(step=><li key={step.title}><strong>{step.title}</strong> {step.description} {step.measure}</li>)}</ol>
  <p><a href="tel:18006699777">{es?'Llamar a HUD':'Call HUD'}</a> · <a href={g.sources[0].url}>{es?'Denunciar en línea':'Report online'}</a> · <a href={g.sources[1].url}>{es?'Plazo de HUD':'HUD deadline'}</a></p>
  <p><a href="tel:15129743251">{es?'Llamar a Austin':'Call Austin'}</a> · <a href={g.sources[2].url}>{es?'Derechos civiles en Austin':'Austin renter rights'}</a></p>
  <p>{g.limits} {g.scope}</p>
 </section>
}
