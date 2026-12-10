/**
 * Observations sent with a council reassessment are built from the stored playbook
 * JSON text, never from the driver-parsed value. JSON.parse turns every numeric
 * literal into an IEEE-754 double, so a 21-digit integer, an 18-decimal scale or a
 * negative zero would be re-serialised with altered digits before it reached the
 * prompt. The saved field set is unchanged: this module changes where the tokens
 * come from, not what is sent.
 *
 * AI-authored, unverified by human - not scientific acceptance, not clinical
 * acceptance, no patient benefit claimed or measured.
 */
export const RECHECK_OBSERVATION_INTERPRETATION="Null, absent and blank values mean not supplied, not zero or no effect. The verified flag records only the user's source-review attestation. A done flag records user-reported task completion, not acceptance or effectiveness. Baselines and targets are saved user input, not verified facts. Check definitions, units, source, observation date and task acceptance criteria before comparing values; missing context limits comparability.";
const TASK_FIELDS=["id","phase","title","why","success","owner","due","done","evidence","review","sourceGapId"] as const;
const METRIC_FIELDS=["id","label","baseline","target","observed","unit","verified","source","observedAt"] as const;

/** Raw source text of every value in a JSON document, keyed by path such as
 * metrics[0].observed. Numbers keep the digits the database stored. */
function indexJsonSpans(text:string):Map<string,string>{
 const spans=new Map<string,string>();
 let i=0;
 const skip=()=>{while(i<text.length){const c=text[i];if(c===" "||c==="\t"||c==="\n"||c==="\r")i+=1;else break}};
 const readString=():string=>{const start=i;i+=1;while(i<text.length){const c=text[i];if(c==="\\"){i+=2;continue}if(c==="\""){i+=1;break}i+=1}return text.slice(start,i)};
 const readValue=(path:string):void=>{
  skip();
  const start=i;
  const c=text[i];
  if(c==="{"){
   i+=1;skip();
   if(text[i]==="}"){i+=1;if(path)spans.set(path,text.slice(start,i));return}
   for(;;){
    skip();
    const key=JSON.parse(readString()) as string;
    skip();
    if(text[i]!==":")throw new Error("Stored playbook text is not an object");
    i+=1;
    readValue(path?path+"."+key:key);
    skip();
    if(text[i]===","){i+=1;continue}
    if(text[i]==="}"){i+=1;break}
    throw new Error("Stored playbook text is not an object");
   }
   if(path)spans.set(path,text.slice(start,i));
   return;
  }
  if(c==="["){
   i+=1;skip();
   if(text[i]==="]"){i+=1;if(path)spans.set(path,text.slice(start,i));return}
   for(let index=0;;index+=1){
    readValue(path+"["+index+"]");
    skip();
    if(text[i]===","){i+=1;continue}
    if(text[i]==="]"){i+=1;break}
    throw new Error("Stored playbook text is not an array");
   }
   if(path)spans.set(path,text.slice(start,i));
   return;
  }
  if(c==="\""){readString()}else{while(i<text.length){const d=text[i];if(d===","||d==="}"||d==="]"||d===" "||d==="\t"||d==="\n"||d==="\r")break;i+=1}}
  if(path)spans.set(path,text.slice(start,i));
 };
 readValue("");
 skip();
 if(i!==text.length)throw new Error("Stored playbook text has trailing content");
 return spans;
}

/** A number is written from the stored token; every other value is written from
 * the parsed value, exactly as before. */
function scalarToken(spans:Map<string,string>,path:string,value:unknown):string{
 if(typeof value==="number"){const raw=spans.get(path);if(raw!==undefined&&/^-?\d/.test(raw))return raw}
 return JSON.stringify(value===undefined?null:value);
}

function fieldsJson(spans:Map<string,string>,record:Record<string,unknown>,fields:readonly string[],prefix:string,index:number):string{
 return "{"+fields.map(field=>JSON.stringify(field)+":"+scalarToken(spans,prefix+"["+index+"]."+field,record[field])).join(",")+"}";
}

export function buildRecheckObservations(playbookText:unknown):string{
 const empty=JSON.stringify({status:"USER_REPORTED_UNVERIFIED",independentlyVerified:false,interpretation:RECHECK_OBSERVATION_INTERPRETATION,tasks:null,metrics:null,progressNotes:null});
 if(typeof playbookText!=="string"||!playbookText.trim())return empty;
 let parsed:Record<string,unknown>={};
 try{parsed=JSON.parse(playbookText) as Record<string,unknown>}catch{return empty}
 let spans=new Map<string,string>();
 try{spans=indexJsonSpans(playbookText)}catch{spans=new Map<string,string>()}
 const tasks=Array.isArray(parsed.tasks)?parsed.tasks.map((task,index)=>fieldsJson(spans,(task??{}) as Record<string,unknown>,TASK_FIELDS,"tasks",index)).join(","):null;
 const metrics=Array.isArray(parsed.metrics)?parsed.metrics.map((metric,index)=>fieldsJson(spans,(metric??{}) as Record<string,unknown>,METRIC_FIELDS,"metrics",index)).join(","):null;
 const notes=parsed.progressNotes===undefined?null:(spans.get("progressNotes")??JSON.stringify(parsed.progressNotes));
 return '{"status":"USER_REPORTED_UNVERIFIED","independentlyVerified":false,"interpretation":'+JSON.stringify(RECHECK_OBSERVATION_INTERPRETATION)+',"tasks":'+(tasks===null?"null":"["+tasks+"]")+',"metrics":'+(metrics===null?"null":"["+metrics+"]")+',"progressNotes":'+notes+"}";
}
