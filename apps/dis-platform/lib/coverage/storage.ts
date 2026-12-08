import {createHash,randomUUID} from 'node:crypto';
import type {Queryable} from '../organizations/database';
import {lockOrganization,membership,OrganizationError,uuid} from '../organizations/service';
import {CoverageInputError,plain,validateCoveragePlan,type CoveragePlan} from './contracts';
import {COVERAGE_SOURCES,coverageRoute} from './navigation';
export type SavedCoveragePlan={id:string;organizationId:string;version:number;digest:string;body:CoveragePlan;createdAt:string;updatedAt:string};
export type CoverageHistory={version:number;digest:string;createdAt:string}[];
const iso=(v:unknown)=>v instanceof Date?v.toISOString():String(v);
function present(row:any):SavedCoveragePlan{return {id:row.id,organizationId:row.organization_id,version:row.version,digest:row.digest,body:validateCoveragePlan(row.body),createdAt:iso(row.created_at),updatedAt:iso(row.updated_at)};}
function exact(value:Record<string,unknown>,allowed:string[]){if(Object.keys(value).some(k=>!allowed.includes(k))||allowed.some(k=>!Object.hasOwn(value,k)))throw new OrganizationError('Only the private coverage checklist fields are accepted.');}
const sha=(body:CoveragePlan)=>createHash('sha256').update(JSON.stringify(body)).digest('hex');
async function current(db:Queryable,organizationId:string,id:string){const row=(await db.query('SELECT * FROM dis_family_coverage_plans WHERE organization_id=$1 AND id=$2',[organizationId,id])).rows[0];if(!row)throw new OrganizationError('Private coverage checklist unavailable',404);return row;}
export async function listCoveragePlans(db:Queryable,actor:string,organizationId:string){const org=uuid(organizationId);await membership(db,org,actor);return (await db.query('SELECT * FROM dis_family_coverage_plans WHERE organization_id=$1 ORDER BY updated_at DESC,id LIMIT 50',[org])).rows.map(present);}
export async function getCoveragePlan(db:Queryable,actor:string,organizationId:string,id:string){const org=uuid(organizationId);await membership(db,org,actor);return present(await current(db,org,uuid(id)));}
export async function coverageHistory(db:Queryable,actor:string,organizationId:string,id:string):Promise<CoverageHistory>{const org=uuid(organizationId);await membership(db,org,actor);await current(db,org,uuid(id));return (await db.query('SELECT version,digest,created_at FROM dis_family_coverage_versions WHERE organization_id=$1 AND plan_id=$2 ORDER BY version DESC LIMIT 200',[org,id])).rows.map(r=>({version:r.version,digest:r.digest,createdAt:iso(r.created_at)}));}
export async function actOnCoverage(db:Queryable,actor:string,raw:unknown):Promise<{plan:SavedCoveragePlan;replayed:boolean}>{
  if(!plain(raw)||!['create','save'].includes(String(raw.action)))throw new OrganizationError('Choose a supported coverage action.');
  exact(raw,raw.action==='create'?['action','organizationId','requestId','body']:['action','organizationId','id','version','requestId','body']);
  const org=uuid(raw.organizationId),requestId=uuid(raw.requestId).toLowerCase();
  let body:CoveragePlan;try{body=validateCoveragePlan(raw.body);}catch(error){if(error instanceof CoverageInputError)throw new OrganizationError(error.message);throw error;}
  const digest=sha(body),serialized=JSON.stringify(body);if(Buffer.byteLength(serialized)>16384)throw new OrganizationError('The private checklist exceeds its field capacity.',413);
  await lockOrganization(db,org,actor);
  if(raw.action==='create'){
    const prior=(await db.query('SELECT * FROM dis_family_coverage_plans WHERE organization_id=$1 AND owner_subject=$2 AND creation_request_id=$3',[org,actor,requestId])).rows[0];
    if(prior){const first=(await db.query('SELECT digest FROM dis_family_coverage_versions WHERE plan_id=$1 AND version=1',[prior.id])).rows[0];if(first?.digest!==digest)throw new OrganizationError('This create request already refers to different content. The existing checklist was not overwritten.',409);return {plan:present(prior),replayed:true};}
    const count=(await db.query('SELECT count(*)::int AS n FROM dis_family_coverage_plans WHERE organization_id=$1 AND owner_subject=$2',[org,actor])).rows[0].n;
    if(count>=50)throw new OrganizationError('This account already has 50 coverage checklists in this space. Resume an existing checklist.',429);
    const row=(await db.query('INSERT INTO dis_family_coverage_plans(id,organization_id,owner_subject,body,digest,creation_request_id,last_mutation_id) VALUES($1,$2,$3,$4::jsonb,$5,$6,$6) RETURNING *',[randomUUID(),org,actor,serialized,digest,requestId])).rows[0];
    return {plan:present(row),replayed:false};
  }
  const id=uuid(raw.id),row=await current(db,org,id);
  if(!Number.isSafeInteger(raw.version)||Number(raw.version)<1)throw new OrganizationError('The saved revision is required.');
  const replay=(await db.query('SELECT version,digest FROM dis_family_coverage_versions WHERE plan_id=$1 AND mutation_id=$2',[id,requestId])).rows[0];
  if(replay){if(replay.digest!==digest||replay.version!==Number(raw.version)+1)throw new OrganizationError('This save request already refers to a different revision. Nothing was overwritten.',409);return {plan:present(row),replayed:true};}
  if(row.version!==raw.version)throw new OrganizationError('This checklist changed elsewhere. Your draft was not overwritten. Reload the saved revision to compare, or keep your draft exported before replacing it.',409);
  if(row.version>=200)throw new OrganizationError('This checklist has reached 200 retained revisions. Export it and start a new checklist.',429);
  const updated=(await db.query('UPDATE dis_family_coverage_plans SET body=$1::jsonb,digest=$2,version=version+1,last_mutation_id=$3,updated_at=now() WHERE id=$4 AND organization_id=$5 AND version=$6 RETURNING *',[serialized,digest,requestId,id,org,row.version])).rows[0];
  if(!updated)throw new OrganizationError('Revision conflict; nothing was overwritten.',409);
  return {plan:present(updated),replayed:false};
}
export async function exportCoveragePlan(db:Queryable,actor:string,organizationId:string,id:string){const plan=await getCoveragePlan(db,actor,organizationId,id);return {schemaVersion:'panorama.coverage-export.v1',exportedAt:new Date().toISOString(),privacy:'Owner-private checklist. Exporting creates a copy under your control; nothing is sent to a partner.',notice:'Progress and reviewed confirmations are recorded by the account holder, not independently verified by Panorama. This is not an eligibility decision or proof of active insurance.',plan,route:coverageRoute(plan.body.state,plan.body.year),sources:COVERAGE_SOURCES};}
