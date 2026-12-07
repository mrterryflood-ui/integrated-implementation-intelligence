import {NextResponse} from "next/server";
import {OPERATING_CONTRACT_RECEIPT} from "../../../../lib/operating-contract";
import {privateCouncilConfiguration} from "../../../../lib/public-inquiry-configuration";
export const runtime="nodejs";
export async function GET(){
 if(process.env.VERCEL_ENV!=="preview")return NextResponse.json({error:"Not found"},{status:404});
 return NextResponse.json({operatingContract:OPERATING_CONTRACT_RECEIPT,runtime:privateCouncilConfiguration(),state:"CONFIGURATION_ONLY",availability:"NOT_CHECKED",previewOnly:true,notice:"Configuration only. This request does not authenticate a person, reserve quota, retrieve sources or call a model. Provider availability and actual model execution remain unverified."},{headers:{"Cache-Control":"no-store"}});
}
