import {emptyCoveragePlan,plain,validateCoveragePlan,type CoveragePlan} from './contracts';
export const COVERAGE_HANDOFF_TTL_MS=20*60*1000;
export const COVERAGE_HANDOFF_PREFIX='panorama.coverage-preparation.';
export const COVERAGE_HANDOFF_SCHEMA='panorama.coverage-preparation.v1';
export const coverageDraftNonce=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
type SessionStore=Pick<Storage,'getItem'|'setItem'|'removeItem'|'key'|'length'>;
type Preparation={schemaVersion:typeof COVERAGE_HANDOFF_SCHEMA;createdAt:number;expiresAt:number;choices:Pick<CoveragePlan,'state'|'year'|'priorities'|'paths'>};
export type PreparationRead={status:'ready';body:CoveragePlan;expiresAt:number}|{status:'missing'|'expired'|'invalid'|'unavailable'};
function preparedChoices(plan:CoveragePlan){const checked=validateCoveragePlan(plan);return {state:checked.state,year:checked.year,priorities:checked.priorities,paths:checked.paths};}
export function coveragePreparationBody(plan:CoveragePlan):CoveragePlan{const choices=preparedChoices(plan);return {...emptyCoveragePlan(choices.state,choices.year),...choices};}
export function writeCoveragePreparation(storage:SessionStore,plan:CoveragePlan,nonce:string,now=Date.now()):void{
 if(!coverageDraftNonce(nonce))throw new Error('A valid preparation reference is required.');
 const preparation:Preparation={schemaVersion:COVERAGE_HANDOFF_SCHEMA,createdAt:now,expiresAt:now+COVERAGE_HANDOFF_TTL_MS,choices:preparedChoices(plan)};
 // One explicit preparation per tab; no sensitive preview fields enter here.
 const old:string[]=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(COVERAGE_HANDOFF_PREFIX))old.push(key);}for(const key of old)storage.removeItem(key);
 storage.setItem(COVERAGE_HANDOFF_PREFIX+nonce,JSON.stringify(preparation));
}
export function readCoveragePreparation(storage:SessionStore,nonce:string,now=Date.now()):PreparationRead{
 if(!coverageDraftNonce(nonce))return {status:'invalid'};const key=COVERAGE_HANDOFF_PREFIX+nonce;
 try{const text=storage.getItem(key);if(text===null)return {status:'missing'};
  const remove=(status:'invalid'|'expired'):PreparationRead=>{storage.removeItem(key);return {status};};
  if(text.length>8192)return remove('invalid');let value:unknown;try{value=JSON.parse(text);}catch{return remove('invalid');}
  if(!plain(value)||Object.keys(value).length!==4||value.schemaVersion!==COVERAGE_HANDOFF_SCHEMA||!Number.isSafeInteger(value.createdAt)||!Number.isSafeInteger(value.expiresAt)||Number(value.expiresAt)-Number(value.createdAt)!==COVERAGE_HANDOFF_TTL_MS||Number(value.createdAt)>now+60000)return remove('invalid');
  if(Number(value.expiresAt)<=now)return remove('expired');
  if(!plain(value.choices)||Object.keys(value.choices).length!==4||!['state','year','priorities','paths'].every(k=>Object.hasOwn(value.choices as object,k)))return remove('invalid');
  try{const body=validateCoveragePlan({...emptyCoveragePlan(),...value.choices});return {status:'ready',body,expiresAt:Number(value.expiresAt)};}catch{return remove('invalid');}
 }catch{return {status:'unavailable'};}
}
export function takeCoveragePreparation(storage:SessionStore,nonce:string,now=Date.now()):PreparationRead{const result=readCoveragePreparation(storage,nonce,now);if(coverageDraftNonce(nonce)){try{storage.removeItem(COVERAGE_HANDOFF_PREFIX+nonce);}catch{return {status:'unavailable'};}}return result;}
export function discardCoveragePreparation(storage:SessionStore,nonce:string){if(coverageDraftNonce(nonce))storage.removeItem(COVERAGE_HANDOFF_PREFIX+nonce);}
