import {BoundedJsonRequestError,readBoundedJsonRequest} from '../../../../lib/bounded-json-request';
import {CoverageInputError} from '../../../../lib/coverage/contracts';
import {validateMarketplaceInput} from '../../../../lib/coverage/marketplace-contract';
import {coverageRoute} from '../../../../lib/coverage/navigation';
import {admitMarketplacePreview,PreviewCapacityError} from '../../../../lib/coverage/preview-capacity';
import {MarketplaceError,marketplaceCapability,previewMarketplace} from '../../../../lib/integrations/marketplace';
import {assertSameOriginRequest,RequestOriginError} from '../../../../lib/request-origin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
// Local overload protection precedes the durable shared admission ledger.
let active=0,windowStart=0,requests=0;
function reserve(){const now=Date.now();if(now-windowStart>=60000){windowStart=now;requests=0;}if(active>=4||requests>=40)throw new MarketplaceError('LOCAL_CAPACITY','Preview capacity is temporarily full. The official Marketplace remains available.',429);active++;requests++;return ()=>{active--;};}
export async function GET(){return Response.json(marketplaceCapability(),{headers});}
export async function POST(request:Request){let release:(()=>void)|undefined,admission:Awaited<ReturnType<typeof admitMarketplacePreview>>|undefined;
  try{assertSameOriginRequest(request);if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??''))throw new CoverageInputError('Send a JSON preview request.');const body=validateMarketplaceInput(await readBoundedJsonRequest(request,8192));
   if(coverageRoute(body.state,body.year).kind!=='FEDERAL_PLATFORM')throw new MarketplaceError('OFFICIAL_ROUTE','Use the official state and coverage-year route for this selection.',422);
   if(!marketplaceCapability().configured)throw new MarketplaceError('NOT_CONFIGURED','Live CMS previews are not connected here yet. Continue through the official Marketplace or a certified assister.',503);
   release=reserve();admission=await admitMarketplacePreview(request);
   return Response.json(await previewMarketplace(body),{headers:{...headers,...(admission.cookie?{'Set-Cookie':admission.cookie}:{})}});
  }
  catch(error){const known=error instanceof CoverageInputError||error instanceof MarketplaceError||error instanceof PreviewCapacityError||error instanceof BoundedJsonRequestError||error instanceof RequestOriginError;const status=error instanceof MarketplaceError||error instanceof PreviewCapacityError||error instanceof BoundedJsonRequestError||error instanceof RequestOriginError?error.status:error instanceof CoverageInputError?400:503;return Response.json({error:known?error.message:'Preview unavailable. Continue with the official Marketplace.',code:error instanceof MarketplaceError||error instanceof PreviewCapacityError?error.code:'PREVIEW_UNAVAILABLE'},{status,headers:{...headers,...(admission?.cookie?{'Set-Cookie':admission.cookie}:{})}});}
  finally{release?.();await admission?.release();}
}
