// Extract whole source sentences only. Do not turn keyword overlap into a generated conclusion.
type Source={id:string;url:string;title:string;abstract:string|null};
const ignored=new Set('what when where which about from with that among were this does have their between into over evidence studies study research effect effects shown shows show associated association relationships relationship links impact affects review findings describe compare explain published sobre estudios para como donde evidencia resultados'.split(' '));
function terms(s:string){
 return new Set((s.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)||[]).filter(x=>!ignored.has(x)).map(x=>x.replace(/s$/,'')));
}
// A sentence that reports a result is more use than one that describes the study. The words stay the source's own.
const finding=/\b(?:conclu\w*|found|findings|results?|reduc\w*|improv\w*|increas\w*|lower\w*|higher|decreas\w*|significant\w*|effective\w*|no (?:difference|evidence|effect))\b/i;
/** The title of another paper in a reference list is not something this source says. */
export const referenceTitle=(sentence:string)=>/:\s*(?:an?|the)\s[^.:]{0,90}\b(?:review|meta-analysis|trial|study|protocol|analysis)\.?$/i.test(sentence.trim());
export function supportingPassages(question:string,sources:readonly Source[]){
 const keys=terms(question);
 if(keys.size<2)return [];
 const seen=new Set<string>(),said=new Set<string>();
 return sources.flatMap(src=>{
  if(!src.abstract||!/^https:\/\//.test(src.url)||seen.has(src.url))return [];
  seen.add(src.url);
  const parts=src.abstract.split(/(?<=[.!?])\s+/);
  return parts.flatMap(sentence=>{
   if(referenceTitle(sentence)||sentence.length<45||sentence.length>450||!/[.!?]$/.test(sentence)||/https?:|ignore (previous|prior)|system prompt/i.test(sentence))return [];
   const words=terms(sentence);
   const hits=[...keys].filter(k=>words.has(k)).length;
   return hits>=Math.max(2,Math.ceil(keys.size*.5))?[{id:src.id,title:src.title,url:src.url,sentence,hits}]:[];
  }).sort((a,b)=>(b.hits+(finding.test(b.sentence)?1.5:0))-(a.hits+(finding.test(a.sentence)?1.5:0))).slice(0,1);
 }).sort((a,b)=>b.hits-a.hits).filter(p=>!said.has(p.sentence)&&Boolean(said.add(p.sentence))).slice(0,5);
}
