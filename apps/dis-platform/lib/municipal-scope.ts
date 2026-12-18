import states from './pha-states.json';
import cities from './municipalities.json';
// Suggest only an explicit City, ST pair in the government registry. No geolocation.
export function municipalScope(question:string){
 if(/\b(not in|outside|left|moved from|moving from|between|near|no estoy en|fuera de|antes viv[ií]a|from|except)\b/i.test(question))return;
 const lower=question.toLowerCase();
 const found:{region:string;city:string}[]=[];
 for(const [region,name] of Object.entries(states)){
  for(const suffix of [', '+region.toLowerCase(),', '+name.toLowerCase()]){
   const end=lower.indexOf(suffix);
   if(end<0||/[a-z]/.test(lower[end+suffix.length]||''))continue;
   const prefix=lower.slice(0,end);
   const matches=(cities as Record<string,string[]>)[region].filter(c=>prefix===c.toLowerCase()||prefix.endsWith(' '+c.toLowerCase()));
   if(matches.length===1)found.push({region,city:matches[0]});
  }
 }
 return found.length===1?found[0]:undefined;
}
