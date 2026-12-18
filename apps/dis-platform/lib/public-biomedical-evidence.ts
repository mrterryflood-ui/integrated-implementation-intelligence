import {publicResearchQueries} from "./public-inquiry";

import {singleResearchDoi} from "./research-doi";

type BiomedicalLead={id:string;title:string;url:string;abstract:string;doi:string|null;year:number|null};
export type BiomedicalResult={status:"PUBMED_ABSTRACTS"|"NO_RESULTS"|"NOT_APPLICABLE"|"UNAVAILABLE";sources:BiomedicalLead[];query:string|null;error:string|null};

// Keep general-domain research on OpenAlex. Europe PMC is a complementary,
// publicly accessible source of biomedical literature, never a replacement
// for nonmedical evidence or proof of peer review/clinical validity.
const BIOMEDICAL=/\b(?:patient|patients|clinics?|clinical|medicine|medical|health|disease|colonoscopy|fecal|cancer|screening|nursing|surgery|diagnos\w*|therapy|treatment|hospital|public health|immunochemical|vaccine|covid)\b/i;
const safeDoi=(x:unknown)=>typeof x==="string"&&/^10\.\d{4,9}\/[A-Za-z0-9._;()/:-]{3,180}$/.test(x)?x:null;
export function publicBiomedicalTopic(question:string):string|null{
 if(!BIOMEDICAL.test(question))return null;
 return singleResearchDoi(question) || publicResearchQueries(question).at(-1)||null;
}
function abstractText(raw:unknown):string{
 if(typeof raw!=="string"||raw.length>30000)return "";
 // Abstracts are untrusted provider text. Remove formatting but do not
 // synthesize new claims or invent missing results.
 return raw.replace(/<[^>]*>/g," ").replace(/&(?:nbsp|amp|lt|gt|quot);/g," ").replace(/\s+/g," ").trim();
}
export async function publicBiomedicalEvidence(question:string,fetcher:typeof fetch=fetch,at=new Date()):Promise<BiomedicalResult>{
 const topic=publicBiomedicalTopic(question);
 if(!topic)return{status:"NOT_APPLICABLE",sources:[],query:null,error:null};
 const from=new Date(at);from.setUTCFullYear(from.getUTCFullYear()-6);
 const ymd=(date:Date)=>date.toISOString().slice(0,10);
 const requestedDoi=singleResearchDoi(question);
 const subject=requestedDoi ? 'DOI:"'+requestedDoi+'"' : topic;
 const expression=subject+" AND SRC:MED AND FIRST_PDATE:["+ymd(from)+" TO "+ymd(at)+"]";
 const url=new URL("https://www.ebi.ac.uk/europepmc/webservices/rest/search");
 url.searchParams.set("query",expression);url.searchParams.set("format","json");url.searchParams.set("resultType","core");url.searchParams.set("pageSize","6");
 try{
  const response=await fetcher(url.toString(),{signal:AbortSignal.timeout(7000),headers:{Accept:"application/json"},cache:"no-store"});
  if(!response.ok)return{status:"UNAVAILABLE",sources:[],query:topic,error:"EUROPE_PMC_HTTP_"+response.status};
  if(Number(response.headers.get("content-length")||0)>300000)return{status:"UNAVAILABLE",sources:[],query:topic,error:"EUROPE_PMC_TOO_LARGE"};
  const data:any=await response.json();
  const records=Array.isArray(data?.resultList?.result)?data.resultList.result.slice(0,6):[];
  const seen=new Set<string>();const sources:BiomedicalLead[]=[];
  for(const row of records){
   if(row?.source!=="MED"||typeof row?.title!=="string"||!row.title.trim()||!/^[0-9]{7,10}$/.test(String(row.id||"")))continue;
   const abstract=abstractText(row.abstractText),year=Number(row.pubYear),doi=safeDoi(row.doi);
   if(requestedDoi && doi?.toLowerCase()!==requestedDoi)continue;
   if(!abstract||!Number.isInteger(year)||year<from.getUTCFullYear()||year>at.getUTCFullYear())continue;
   if(seen.has(row.id))continue;seen.add(row.id);
   sources.push({id:"S"+(sources.length+1),title:row.title.trim().slice(0,250),year,doi,
    url:doi?"https://doi.org/"+doi:"https://europepmc.org/article/MED/"+row.id,abstract});
  }
  return{status:sources.length?"PUBMED_ABSTRACTS":"NO_RESULTS",sources,query:topic,error:null};
 }catch{return{status:"UNAVAILABLE",sources:[],query:topic,error:"EUROPE_PMC_NETWORK_UNAVAILABLE"}}
}
