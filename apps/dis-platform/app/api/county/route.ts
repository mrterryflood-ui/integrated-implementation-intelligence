import {estimates} from '../../../lib/tract-estimates';
import travis from '../../../lib/travis-2020.json';
import {isCounty,countyUrl,councilUrl,shapes} from '../../../lib/county-shapes';
import {readBoundedJsonRequest} from '../../../lib/bounded-json-request';
import {ECOSYSTEM_CAPABILITIES} from '../../../lib/ecosystem/catalog';
import {runPublicAdapter} from '../../../lib/ecosystem/public-adapters';
import {NetworkBudget} from '../../../lib/ecosystem/transport';
import {readRpliceMethodology} from '../../../lib/rplice-methodology-reader';

export async function GET(request:Request){
 const params=new URL(request.url).searchParams,id=params.get('fips')??'',layer=params.get('layer')??'tracts';
 if(!isCounty(id)||!['tracts','council','context'].includes(layer)||(layer==='council'&&id!=='48453'))return Response.json({error:'Unknown geography or layer'},{status:400});
 try{
  if(layer==='context'){
   const read=async(name:string)=>{
    const cap=ECOSYSTEM_CAPABILITIES.find(c=>c.id===name)!;
    return runPublicAdapter(cap,{problem:'County baseline',audience:'Public',geography:{kind:'county',countyFips:id},domains:[name==='location-hazard-intelligence'?'hazards':'community'],externalConsent:true},new NetworkBudget(1,12000,524288)).catch(()=>null);
   };
   const [history,regional,methods,hazard]=await Promise.all([read('community-county-history'),read('ceds-regional-context'),readRpliceMethodology(process.env.DIS_RPLICE_METHODS_READ_KEY),read('location-hazard-intelligence')]);
   const summaries=(r:typeof history)=>r?.state==='RETURNED'?r.items.slice(0,5).map(i=>i.summary):[];
   return Response.json({id,hazards:hazard?.state==='RETURNED'?hazard.items.filter(i=>i.url.startsWith('https://')).slice(0,5).map(({summary,url,retrievedAt})=>({summary,url,retrievedAt})):[],history:summaries(history),regional:summaries(regional),warning:regional?.reason??'Regional source unavailable.',methods:methods.ok?(methods.data as {frameworks:{name:string}[]}).frameworks.map(x=>x.name):[]},{headers:{'Cache-Control':'no-store'}});
  }
  const civic=layer==='council';
  let raw:unknown=travis;
  if(civic||id!=='48453'){
   const res=await fetch(civic?councilUrl:countyUrl(id),{redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(16000)});
   if(!res.ok)throw Error('Source unavailable');
   raw=await readBoundedJsonRequest(res,7000000);
  }
  return Response.json({id,rows:shapes(raw,id,civic),estimates:civic?{}:estimates(id)},{headers:{'Cache-Control':'public, max-age=1800'}});
 }catch{return Response.json({error:'Coverage unavailable or changed'},{status:503});}
}
