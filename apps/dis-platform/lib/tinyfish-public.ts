import directory from './government-directory.json';
import federal from './federal-domains.json';
import states from './pha-states.json';
import {topics} from './resource-topics';
import {NetworkBudget} from './ecosystem/transport';
import {providerEvent} from './provider-telemetry';
import {referenceTitle} from './research-fallback';
import type {PublicSourceCandidate} from './public-inquiry-sources';

type District={state:string[];cities:Record<string,string[]>};
const government:Record<string,District>=directory;
const search='https://api.search.tinyfish.ai',fetchOrigin='https://api.fetch.tinyfish.ai';
export type Lead={url:string;title:string;scope:'city'|'state'|'national';passage?:string};
export type Discovery={state:'UNAVAILABLE'|'LIMITED'|'EMPTY'|'MATCHES';leads:Lead[];pagesUnread?:boolean};
const empty=(state:Discovery['state']):Discovery=>({state,leads:[]});
export function scopeFor(region:string,city:string){
 if(!region)return city?null:{state:[],city:[],label:'United States'};
 if(!Object.hasOwn(government,region))return null;
 const d=government[region];
 if(city&&!Object.hasOwn(d.cities,city))return null;
 return {state:d.state,city:city?d.cities[city]:[],label:[city,states[region as keyof typeof states]].filter(Boolean).join(' ')};
}
export function towns(region:string){
 return Object.hasOwn(government,region)?Object.keys(government[region].cities):[];
}
function safeUrl(raw:unknown){
 if(typeof raw!=='string'||raw.length>800||/[%\\]|(?:redirect|login|logout|signin|signup|\/go\/|\/out\/)/i.test(raw))return;
 try{
  const u=new URL(raw);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||!u.hostname.endsWith('.gov'))return;
  u.hash='';return u;
 }catch{return;}
}
const bad=/ignore (all |previous |prior )*instructions|system prompt|developer message|<script|javascript:|\b(?:agenda|meeting minutes|legislation text|budget report|archived|press release)\b/i;
const tokens=(s:string)=>[...new Set((s.toLowerCase().match(/[a-z0-9]{3,}/g)||[]).map(w=>w.replace(/s$/,'')))];
const contact=/\b(?:contact|apply|request|application|call|hotline|intake|office|enroll|locate|complaint|report|find|help)\b/i;
function relevance(text:string,query:string){
 const words=new Set(tokens(text)),keys=tokens(query);
 if(!keys.length||bad.test(text))return 0;
 const hits=keys.filter(k=>words.has(k)).length;
 return hits>=Math.min(2,keys.length)?hits:0;
}
function scopeOf(u:URL,place:NonNullable<ReturnType<typeof scopeFor>>){
 const root=u.hostname.split('.').slice(-2).join('.');
 if(place.city.includes(root))return 'city';
 if(place.state.includes(root))return 'state';
 if(federal.includes(root))return 'national';
}
function passage(text:string,query:string,service:boolean){
 return text.split(/\n+|(?<=[.!?])\s+/).map(s=>s.trim())
 .filter(s=>s.length>=40&&s.length<=400&&!/[<>\[\]{}]|https?:|www\.|@|\d[ .()-]*\d[ .()-]*\d[ .()-]*\d[ .()-]*\d[ .()-]*\d[ .()-]*\d/i.test(s))
 .filter(s=>!/^(?:#|[-*] |[|])/.test(s)&&s.split(/\s+/).length>=8&&/[.!?]$/.test(s))
 .filter(s=>!referenceTitle(s)&&relevance(s,query)&&(!service||contact.test(s)))
 .sort((a,b)=>relevance(b,query)-relevance(a,query))[0];
}
// Shared conservative local burst limits. A provider rate limit ends the request.
const usage:number[]=[];
let pausedUntil=0;
// TinyFetch renders each page in a real browser and returns the batch when the slowest page finishes.
// Give it its own time, and cap each page so that one slow site cannot discard the others.
const SEARCH_MS=8000,PAGE_MS=9000,READ_MS=12000;
/** Respect the provider's own wait. An exhausted daily allowance resets at 00:00 UTC. */
export function tinyfishPause(status:number,data:unknown,headers:Headers,now:number):number{
 const details=(data as {details?:{reason?:unknown};error?:{details?:{reason?:unknown}}}|null);
 if((details?.details?.reason??details?.error?.details?.reason)==='free_allowance_exhausted')return (Math.floor(now/86400000)+1)*86400000;
 const wait=Number(headers.get('retry-after'));
 if(status===429&&Number.isFinite(wait)&&wait>0)return now+Math.min(3600,wait)*1000;
 return now+(status===402?900000:60000);
}
export async function lookup(query:string,place:NonNullable<ReturnType<typeof scopeFor>>,service:boolean,env:NodeJS.ProcessEnv,fetcher:typeof fetch):Promise<Discovery>{
 const key=env.TINYFISH_API_KEY;
 if(env.DIS_TINYSEARCH_ENABLED!=='true'||!key||key.trim()!==key||key.length>4096)return empty('UNAVAILABLE');
 const now=Date.now();
 while(usage.length&&usage[0]<=now-3600000)usage.shift();
 if(pausedUntil>now||usage.length>=400||usage.filter(t=>t>now-60000).length>=24)return empty('LIMITED');
 usage.push(now);
 const budget=new NetworkBudget(1,SEARCH_MS,786432,fetcher);
 const headers={'X-API-Key':key,Accept:'application/json'};
 const url=new URL(search);
 url.searchParams.set('query',[query,service?place.label:'',service?'contact services':'','site:gov'].filter(Boolean).join(' '));
 url.searchParams.set('location','US');
 try{
  const wire=await budget.request(url.href,{headers,credentials:'omit'},search);
  if([402,429].includes(wire.status)){
   pausedUntil=tinyfishPause(wire.status,wire.data,wire.headers,Date.now());
   providerEvent({provider:'TinySearch',outcome:'LIMITED',status:wire.status,ms:Date.now()-now});return empty('LIMITED');
  }
  const rows=(wire.data as {results?:unknown})?.results;
  if(wire.status!==200||!Array.isArray(rows)){
   providerEvent({provider:'TinySearch',outcome:[401,403].includes(wire.status)?'KEY_REJECTED':'UNAVAILABLE',status:wire.status,ms:Date.now()-now});
   return empty('UNAVAILABLE');
  }
  const ranked=new Map<string,Lead&{score:number}>();
  for(const row of rows.slice(0,25)){
   const u=safeUrl(row?.url),scope=u&&scopeOf(u,place);
   if(!u||!scope||typeof row.title!=='string'||!row.title.trim()||ranked.has(u.href))continue;
   const title=row.title.slice(0,180),label=title+' '+u.pathname.replace(/[-_/]/g,' ');
   const body=label+' '+(typeof row.snippet==='string'?row.snippet.slice(0,550):'');
   const hits=relevance(body,query);
   if(!hits||!tokens(query).some(k=>tokens(label).includes(k))||bad.test(body)||/[<>]/.test(title))continue;
   if(service&&(!contact.test(body)&&!relevance(label,query)))continue;
   if(service&&/^(housing discrimination|employment discrimination)/.test(query)&&!/discriminat|fair housing/i.test(label))continue;
   if(service&&/\/(?:news|press|newsroom|press-releases|20\d\d\/\d\d)(?:\/|$)/i.test(u.pathname))continue;
   const score=hits+relevance(label,query)+(contact.test(label)?3:0)+(scope==='city'?6:scope==='state'?3:0);
   ranked.set(u.href,{title,url:u.href,scope,score});
  }
  const leads:Lead[]=[...ranked.values()].sort((a,b)=>b.score-a.score).slice(0,3).map(({title,url,scope})=>({title,url,scope}));
  providerEvent({provider:'TinySearch',outcome:leads.length?'RETURNED':'NONE_ADMITTED',status:wire.status,returned:leads.length,requested:rows.length,ms:Date.now()-now});
  if(!leads.length)return empty('EMPTY');
  let unread=true;const readAt=Date.now();
  // Only fetch URLs admitted above. Discard redirects outside the original host.
  try{
   const targets=service?leads.slice(0,1):leads;
   const read=await new NetworkBudget(1,READ_MS,3145728,fetcher,Date.now(),READ_MS).request(fetchOrigin+'/',{method:'POST',credentials:'omit',headers:{...headers,'Content-Type':'application/json'},
    body:JSON.stringify({urls:targets.map(lead=>lead.url),format:'markdown',per_url_timeout_ms:PAGE_MS})},fetchOrigin);
   const pages=(read.data as {results?:{url:string;final_url?:string;text:string}[]})?.results;
   if([402,429].includes(read.status))pausedUntil=tinyfishPause(read.status,read.data,read.headers,Date.now());
   const got=read.status===200&&Array.isArray(pages)?pages.filter(page=>typeof page?.text==='string').length:0;
   unread=got===0;
   providerEvent({provider:'TinyFetch',outcome:got===targets.length?'RETURNED':got?'PARTIAL':'UNREAD',status:read.status,requested:targets.length,returned:got,ms:Date.now()-readAt});
   if(read.status===200&&Array.isArray(pages))for(const top of targets){
   const row=pages.find(page=>page?.url===top.url);
   const final=safeUrl(row?.final_url||row?.url);
   if(final?.href===top.url&&typeof row?.text==='string'&&!/ignore (all |previous |prior )*instructions|system prompt|developer message|<script|javascript:/i.test(row.text.slice(0,120000))){
    const excerpt=passage(row.text.slice(0,120000),query,service);
    if(excerpt)top.passage=excerpt;
   }
   }
  }catch{
   // A failed read leaves labeled discovery links only, and says so.
   providerEvent({provider:'TinyFetch',outcome:'FAILED',requested:leads.length,returned:0,ms:Date.now()-readAt});
  }
  return {state:'MATCHES',leads,...(unread?{pagesUnread:true}:{})};
 }catch{
  providerEvent({provider:'TinySearch',outcome:'FAILED',ms:Date.now()-now});
  return empty('UNAVAILABLE');
 }
}
const cache=new Map<string,{until:number;result:Promise<Discovery>}>();
export function serviceLookup(id:string,region:string,city:string){
 const place=scopeFor(region,city);
 if(!place||!Object.hasOwn(topics,id))return Promise.resolve(empty('EMPTY'));
 const key=JSON.stringify([id,region,city]),old=cache.get(key);
 if(old&&old.until>Date.now())return old.result;
 if(cache.size>=400)cache.delete(cache.keys().next().value!);
 const result=lookup(topics[id].query,place,true,process.env,fetch);
 cache.set(key,{until:Date.now()+900000,result});
 void result.then(r=>{if(r.state!=='MATCHES'&&cache.get(key)?.result===result)cache.delete(key)});
 return result;
}
// Research queries are public and consented. Never cache their text.
export async function researchLookup(query:string):Promise<{state:Discovery["state"];records:PublicSourceCandidate[];pagesUnread:boolean}>{
 if(tokens(query).length<2)return {state:'EMPTY',records:[],pagesUnread:false};
 const result=await lookup(query,scopeFor('','')!,false,process.env,fetch);
 return {state:result.state,pagesUnread:result.pagesUnread===true,records:result.leads.flatMap(lead=>lead.passage?[{id:'',title:'Federal page • '+lead.title,url:lead.url,passages:[lead.passage],kind:'FEDERAL_WEB_EXCERPT' as const,population:null,geography:null,referencePeriod:null,outcome:null,retrievedAt:new Date().toISOString()}]:[])};
}
