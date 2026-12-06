import {auth} from '@clerk/nextjs/server';
import {postgres} from "../../../../lib/postgres";
import {integratedInvestigation} from '../../../../lib/integrated-research';
import {sanitizeIntake} from '../../../../lib/consultation';
import {readBoundedOfficeRequest} from '../../../../lib/consultation-export-artifacts';
export const runtime='nodejs';export const maxDuration=60;
export async function POST(request:Request){
 const {userId}=await auth();if(!userId)return Response.json({error:'Sign in to investigate'},{status:401});
 let body:any;try{body=await readBoundedOfficeRequest(request,32000)}catch{return Response.json({error:'Malformed or oversized input'},{status:400})}
 if(body?.externalConsent!==true)return Response.json({error:'External research requires explicit consent'},{status:403});
 const intake=sanitizeIntake(body?.intake&&typeof body.intake==='object'?body.intake:{});if(intake.mission.length<8)return Response.json({error:'Describe the question or problem first'},{status:400});
 if(!process.env.DIS_DATABASE_URL)return Response.json({error:'Research quota service unavailable'},{status:503});
 try{const sql=postgres(process.env.DIS_DATABASE_URL);const result=await sql.transaction([sql`SELECT set_config('dis.subject_id',${userId},true)`,sql`INSERT INTO dis_consult_usage(subject_id,calls) VALUES(${userId},1) ON CONFLICT(subject_id,usage_day) DO UPDATE SET calls=dis_consult_usage.calls+1 WHERE dis_consult_usage.calls<20 RETURNING calls`]);if(!result[1]?.length)return Response.json({error:'Daily research limit reached; resume tomorrow or review saved material'},{status:429});}catch{return Response.json({error:'Research authorization unavailable'},{status:503})}
 return Response.json(await integratedInvestigation(intake),{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
