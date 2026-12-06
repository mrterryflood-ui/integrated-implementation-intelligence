import {NetworkBudget,asRecord,boundedText,publicHttps} from './transport';
import {ContractError,emptyReceipt,type Capability,type CapabilityReceipt,type EngagementInput,type EvidenceItem} from './contracts';
import {readAtlasPublicComposition} from './atlas-public-adapter';
import {readHazardPublicLocation} from './hazard-public-adapter';
import {readCensusBaseline} from './census-baseline-adapter';
import {VETERAN_RESOURCE_SERVICE,MENTAL_HEALTH_RESOURCE_SERVICE,readVeteranResources,readMentalHealthResources} from './public-resource-adapters';
import {COMMUNITY_SCORECARD_SERVICE,readCommunityScorecard} from './public-scorecard-adapter';
import {CHILDCORE_DIRECTORY_SERVICE,readChildcoreDirectory} from './childcore-public-directory-adapter';
import {FINLIT_CURRICULUM_SERVICE,FINLIT_MANIFEST_SERVICE,readFinlitCurriculum,readFinlitManifest} from './finlit-public-curriculum-adapter';
const CENSUS='https://api.census.gov',THRIVE='https://thrivingcommunitiesforall.com';
const item=(id:string,title:string,summary:string,url:string,source:string,referencePeriod:string|null,geography:string,data:Record<string,unknown>):EvidenceItem=>({id,title,summary,url,source,retrievedAt:new Date().toISOString(),referencePeriod,geography,status:'SOURCE_REPORTED_NOT_CLAIM_VERIFIED',data});
function failStatus(status:number){if(status!==200)throw new ContractError(status===401?'AUTHENTICATION_REQUIRED':status===403?'SCOPE_DENIED':'UPSTREAM_HTTP_'+status,'Public source returned HTTP '+status+'.');}
async function ceds(cap:Capability,input:EngagementInput,budget:NetworkBudget):Promise<CapabilityReceipt>{
 const result=emptyReceipt(cap,'NEEDS_CONTEXT','County FIPS is needed for regional CEDS context.');
 if(cap.id==='ceds-regional-context'&&!input.geography.countyFips)return result;
 const url=new URL(cap.endpoint!);if(cap.id==='ceds-regional-context')url.searchParams.set('fips',input.geography.countyFips!);
 const before=budget.requests,wire=await budget.request(url.href,{},THRIVE);failStatus(wire.status);const data=asRecord(wire.data);
 const warnings=['Regional source records are leads; adoption, currency and grant-specific applicability require review.','CEDS alignment is not CDBG eligibility, an award, or a compliance certification.'];
 const items:EvidenceItem[]=[];
 if(data.geographyIssues!==undefined&&(!Array.isArray(data.geographyIssues)||data.geographyIssues.length>0))return {...result,state:'INVALID_RESPONSE',finishedAt:new Date().toISOString(),requestCount:budget.requests-before,httpStatus:wire.status,sourceUrl:url.href,responseSha256:wire.sha256,reason:'The owning platform reports an inconsistent region-to-county mapping. No regional evidence was admitted.',limitations:[...warnings,'Resolve the source-controlled geography defect and verify the stored catalog before reuse.']};
 if(cap.id==='ceds-framework'){
  if(!Array.isArray(data.performanceMeasures)||!Array.isArray(data.categories))throw new ContractError('INVALID_CEDS_SCHEMA','ThriveUp CEDS framework fields are missing.');
  const notes=boundedText(data.notes,2000);if(/all.*(?:five|5)|mandatory|universally/i.test(notes))warnings.push('UPSTREAM_CLAIM_DISPUTED: the application’s blanket five-measure mandate is not adopted; current EDA guidance requires a context-relevant evaluation framework.');
  items.push(item('ceds-framework','ThriveUp CEDS planning framework','Existing regional planning categories and proposed performance indicators were retrieved. They are application-supplied indicators, not a universal list of federal mandates.',url.href,'ThriveUp public CEDS service',null,'Regional planning framework',{categories:data.categories.slice(0,12),illustrativeIndicators:data.performanceMeasures.slice(0,12),upstreamNotes:notes,officialGuidance:'https://www.eda.gov/resources/comprehensive-economic-development-strategy',regulatoryReference:'13 CFR 303.7',regulatoryReview:'REQUIRED',upstreamClaimStatus:warnings.some(x=>x.startsWith('UPSTREAM_CLAIM'))?'DISPUTED':'NOT_INDEPENDENTLY_VERIFIED'}));
 }else{
  if(!Array.isArray(data.regions)||data.regions.length>30)throw new ContractError('INVALID_CEDS_SCHEMA','The regional CEDS response did not match its contract.');
  for(const source of data.regions){const r=asRecord(source);if(!Array.isArray(r.countyFips)||!r.countyFips.includes(input.geography.countyFips))throw new ContractError('GEOGRAPHY_CONFLICT','The regional source did not establish the requested county membership.');const name=boundedText(r.eddName,200)||boundedText(r.name,200)||'Regional planning record';const id=String(r.id).slice(0,50);const goals=Array.isArray(data.goals)?data.goals.filter((v:any)=>v&&String(v.regionId)===String(r.id)).slice(0,30).map((v:any)=>({title:boundedText(v.goalTitle||v.title||v.goal,240),description:boundedText(v.goalDescription||v.description,1600),category:boundedText(v.category,100)})):[];
   items.push(item('ceds-region-'+id,name+' — county-level regional context','Regional goal candidates for county '+input.geography.countyFips+'. '+goals.map(g=>g.title).filter(Boolean).join('; '),url.href,'ThriveUp regional CEDS catalog',(Number.isInteger(r.cedsYear)?String(r.cedsYear):boundedText(r.cedsPeriod||r.planPeriod,80))||null,'Region including county '+input.geography.countyFips,{regionId:id,name,state:boundedText(r.state,2),countyFips:(r.countyFips as unknown[]).filter(x=>typeof x==='string'&&/^\d{5}$/.test(x)).slice(0,40),planUrl:publicHttps(r.cedsDocUrl||r.cedsUrl||r.website||r.sourceUrl),goals,adoptedPlanVerified:false,scopeWarning:'Regional context is not a municipal outcome or ZIP-specific statistic.'}));
  }
 }
 return{...result,state:items.length?'RETURNED':'EMPTY_SOURCE_RESULT',finishedAt:new Date().toISOString(),requestCount:budget.requests-before,httpStatus:wire.status,sourceUrl:url.href,responseSha256:wire.sha256,items,reason:items.length?'Existing ThriveUp capability returned source records.':'No matching region was returned; source coverage remains unknown.',limitations:warnings};
}

