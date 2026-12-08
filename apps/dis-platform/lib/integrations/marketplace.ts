/** Server transport. Only route handlers import this module; no client import or public key. */
import {readBoundedJsonRequest} from '../bounded-json-request';
import {plain} from '../coverage/contracts';
import {COVERAGE_SOURCES,coverageRoute} from '../coverage/navigation';
import {validateMarketplaceInput,type County,type CostTerm,type PlanPreview,type EligibilityEstimate,type MarketplaceCapability,type MarketplaceResult} from '../coverage/marketplace-contract';

const BASE='https://marketplace.api.healthcare.gov/api/v1';
const MAX_RESPONSE_BYTES=2_000_000;
const MAX_PLANS=30;
export class MarketplaceError extends Error {constructor(public code:string,message:string,public status=503){super(message);this.name='MarketplaceError';}}
type MarketplaceEnvironment=Readonly<Record<string,string|undefined>>;
export function marketplaceCapability(env:MarketplaceEnvironment=process.env):MarketplaceCapability{return {configured:!!env.CMS_MARKETPLACE_API_KEY?.trim(),liveVerified:false,source:COVERAGE_SOURCES.api,notice:env.CMS_MARKETPLACE_API_KEY?.trim()?'Live previews can be requested. A configured key alone does not prove provider availability or eligibility.':'Live plan previews are not connected here yet. Official Marketplace links and the private follow-up checklist still work.'};}
function contract():never{throw new MarketplaceError('PROVIDER_CONTRACT','CMS returned an unexpected data format. Use the official Marketplace; no substitute quote was created.');}
function short(value:unknown,max=400):string|null{return typeof value==='string'&&value.trim()&&value.length<=max?value.trim():null;}
function amount(value:unknown):number|null{return typeof value==='number'&&Number.isFinite(value)&&value>=0?value:null;}
function bool(value:unknown):boolean|null{return typeof value==='boolean'?value:null;}
export function safePlanLink(value:unknown):string|null {
  if(typeof value!=='string'||value.length>2000)return null;
  try{const u=new URL(value);const h=u.hostname.toLowerCase();if(u.protocol!=='https:'||u.username||u.password||u.port||!h.includes('.')||h==='localhost'||/^[\d.]+$/.test(h)||h.includes(':')||h.endsWith('.local')||h.endsWith('.internal'))return null;return u.href;}catch{return null;}
}
export function parseMarketYears(value:unknown):number[]{if(!plain(value)||!Array.isArray(value.supported)||value.supported.length>100||value.supported.some(y=>!Number.isInteger(y)||y<2014||y>2100))return contract();return value.supported as number[];}
export function parseCounties(value:unknown,zip:string,state:string):County[]{
  if(!plain(value)||!Array.isArray(value.counties)||value.counties.length>100)return contract();
  const counties=value.counties.map(c=>{if(!plain(c)||typeof c.fips!=='string'||!/^\d{5}$/.test(c.fips)||!short(c.name,100)||typeof c.state!=='string'||!/^[A-Z]{2}$/.test(c.state)||c.zipcode!==zip)return contract();return {fips:c.fips,name:c.name as string,state:c.state,zipcode:zip};});
  return counties.filter(c=>c.state===state).filter((c,i,all)=>all.findIndex(x=>x.fips===c.fips)===i);
}
function terms(value:unknown):CostTerm[]{if(value===undefined||value===null)return [];if(!Array.isArray(value)||value.length>100)return contract();return value.map(t=>{if(!plain(t))return contract();return {amount:amount(t.amount),display:short(t.display_string,300),network:short(t.network_tier,80),type:short(t.type,100),family:short(t.family_cost,80),csr:short(t.csr,80),individual:bool(t.individual),familyApplies:bool(t.family)};});}
export function parsePlan(value:unknown,state:string,year:number,financialHelp:boolean):PlanPreview {
  if(!plain(value)||typeof value.id!=='string'||!/^\d{5}[A-Z]{2}\d{7}$/.test(value.id)||value.id.slice(5,7)!==state||value.state!==state||value.year!==undefined&&value.year!==year||!short(value.name))return contract();
  if(value.product_division!==undefined&&value.product_division!=='HealthCare')return contract();
  return {id:value.id,name:value.name as string,issuer:plain(value.issuer)?short(value.issuer.name):null,state,year,metal:short(value.metal_level,80),type:short(value.type,80),monthlyPremium:amount(value.premium),monthlyWithEstimatedCredit:financialHelp?amount(value.premium_w_credit):null,deductibles:terms(value.deductibles),outOfPocketLimits:terms(value.moops),links:{benefits:safePlanLink(value.benefits_url),brochure:safePlanLink(value.brochure_url),network:safePlanLink(value.network_url),formulary:safePlanLink(value.formulary_url)},isIneligible:bool(value.is_ineligible)};
}
export function parsePlanSearch(value:unknown,state:string,year:number,financialHelp:boolean,offset:number){
  if(!plain(value)||!Array.isArray(value.plans)||value.plans.length>2000||!Number.isSafeInteger(value.total)||Number(value.total)<0||Number(value.total)<offset+value.plans.length&&value.plans.length>0)return contract();
  const plans=value.plans.slice(0,MAX_PLANS).map(p=>parsePlan(p,state,year,financialHelp));
  if(new Set(plans.map(p=>p.id)).size!==plans.length)return contract();
  return {plans,total:Number(value.total),nextOffset:plans.length&&offset+plans.length<Number(value.total)?offset+plans.length:null};
}
export function parseEligibility(value:unknown,count:number):EligibilityEstimate[]{if(!plain(value)||!Array.isArray(value.estimates)||value.estimates.length!==count)return contract();return value.estimates.map((e,i)=>{if(!plain(e))return contract();return {personIndex:i,aptc:amount(e.aptc),csr:short(e.csr,160),medicaidChip:bool(e.is_medicaid_chip)};});}
async function responseJson(response:Response,signal:AbortSignal){
  const source=response.body?.getReader();if(!source)return contract();
  const cancel=()=>{void source.cancel('Preview deadline exceeded').catch(()=>{});};
  signal.addEventListener('abort',cancel,{once:true});if(signal.aborted)cancel();
  const body=new ReadableStream<Uint8Array<ArrayBuffer>>({async pull(output){try{const item=await source.read();if(signal.aborted){output.error(new Error('Preview deadline exceeded'));return;}if(item.done)output.close();else output.enqueue(item.value);}catch{output.error(new Error('Invalid provider stream'));}},cancel(reason){return source.cancel(reason);}});
  try{return await readBoundedJsonRequest({body,headers:response.headers},MAX_RESPONSE_BYTES);}finally{signal.removeEventListener('abort',cancel);source.releaseLock();}
}
type Dependencies={env?:MarketplaceEnvironment;fetch?:typeof fetch;now?:()=>Date;timeoutMs?:number};
export async function previewMarketplace(raw:unknown,deps:Dependencies={}):Promise<MarketplaceResult>{
  const input=validateMarketplaceInput(raw),env=deps.env??process.env,key=env.CMS_MARKETPLACE_API_KEY?.trim();
  if(coverageRoute(input.state,input.year).kind!=='FEDERAL_PLATFORM')throw new MarketplaceError('OFFICIAL_ROUTE','Use the official state and coverage-year route for this selection. Federal plan data is not assumed to cover it.',422);
  if(!key)throw new MarketplaceError('NOT_CONFIGURED','Live CMS previews are not connected here yet. Continue through the official Marketplace or a certified assister.',503);
  if(key.length>512||/[\s\x00-\x1f]/.test(key))throw new MarketplaceError('CONFIGURATION','The CMS connection needs operator attention. Official routes remain available.');
  const controller=new AbortController(),transport=deps.fetch??fetch;
  let expire:((reason:MarketplaceError)=>void)|undefined;
  const deadline=new Promise<never>((_resolve,reject)=>{expire=reject;});
  const timer=setTimeout(()=>{controller.abort();expire?.(new MarketplaceError('TIMEOUT','The CMS preview timed out. Try again or continue with the official Marketplace.'));},deps.timeoutMs??15000);
  const retrieve=async(path:string,body?:unknown)=>{
    const url=new URL(BASE+path);url.searchParams.set('apikey',key);
    try{
      if(controller.signal.aborted)throw new MarketplaceError('TIMEOUT','The CMS preview timed out. Try again or continue with the official Marketplace.');
      const response=await Promise.race([transport(url,{method:body===undefined?'GET':'POST',headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal}),deadline]);
      if(!response.ok||!/^application\/(?:[a-z0-9.+-]+\+)?json(?:\s*;|$)/i.test(response.headers.get('content-type')??''))void response.body?.cancel().catch(()=>{});
      if(response.status===401||response.status===403)throw new MarketplaceError('KEY_REJECTED','The CMS connection needs a current authorized key. Use the official Marketplace while it is restored.');
      if(response.status===429)throw new MarketplaceError('PROVIDER_BUSY','CMS has limited preview requests. Please try later or use the official Marketplace.',429);
      if(!response.ok)throw new MarketplaceError('PROVIDER_UNAVAILABLE','CMS could not return this preview. No substitute estimate was created.');
      if(!/^application\/(?:[a-z0-9.+-]+\+)?json(?:\s*;|$)/i.test(response.headers.get('content-type')??''))return contract();
      return await Promise.race([responseJson(response,controller.signal),deadline]);
    }catch(error){if(error instanceof MarketplaceError)throw error;throw new MarketplaceError(controller.signal.aborted?'TIMEOUT':'PROVIDER_UNAVAILABLE',controller.signal.aborted?'The CMS preview timed out. Try again or continue with the official Marketplace.':'CMS could not return a valid bounded preview. No substitute estimate was created.');}
  };
  try{
    const supported=parseMarketYears(await retrieve('/market-years'));
    if(!supported.includes(input.year))throw new MarketplaceError('YEAR_UNAVAILABLE','CMS does not currently list this coverage year for live previews. Confirm it on the official Marketplace.',422);
    const counties=parseCounties(await retrieve(`/counties/by/zip/${input.zipcode}?year=${input.year}`),input.zipcode,input.state);
    const stamp={year:input.year,source:COVERAGE_SOURCES.specification,retrievedAt:(deps.now??(()=>new Date()))().toISOString()};
    if(input.action==='counties')return {kind:'counties',counties,...stamp};
    const county=counties.find(c=>c.fips===input.countyFips);if(!county)throw new MarketplaceError('COUNTY_MISMATCH','Choose a county returned for this ZIP code, state and coverage year.',422);
    const financial=!!input.financialHelp;
    const effectiveDate=`${input.year}-01-01`;
    const household={people:input.people.map(p=>({age:p.age,uses_tobacco:p.usesTobacco,aptc_eligible:financial})),effective_date:effectiveDate,...(input.financialHelp?{income:input.financialHelp.annualIncome,has_married_couple:input.financialHelp.hasMarriedCouple}:{})};
    const place={countyfips:county.fips,state:input.state,zipcode:input.zipcode};
    const found=parsePlanSearch(await retrieve('/plans/search',{place,household,market:'Individual',year:input.year,filter:{division:'HealthCare'},sort:'premium',order:'asc',offset:input.offset}),input.state,input.year,financial,input.offset);
    let eligibilityEstimates:EligibilityEstimate[]|null=null,eligibilityNotice:string|null=null;
    if(financial){try{eligibilityEstimates=parseEligibility(await retrieve(`/households/eligibility/estimates?year=${input.year}`,{place,household,year:input.year}),input.people.length);}catch{eligibilityNotice='The separate financial-help estimate was unavailable. Any returned after-credit premium is still a simplified scenario, not an official determination.';}}
    return {kind:'plans',...found,...stamp,offset:input.offset,county,effectiveDate,financialHelpRequested:financial,eligibilityEstimates,eligibilityNotice,displayLimit:MAX_PLANS};
  }finally{clearTimeout(timer);}
}
