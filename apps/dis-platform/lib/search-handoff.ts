/** The question travels inside this browser tab, never in the address, where history and logs would keep it. */
export const SEARCH_KEY='panorama:search',SEARCH_EVENT='panorama:search',SEARCH_CONSENT='panorama:search-consent';
export type SearchRequest={question:string;deep:boolean};
export function readSearch(raw:unknown):SearchRequest|null{
 try{const value=typeof raw==='string'?JSON.parse(raw):raw;
  if(!value||typeof value!=='object')return null;
  const {question,deep}=value as Record<string,unknown>;
  return typeof question==='string'&&question.trim()&&question.length<=1200?{question:question.trim(),deep:deep===true}:null;
 }catch{return null;}
}
/** What the results page can show, checked before display. */
export type SearchSource={id:string;title:string;url:string;year?:number|null;abstract?:string};
export type SearchScope={provider:string;status:string;scope:string};
export function safeSources(value:unknown):SearchSource[]{
 return Array.isArray(value)?value.filter((source):source is SearchSource=>{
  if(!source||typeof source.id!=='string'||typeof source.title!=='string'||typeof source.url!=='string')return false;
  try{const url=new URL(source.url);return url.protocol==='https:'&&!url.username&&!url.password;}catch{return false;}
 }):[];
}
export function safeScopes(value:unknown):SearchScope[]{
 const rows=Array.isArray(value)?value.filter((row):row is SearchScope=>Boolean(row)&&['provider','status','scope'].every(key=>typeof row[key]==='string')):[];
 const best=new Map<string,SearchScope>(),rank=(status:string)=>status==='RETURNED'?2:status==='NO_RESULTS'?1:0;
 for(const row of rows){const old=best.get(row.provider);if(!old||rank(row.status)>rank(old.status))best.set(row.provider,row);}
 return [...best.values()];
}
