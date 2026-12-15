import {AUSTIN_FAMILY_WEBP,AUSTIN_COORDINATION_WEBP} from '../story-images';
export const runtime='nodejs';
export async function GET(_request:Request,{params}:{params:Promise<{scene:string}>}){
 const {scene}=await params;
 const encoded=scene==='family'?AUSTIN_FAMILY_WEBP:scene==='coordination'?AUSTIN_COORDINATION_WEBP:null;
 if(!encoded)return new Response('Not found',{status:404});
 return new Response(new Uint8Array(Buffer.from(encoded,'base64')),{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}});
}
