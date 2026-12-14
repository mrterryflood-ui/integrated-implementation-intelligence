import {AUSTIN_API,AUSTIN_DATASET,AUSTIN_FIELDS,AUSTIN_RELEASE,normalizeAustinRows} from '../../../../lib/austin-community';
export const dynamic='force-dynamic';
export async function GET(){
 try{
  const url=new URL(AUSTIN_API);url.searchParams.set('$select',AUSTIN_FIELDS.join(','));url.searchParams.set('$limit','1000');
  const response=await fetch(url,{headers:{accept:'application/json'},next:{revalidate:3600},signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error('Source unavailable');
  const tracts=normalizeAustinRows(await response.json());
  // The published release metadata lists 249 records. Require explicit review if coverage changes.
  if(tracts.length!==249)throw new Error('Coverage changed');
  return Response.json({schema:'panorama.austin.community.v1',status:'SOURCE_RETURNED',source:AUSTIN_DATASET,release:AUSTIN_RELEASE,geography:'2020 census tract',retrievedAt:new Date().toISOString(),cacheWindowSeconds:3600,tracts,limitations:['Published release, not real-time conditions.','Tract estimates are not ZIP-level or individual observations.','Null means unavailable; do not replace with zero.','No provider availability, partnership, individual eligibility or outcomes established.']},{headers:{'Cache-Control':'public, max-age=60'}});
 }catch{return Response.json({schema:'panorama.austin.community.v1',status:'SOURCE_UNAVAILABLE',source:AUSTIN_DATASET,release:AUSTIN_RELEASE,tracts:[],message:'The official dataset could not be loaded or its coverage changed. Review the source; no substitute values are displayed.'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
