import {coverageState, coverageYear, CoverageInputError, plain} from './contracts';

export type County = {fips:string;name:string;state:string;zipcode:string};
export type CostTerm = {amount:number|null;display:string|null;network:string|null;type:string|null;family:string|null;csr:string|null;individual:boolean|null;familyApplies:boolean|null};
export type PlanPreview = {id:string;name:string;issuer:string|null;state:string;year:number;metal:string|null;type:string|null;monthlyPremium:number|null;monthlyWithEstimatedCredit:number|null;deductibles:CostTerm[];outOfPocketLimits:CostTerm[];links:{benefits:string|null;brochure:string|null;network:string|null;formulary:string|null};isIneligible:boolean|null};
export type EligibilityEstimate = {personIndex:number;aptc:number|null;csr:string|null;medicaidChip:boolean|null};
export type Applicant = {age:number;usesTobacco:boolean};
export type FinancialHelpScenario = {annualIncome:number;taxHouseholdSize:number;hasMarriedCouple:boolean;allMembersApplying:true;assumeAptcEligible:true};
export type MarketplaceInput = {action:'counties';state:string;year:number;zipcode:string;consent:true}|{action:'plans';state:string;year:number;zipcode:string;countyFips:string;people:Applicant[];financialHelp:FinancialHelpScenario|null;offset:number;consent:true};
export type MarketplaceResult = {kind:'counties';counties:County[];year:number;source:string;retrievedAt:string}|{kind:'plans';plans:PlanPreview[];total:number;offset:number;nextOffset:number|null;year:number;county:County;effectiveDate:string;financialHelpRequested:boolean;eligibilityEstimates:EligibilityEstimate[]|null;eligibilityNotice:string|null;source:string;retrievedAt:string;displayLimit:number};
export type MarketplaceCapability = {configured:boolean;liveVerified:false;source:string;notice:string};
function exactKeys(value:Record<string,unknown>,keys:string[]){if(Object.keys(value).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(value,k)))throw new CoverageInputError('Only the requested preview fields are accepted.');}
export function validateMarketplaceInput(value:unknown):MarketplaceInput {
  if(!plain(value)||!['counties','plans'].includes(String(value.action)))throw new CoverageInputError('Choose a supported preview action.');
  exactKeys(value,value.action==='counties'?['action','state','year','zipcode','consent']:['action','state','year','zipcode','countyFips','people','financialHelp','offset','consent']);
  const state=coverageState(value.state),year=coverageYear(value.year);
  if(value.consent!==true)throw new CoverageInputError('Choose whether to send these preview details to CMS first.');
  if(typeof value.zipcode!=='string'||!/^\d{5}$/.test(value.zipcode))throw new CoverageInputError('Enter a five-digit ZIP code.');
  const base={state,year,zipcode:value.zipcode,consent:true as const};
  if(value.action==='counties')return {action:'counties',...base};
  if(typeof value.countyFips!=='string'||!/^\d{5}$/.test(value.countyFips))throw new CoverageInputError('Choose the county for this ZIP code.');
  if(!Array.isArray(value.people)||value.people.length<1||value.people.length>8)throw new CoverageInputError('Enter 1–8 people seeking a plan preview. A certified assister can help with other household arrangements.');
  const people=value.people.map(p=>{if(!plain(p))throw new CoverageInputError('Each applicant needs an age and tobacco answer.');exactKeys(p,['age','usesTobacco']);if(!Number.isInteger(p.age)||Number(p.age)<0||Number(p.age)>120||typeof p.usesTobacco!=='boolean')throw new CoverageInputError('Enter a valid age and tobacco answer for each applicant.');return {age:Number(p.age),usesTobacco:p.usesTobacco};});
  let financialHelp:FinancialHelpScenario|null=null;
  if(value.financialHelp!==null){const f=value.financialHelp;if(!plain(f))throw new CoverageInputError('Invalid financial-help scenario.');exactKeys(f,['annualIncome','taxHouseholdSize','hasMarriedCouple','allMembersApplying','assumeAptcEligible']);
    if(typeof f.annualIncome!=='number'||!Number.isFinite(f.annualIncome)||f.annualIncome<0||f.annualIncome>100000000)throw new CoverageInputError('Enter estimated annual household income in dollars, including zero when appropriate.');
    if(f.taxHouseholdSize!==people.length||f.allMembersApplying!==true||f.assumeAptcEligible!==true||typeof f.hasMarriedCouple!=='boolean')throw new CoverageInputError('This simplified financial-help scenario requires every tax-household member to be represented among the applicants and the stated credit-eligibility assumption. Use an official application or assister for a mixed household.');
    if(f.hasMarriedCouple&&people.length<2)throw new CoverageInputError('A household containing a married couple needs at least two represented applicants in this simplified scenario.');
    financialHelp={annualIncome:f.annualIncome,taxHouseholdSize:people.length,hasMarriedCouple:f.hasMarriedCouple,allMembersApplying:true,assumeAptcEligible:true};
  }
  if(!Number.isSafeInteger(value.offset)||Number(value.offset)<0||Number(value.offset)>10000)throw new CoverageInputError('Choose a valid results page.');
  return {action:'plans',...base,countyFips:value.countyFips,people,financialHelp,offset:Number(value.offset)};
}
