import {NextResponse} from 'next/server';
export const runtime='nodejs';
/** Retired diagnostic. Preview deployments must not expose an unauthenticated
 * path around the existing identity, usage and selected-provider controls.
 * Provider verification belongs to a deliberately authorized operator path. */
export async function GET(){
 return NextResponse.json({error:'Not found'},{status:404,headers:{'Cache-Control':'no-store'}});
}
