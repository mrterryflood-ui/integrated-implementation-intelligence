import {BoundedJsonRequestError,readBoundedJsonRequest} from '../../../../lib/bounded-json-request';
import {CoverageInputError} from '../../../../lib/coverage/contracts';
import {MarketplaceError,marketplaceCapability,previewMarketplace} from '../../../../lib/integrations/marketplace';
import {assertSameOriginRequest,RequestOriginError} from '../../../../lib/request-origin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
// Process-local load protection, not a distributed quota. The operator must also
// configure deployment-level rate limits before enabling a production API key.
let active=0,windowStart=0,requests=0;
function reserve(){const now=Date.now();if(now-windowStart>=60000){windowStart=now;requests=0;}if(active>=4||requests>=40)throw new MarketplaceError('LOCAL_CAPACITY','Preview capacity is temporarily full. The official Marketplace remains available.',429);active++;requests++;return ()=>{active--;};}
export async function GET(){return Response.json(marketplaceCapability(),{headers});}
export async function POST(request:Request){let release:(()=>void)|undefined;
  try{assertSameOriginRequest(request);if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??''))throw new CoverageInputError('Send a JSON preview request.');const body=await readBoundedJsonRequest(request,8192);release=reserve();return Response.json(await previewMarketplace(body),{headers});}
  catch(error){const known=error instanceof CoverageInputError||error instanceof MarketplaceError||error instanceof BoundedJsonRequestError||error instanceof RequestOriginError;const status=error instanceof MarketplaceError||error instanceof BoundedJsonRequestError||error instanceof RequestOriginError?error.status:error instanceof CoverageInputError?400:503;return Response.json({error:known?error.message:'Preview unavailable. Continue with the official Marketplace.',code:error instanceof MarketplaceError?error.code:'PREVIEW_UNAVAILABLE'},{status,headers});}
  finally{release?.();}
}
