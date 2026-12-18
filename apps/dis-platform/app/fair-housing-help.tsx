import {fairHousing} from '../lib/fair-housing';

export default function FairHousingHelp({question}:{question:string}){
 const result=fairHousing(question);
 if(!result)return null;
 const {es,guidance:g}=result;
 return <section aria-label={es?'Vivienda justa y denuncias':'Fair housing and reporting'} lang={result.language||(es?'es':'en')} dir={['ar','ps'].includes(result.language||'')?'rtl':'ltr'}>
  <p>{g.answer}</p>
  <ol>{g.steps.filter(step=>step.source!==2).map(step=><li key={step.title}><strong>{step.title}</strong> {step.description} {step.measure}</li>)}</ol>
  <p><a href="tel:18006699777">{es?'Llamar a HUD':'Call HUD'}</a> · <a href={g.sources[0].url}>{es?'Denunciar en línea':'Report online'}</a> · <a href={g.sources[1].url}>{es?'Plazo de HUD':'HUD deadline'}</a></p>
  <p>{g.limits} {g.scope}</p>
 </section>
}
