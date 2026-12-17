import {NetworkBudget} from '../../../../../lib/ecosystem/transport';
import {LEMI_LAYER, lemiGeometryQuery, normalizeTractBoundaries} from '../../../../../lib/austin-tract-map';

export const dynamic='force-dynamic';
export async function GET() {
  try {
    const response = await new NetworkBudget(1,9000,600000).request(lemiGeometryQuery(),{},new URL(LEMI_LAYER).origin);
    if (response.status !== 200) throw Error('Source unavailable');
    const tracts = normalizeTractBoundaries(response.data);
    if (!tracts.length) throw Error('No mappable tracts');
    return Response.json({source:LEMI_LAYER,readAt:new Date().toISOString(),tracts},{headers:{'Cache-Control':'public, max-age=900, stale-while-revalidate=3600'}});
  } catch {
    return Response.json({source:LEMI_LAYER,message:'The City’s tract boundaries are unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
