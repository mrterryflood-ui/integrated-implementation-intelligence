import {findHousing,validZip} from '../../../lib/housing-finder';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
export async function GET(request:Request){
 const zip=validZip(new URL(request.url).searchParams.get('zip')??'');
 if(!zip)return Response.json({schema:'panorama.housing.v1',status:'NEEDS_ZIP',message:'Enter a five-digit ZIP code.'},{status:400,headers});
 try{
  const result=await findHousing(zip);
  const allDown=result.lanes.every(l=>l.status==='UNAVAILABLE');
  return Response.json({...result,...(allDown?{message:'HUD records could not be reached right now. No substitute listings are shown — please try again, or call 211.'}:{}),status:allDown?'SOURCE_UNAVAILABLE':result.lanes.some(l=>l.status==='UNAVAILABLE')?'PARTIAL':'SOURCE_RETURNED'},{status:allDown?503:200,headers});
 }catch{return Response.json({schema:'panorama.housing.v1',status:'SOURCE_UNAVAILABLE',zip,places:[],message:'HUD records could not be reached. No substitute listings are shown.'},{status:503,headers});}
}