async function countyHistory(cap:Capability,input:EngagementInput,budget:NetworkBudget):Promise<CapabilityReceipt>{
 const result=emptyReceipt(cap,'NEEDS_CONTEXT','An explicit county FIPS is needed for county-level history. City and ZIP estimates are not inferred.');
 const fips=input.geography.countyFips;if(!fips)return result;
 const url=new URL('/api/community-story',THRIVE);url.searchParams.set('place','county:'+fips);
 const before=budget.requests,wire=await budget.request(url.href,{},THRIVE);failStatus(wire.status);const data=asRecord(wire.data),place=asRecord(data.place),history=asRecord(data.history);
 if(place.resolved!==true||place.countyFips!==fips||place.stateFips!==fips.slice(0,2))throw new ContractError('GEOGRAPHY_CONFLICT','The owning platform did not return the requested county boundary.');
 if(!Array.isArray(history.series)||history.series.length>12)throw new ContractError('INVALID_HISTORY_SCHEMA','The community history did not match its bounded public contract.');
 const allowed=new Set(['population','poverty_rate','median_income','unemployment_rate','bachelors_share']);
 const items:EvidenceItem[]=[];
 for(const raw of history.series){const series=asRecord(raw);if(!allowed.has(String(series.metric)))continue;if(!Array.isArray(series.points)||series.points.length>12)throw new ContractError('INVALID_HISTORY_SCHEMA','Unexpected observation series length.');
  const observations=series.points.map(p=>asRecord(p)).filter(p=>p.label==='Observation'&&Number.isInteger(p.year)&&Number(p.year)>=2000&&Number(p.year)<=new Date().getUTCFullYear()&&(p.value===null||typeof p.value==='number'&&Number.isFinite(p.value)&&p.value>=0)).map(p=>({year:Number(p.year),value:p.value as number|null,label:'SOURCE_REPORTED_ACS_ESTIMATE'})).sort((a,b)=>a.year-b.year);
  if(!observations.some(p=>p.value!==null))continue;
  const latest=observations.filter(p=>p.value!==null).at(-1)!;const title=boundedText(series.label,180)||String(series.metric),unit=boundedText(series.unit,30);const label='County '+fips;
  const summary=`${label}: ${title} was ${latest.value} ${unit} in the ACS five-year vintage ending ${latest.year}. This is county context only, not ${input.geography.kind==='city'?'a city':'a ZIP or individual'} estimate. Margins of error and the precise ratio denominators are not supplied by this endpoint. Overlapping five-year vintages are not independent annual measurements.`;
  const censusSource=new URL('/data/'+latest.year+'/acs/acs5',CENSUS);censusSource.searchParams.set('for','county:'+fips.slice(2));censusSource.searchParams.set('in','state:'+fips.slice(0,2));
  items.push(item('county-'+fips+'-'+series.metric,label+' — '+title,summary,url.href,'ThriveUp delegation / '+boundedText(series.source,180),`${latest.year-4}–${latest.year}`,label,{metric:series.metric,unit,countyFips:fips,geographyKind:'county',sourceReportedSeries:observations,sourceGeneratedAt:boundedText(data.generatedAt,60)||null,marginOfError:null,denominator:null,upstreamReference:censusSource.href,projectionIncluded:false,causalEffectEstablished:false}));
 }
 return{...result,state:items.length?'RETURNED':'EMPTY_SOURCE_RESULT',finishedAt:new Date().toISOString(),requestCount:budget.requests-before,httpStatus:wire.status,sourceUrl:url.href,responseSha256:wire.sha256,items,reason:items.length?'The owning platform returned public county-level Census history using its own integration.':'No usable source observations were returned; missing data is not zero.',limitations:['No provider credential was received or copied by DIS.','County results cannot substitute for city or Census-ZCTA estimates.','The endpoint omits sampling margins of error; precise significance claims are unavailable.','Model projections, counterfactuals and suggested effect magnitudes were excluded.']};
}
export async function runPublicAdapter(cap:Capability,input:EngagementInput,budget:NetworkBudget){
 if(cap.id===CHILDCORE_DIRECTORY_SERVICE.capabilityId)return readChildcoreDirectory(cap,input,budget);
 if(cap.id===FINLIT_CURRICULUM_SERVICE.capabilityId)return readFinlitCurriculum(cap,input,budget);
 if(cap.id===FINLIT_MANIFEST_SERVICE.capabilityId)return readFinlitManifest(cap,input,budget);
 if(cap.id==='census-community-baseline')return readCensusBaseline(cap,input,budget);
 if(cap.id===VETERAN_RESOURCE_SERVICE.capabilityId)return readVeteranResources(cap,input,budget);
 if(cap.id===MENTAL_HEALTH_RESOURCE_SERVICE.capabilityId)return readMentalHealthResources(cap,input,budget);
 if(cap.id===COMMUNITY_SCORECARD_SERVICE.capabilityId)return readCommunityScorecard(cap,input,budget);
 if(cap.id==='continuity-and-emergency-intelligence')return readAtlasPublicComposition(cap,budget);
 if(cap.id==='location-hazard-intelligence')return readHazardPublicLocation(cap,input,budget);
 if(cap.id==='community-county-history')return countyHistory(cap,input,budget);
 if(cap.id==='ceds-framework'||cap.id==='ceds-regional-context')return ceds(cap,input,budget);
 throw new ContractError('ADAPTER_UNAVAILABLE','No reviewed public adapter is bound to this capability.');
}
