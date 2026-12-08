import {auth,currentUser} from '@clerk/nextjs/server';
import {inOrganizationTransaction} from '../../../lib/organizations/database';
import {productionIdentityBlocked} from '../../../lib/release-gates';
import {sameOriginRequestFailure} from '../../../lib/request-origin';
import {readBoundedJsonRequest,jsonRequestStatus} from '../../../lib/bounded-json-request';
import {OWNER_SUBJECT,PUBLIC_SUBJECT,VoiceInputError,addModerator,decide,isOwnerEmail,isReviewer,listApproved,listModerators,removeModerator,reviewQueue,submit} from '../../../lib/community-voices';
export const runtime='nodejs';export const maxDuration=20;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const fail=(e:unknown)=>e instanceof VoiceInputError?Response.json({error:e.message},{status:400,headers}):Response.json({error:'Community Voices is temporarily unavailable.'},{status:503,headers});

/** Who is acting: the owner (verified email on the owner list), a signed-in person, or nobody. */
async function identity(){
 if(productionIdentityBlocked(process.env))return null;
 const {userId}=await auth();if(!userId)return null;
 const user=await currentUser();
 const verified=(user?.emailAddresses||[]).filter(e=>e.verification?.status==='verified').map(e=>e.emailAddress);
 return{userId,owner:isOwnerEmail(verified)};
}

export async function GET(req:Request){
 try{
  const p=new URL(req.url).searchParams;
  if(p.get('view')==='review'){
   const who=await identity();if(!who)return Response.json({error:'Sign in to review.'},{status:401,headers});
   const subject=who.owner?OWNER_SUBJECT:who.userId;
   return Response.json(await inOrganizationTransaction(subject,async db=>{
    if(!await isReviewer(db,subject))return{reviewer:false,queue:[],moderators:[],owner:false};
    return{reviewer:true,owner:who.owner,queue:await reviewQueue(db),moderators:who.owner?await listModerators(db):[]};
   }),{headers});
  }
  return Response.json({voices:await inOrganizationTransaction(PUBLIC_SUBJECT,db=>listApproved(db))},{headers:{...headers,'Cache-Control':'public, max-age=60'}});
 }catch(e){return fail(e)}
}

export async function POST(req:Request){
 const blocked=sameOriginRequestFailure(req);if(blocked)return blocked;
 try{
  const who=await identity();if(!who)return Response.json({error:'Sign in to share or review.'},{status:401,headers});
  let body:Record<string,unknown>;try{body=await readBoundedJsonRequest(req,6000) as Record<string,unknown>}catch(e){return Response.json({error:'Invalid request'},{status:jsonRequestStatus(e),headers})}
  const action=body?.action;
  if(action==='submit')return Response.json({post:await inOrganizationTransaction(who.userId,db=>submit(db,who.userId,body))},{status:201,headers});
  const subject=who.owner?OWNER_SUBJECT:who.userId;
  return Response.json(await inOrganizationTransaction(subject,async db=>{
   if(action==='decide'){if(!await isReviewer(db,subject))throw new VoiceInputError('Only the owner or an approved moderator can review.');return{decided:await decide(db,subject,body.id,body.decision)};}
   if(action==='add-moderator'||action==='remove-moderator'){
    if(!who.owner)throw new VoiceInputError('Only the owner can change moderators.');
    if(action==='add-moderator')await addModerator(db,body.subjectId,body.name);else await removeModerator(db,body.subjectId);
    return{moderators:await listModerators(db)};
   }
   throw new VoiceInputError('Unknown action.');
  }),{headers});
 }catch(e){return fail(e)}
}
