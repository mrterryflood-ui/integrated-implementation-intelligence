import {readCityTrend,readCitySummary,readCityPulse,WINDOWS,AUSTIN_311_DATASET,type WindowDays} from '../../../../lib/city-pulse';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
export async function GET(request:Request){
 const asked=Number(new URL(request.url).searchParams.get('days')||30);
 const days=(WINDOWS as readonly number[]).includes(asked)?asked as WindowDays:30;
 try{if(new URL(request.url).searchParams.get('trend')==='1')return Response.json(await readCityTrend(),{headers:{'Cache-Control':'public, max-age=900'}});
 if(new URL(request.url).searchParams.get('summary')==='1')return Response.json(await readCitySummary(days),{headers:{'Cache-Control':'public, max-age=300, stale-while-revalidate=300'}});
 const pulse=await readCityPulse(days);return Response.json({...pulse,status:pulse.unavailable.length||pulse.total===null?'PARTIAL':'SOURCE_RETURNED'},{headers});}
 catch{return Response.json({schema:'panorama.city-pulse.v1',status:'SOURCE_UNAVAILABLE',source:AUSTIN_311_DATASET,message:'Austin 3-1-1 open data could not be read. No substitute numbers are shown.'},{status:503,headers});}
}
