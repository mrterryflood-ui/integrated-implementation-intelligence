import {readHousingSites,readStreetCells} from '../../../../../lib/city-map-provider';
import {CITY_MAP_SOURCES} from '../../../../../lib/city-map-context';
import {WINDOWS,type WindowDays} from '../../../../../lib/city-pulse';
export const dynamic='force-dynamic';
export async function GET(request:Request){
  const params=new URL(request.url).searchParams,layer=params.get('layer'),days=Number(params.get('days')??30) as WindowDays;
  if((layer!=='housing'&&layer!=='streets311')||(layer==='streets311'&&!WINDOWS.includes(days)))return Response.json({message:'Unknown map layer or date window.'},{status:400});
  try{
    const data=layer==='housing'?await readHousingSites():await readStreetCells(days);
    return Response.json({...data,source:CITY_MAP_SOURCES[layer]},{headers:{'Cache-Control':'public, max-age=300, stale-while-revalidate=300'}});
  }catch{
    return Response.json({kind:layer,source:CITY_MAP_SOURCES[layer],message:'The City source could not be read completely.'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
