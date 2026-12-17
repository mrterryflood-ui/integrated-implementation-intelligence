import {CITY_MAP_SOURCES} from './city-map-context';
const REGIONS=[{west:-98.5,south:29.8,east:-97.0,north:30.9},{west:-99.0,south:29.0,east:-97.9,north:29.85}];
const MAX_BYTES=320_000;
/** Allow only documented USGS tiles intersecting the Austin or San Antonio map region. */
export function officialTileUrl(params:URLSearchParams){
  const mode=params.get('mode');if(mode!=='aerial'&&mode!=='streets')return null;
  const nums=['z','x','y'].map(k=>{const raw=params.get(k);return raw&&/^\d{1,6}$/.test(raw)?Number(raw):NaN;});
  const [z,x,y]=nums;if(!nums.every(Number.isInteger)||z<7||z>(mode==='aerial'?15:16)||x>=2**z||y>=2**z)return null;
  const n=2**z,lon=(col:number)=>col/n*360-180,lat=(row:number)=>Math.atan(Math.sinh(Math.PI*(1-2*row/n)))*180/Math.PI;
  const inRegion=REGIONS.some(b=>lon(x)<b.east&&lon(x+1)>b.west&&lat(y)>b.south&&lat(y+1)<b.north);
  return inRegion?`${CITY_MAP_SOURCES[mode]}/tile/${z}/${y}/${x}`:null;
}
export async function publicTileResponse(params:URLSearchParams,fetcher:typeof fetch=fetch){
  const url=officialTileUrl(params);if(!url)return new Response(null,{status:400});
  const failed=()=>new Response(null,{status:503,headers:{'Cache-Control':'no-store'}});
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  let reader:ReadableStreamDefaultReader<Uint8Array>|undefined;
  try{
    const source=await fetcher(url,{cache:'no-store',redirect:'error',signal:controller.signal,headers:{accept:'image/jpeg,image/png'}});
    const mime=source.headers.get('content-type')?.split(';')[0].toLowerCase(),bytes=Number(source.headers.get('content-length')??0);
    if(!source.ok||!source.body||(mime!=='image/jpeg'&&mime!=='image/png')||bytes>MAX_BYTES){await source.body?.cancel();return failed();}
    reader=source.body.getReader();let size=0;const parts:Uint8Array[]=[];
    for(;;){const entry=await reader.read();if(entry.done)break;size+=entry.value.byteLength;if(size>MAX_BYTES){await reader.cancel();return failed();}parts.push(entry.value);}
    const data=new Uint8Array(size);let offset=0;for(const part of parts){data.set(part,offset);offset+=part.length;}
    const signature=mime==='image/jpeg'?[255,216,255]:[137,80,78,71,13,10,26,10];if(!signature.every((n,i)=>data[i]===n))return failed();
    return new Response(data,{headers:{'Content-Type':mime,'Cache-Control':'public, max-age=86400, s-maxage=86400, stale-while-revalidate=86400','X-Content-Type-Options':'nosniff'}});
  }catch{return failed();}finally{clearTimeout(timer);reader?.releaseLock();}
}
