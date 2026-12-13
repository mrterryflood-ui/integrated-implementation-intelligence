/** Authenticated owner operations. Credentials and private provider response bodies never enter receipts. */
import {createHash,scryptSync} from 'node:crypto';
import type {Queryable} from '../organizations/database';
import {OrganizationError,lockOrganization,membership,uuid} from '../organizations/service';
import {captureDriveSnapshot,driveReadiness,parseDriveLink,DriveIntakeError,type DriveSnapshot} from './google-drive';
import {marketplaceCapability,previewMarketplace} from './marketplace';
import {validateMarketplaceInput,type MarketplaceInput,type MarketplaceResult} from '../coverage/marketplace-contract';
import {CoverageInputError} from '../coverage/contracts';
import {INTEGRATION_ACCEPTANCE_VERSION,INTEGRATION_CHECKS,INTEGRATION_PROVIDERS,type AcceptanceBinding,type IntegrationProvider,type IntegrationStatus,type IntegrationAcceptanceWorkspace,type IntegrationObservation,type IntegrationReview} from './acceptance-contract';

type Environment=Readonly<Record<string,string|undefined>>;
type Dependencies={env?:Environment;now?:()=>Date;marketplace?:(input:MarketplaceInput)=>Promise<MarketplaceResult>;capture?:(organizationId:string,link:string)=>Promise<DriveSnapshot>};
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const day=86400000;
function object(value:unknown):Record<string,any>{if(!value||typeof value!=='object'||Array.isArray(value))throw new OrganizationError('A structured connection action is required');return value as Record<string,any>;}
function exact(value:Record<string,any>,fields:string[]){if(Object.keys(value).some(key=>!fields.includes(key))||fields.some(key=>!Object.hasOwn(value,key)))throw new OrganizationError('Only the supported connection fields are accepted. Identity and deployment scope come from the server.');}
function provider(value:unknown):IntegrationProvider{if(!INTEGRATION_PROVIDERS.includes(value as IntegrationProvider))throw new OrganizationError('Choose a supported connection');return value as IntegrationProvider;}
function iso(value:any){return new Date(value).toISOString();}
function validIdentity(value:string|undefined){return typeof value==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,159}$/.test(value);}

export function integrationBinding(p:IntegrationProvider,org:string,env:Environment=process.env):{configured:boolean;binding:AcceptanceBinding|null}{
 const ready=p==='cms_marketplace'?marketplaceCapability(env):driveReadiness(env,org);
 const configured=ready.configured&&(p!=='google_drive'||('organizationBound' in ready&&ready.organizationBound===true));
 const environmentId=env.RAILWAY_ENVIRONMENT_ID||env.DIS_ENVIRONMENT_ID;
 const deploymentId=env.RAILWAY_DEPLOYMENT_ID||env.DIS_DEPLOYMENT_ID;
 const sourceRevision=(env.RAILWAY_GIT_COMMIT_SHA||env.DIS_SOURCE_REVISION||'').toLowerCase();
 if(!validIdentity(environmentId)||!validIdentity(deploymentId)||!/^[a-f0-9]{40}$/.test(sourceRevision))return {configured,binding:null};
 // Nonpublic hash binds configuration changes, including credential rotation. No values are returned.
 const publicScope={purpose:'panorama-integration-config-v2',provider:p,organizationId:org,environmentId,deploymentId,origin:env.DIS_PUBLIC_ORIGIN||''};
 const credentialMaterial=p==='cms_marketplace'?
  [env.CMS_MARKETPLACE_API_KEY?.trim()||'']:[env.DIS_GOOGLE_DRIVE_ORGANIZATION_ID?.toLowerCase()||'',env.DIS_GOOGLE_DRIVE_FOLDER_ID||'',env.DIS_GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL||'',env.DIS_GOOGLE_DRIVE_PRIVATE_KEY?.replace(/\\n/g,'\n')||''];
 // A deterministic, domain-separated expensive derivation binds rotation
 // without exposing credential material or retaining a cheap secret digest.
 // Previous binding identifiers deliberately become stale.
 const configurationSha256=scryptSync(JSON.stringify(credentialMaterial),JSON.stringify(publicScope),32).toString('hex');
 return {configured,binding:{environmentId:environmentId!,deploymentId:deploymentId!,sourceRevision,configurationSha256,protocol:INTEGRATION_ACCEPTANCE_VERSION}};
}
function rowBinding(row:any):AcceptanceBinding{return {environmentId:row.environment_id,deploymentId:row.deployment_id,sourceRevision:row.source_revision,configurationSha256:row.configuration_sha256,protocol:row.protocol};}
function matches(row:any,binding:AcceptanceBinding|null){return !!binding&&JSON.stringify(rowBinding(row))===JSON.stringify(binding);}
function observation(row:any):IntegrationObservation|null{return row?{id:row.id,provider:row.provider,state:row.state,observed_at:iso(row.observed_at),result:row.result,binding:rowBinding(row)}:null;}
function review(row:any):IntegrationReview|null{return row?{id:row.id,observation_id:row.observation_id,provider:row.provider,created_at:iso(row.created_at),expires_at:iso(row.expires_at),evidence_reference:row.evidence_reference,evidence_sha256:row.evidence_sha256,checks:row.checks,evidence_kind:'owner_attestation',revoked_at:row.revoked_at?iso(row.revoked_at):null}:null;}
export function integrationStatus(p:IntegrationProvider,org:string,latest:any,accepted:any,rootId:string,env:Environment=process.env,now=new Date()):IntegrationStatus{
 const current=integrationBinding(p,org,env),base={provider:p,configured:current.configured,bindingReady:!!current.binding,binding:current.binding,observation:observation(latest),review:review(accepted)};
 const result=(state:IntegrationStatus['state'],notice:string,liveVerified=false):IntegrationStatus=>({...base,state,notice,liveVerified});
 if(!current.configured)return result('SETUP_REQUIRED','This organization’s connection is not configured. Earlier evidence, if any, does not establish current availability.');
 if(!current.binding)return result('DEPLOYMENT_IDENTITY_REQUIRED','The operator must bind this running service to its environment, deployment and full source revision before recording live evidence.');
 if(!latest)return result('NOT_OBSERVED','No server-observed synthetic exchange has been retained for this organization.');
 if(!matches(latest,current.binding)||latest.root_id!==rootId)return result('STALE','The environment, deployment, source, configuration or verified authority changed. Run a new controlled exchange and review the required cases.');
 if(latest.state!=='observed_success')return result('EXCHANGE_FAILED','The latest controlled exchange did not succeed. Its safe error code is retained; no acceptance is claimed.');
 if(!accepted||accepted.observation_id!==latest.id){
  if(new Date(latest.observed_at).getTime()<now.getTime()-day)return result('STALE','The unreviewed synthetic exchange is older than 24 hours. Run a fresh controlled check before recording acceptance.');
  return result('REVIEW_REQUIRED','A successful synthetic exchange was observed. The owner still needs to record the complete required adverse-case review.');
 }
 if(accepted.revoked_at)return result('REVOKED','The owner withdrew this acceptance. Run a new controlled exchange after the withdrawal, then review and record current evidence before relying on the connection.');
 if(accepted.root_id!==rootId||Date.parse(accepted.expires_at)<=now.getTime())return result('STALE','The recorded acceptance expired or its authority changed. Recheck the connection and its operating boundaries.');
 return result('RECORDED_ACCEPTANCE','A synthetic provider exchange was observed and the owner recorded all required cases for this exact running configuration. The adverse-case review is owner attestation, not independent certification, enrollment, document clearance or human-use acceptance.',true);
}
async function currentRoot(db:Queryable,org:string,actor:string){return (await db.query('SELECT dis_contribution_root($1,$2) AS id',[org,actor])).rows[0]?.id as string|null;}
async function latestObservation(db:Queryable,org:string,p:IntegrationProvider){return (await db.query('SELECT * FROM dis_integration_observations WHERE organization_id=$1 AND provider=$2 ORDER BY observed_at DESC,id DESC LIMIT 1',[org,p])).rows[0];}
async function latestReview(db:Queryable,org:string,p:IntegrationProvider){return (await db.query('SELECT a.*,r.revoked_at FROM dis_integration_acceptances a LEFT JOIN dis_integration_revocations r ON r.acceptance_id=a.id AND r.organization_id=a.organization_id WHERE a.organization_id=$1 AND a.provider=$2 ORDER BY a.created_at DESC,a.id DESC LIMIT 1',[org,p])).rows[0];}
export async function integrationAcceptanceWorkspace(db:Queryable,actor:string,organizationId:unknown,options:Dependencies={}):Promise<IntegrationAcceptanceWorkspace>{
 const org=uuid(organizationId).toLowerCase();await membership(db,org,actor);const root=await currentRoot(db,org,actor);
 if(!root)return {canRecord:false,statuses:[],notice:'Connection acceptance evidence is restricted to the separately verified owner. Workspace administration and contribution delegation do not grant connection authority.'};
 const statuses:IntegrationStatus[]=[];
 for(const p of INTEGRATION_PROVIDERS)statuses.push(integrationStatus(p,org,await latestObservation(db,org,p),await latestReview(db,org,p),root,options.env,options.now?.()));
 return {canRecord:true,statuses,notice:'Positive exchange observations and owner-reported adverse-case evidence remain separate. No credentials, family data or Drive content are shown or retained here.'};
}
function checkTimes(value:unknown,p:IntegrationProvider,now:number){
 if(!Array.isArray(value)||value.length!==INTEGRATION_CHECKS[p].length)throw new OrganizationError('Execute and record every required case; missing, skipped and failed cases cannot be accepted.');
 const required=INTEGRATION_CHECKS[p].map(c=>c[0]) as string[],seen=new Set<string>();
 const checks=value.map(raw=>{const item=object(raw);exact(item,['id','result','executedAt']);const time=typeof item.executedAt==='string'?Date.parse(item.executedAt):NaN;
  if(!required.includes(item.id)||seen.has(item.id)||item.result!=='passed'||!Number.isFinite(time)||time>now||time<now-day)throw new OrganizationError('Every required case needs an actual passed execution time within the last 24 hours. Unexecuted cases remain pending.');
  seen.add(item.id);return {id:item.id as string,result:'passed' as const,executedAt:new Date(time).toISOString()};
 });return checks.sort((a,b)=>a.id.localeCompare(b.id));
}
function safeCode(error:unknown){const code=(error as {code?:unknown})?.code;return typeof code==='string'&&/^[A-Z_]{2,60}$/.test(code)?code:'EXCHANGE_UNAVAILABLE';}

export async function actOnIntegrationAcceptance(db:Queryable,actor:string,raw:unknown,options:Dependencies={}){
 const input=object(raw),action=input.action,p=provider(input.provider),org=uuid(input.organizationId).toLowerCase(),id=uuid(input.requestId).toLowerCase();
 const fields=action==='probe'?['fixture','sanitizedFixture']:action==='accept'?['observationId','evidenceReference','evidenceSha256','checks','expiresAt','ownerAttestation']:action==='revoke'?['acceptanceId','reason']:null;
 if(!fields)throw new OrganizationError('Choose a supported connection action');exact(input,['action','provider','organizationId','requestId',...fields]);
 await lockOrganization(db,org,actor);const root=await currentRoot(db,org,actor);if(!root)throw new OrganizationError('Only the separately verified owner can execute connection checks or record acceptance. Technical administration is not this authority.',403);
 const now=options.now?.()||new Date(),env=options.env||process.env,current=integrationBinding(p,org,env);
 if(action==='revoke'){
  const acceptanceId=uuid(input.acceptanceId),allowed=['operator_hold','evidence_invalid','permissions_changed','configuration_changed','source_changed'];
  if(!allowed.includes(input.reason))throw new OrganizationError('Choose a supported hold reason');
  const target=(await db.query('SELECT id FROM dis_integration_acceptances WHERE id=$1 AND organization_id=$2 AND provider=$3',[acceptanceId,org,p])).rows[0];if(!target)throw new OrganizationError('Acceptance is unavailable in this organization',404);
  const prior=(await db.query('SELECT * FROM dis_integration_revocations WHERE organization_id=$1 AND acceptance_id=$2',[org,acceptanceId])).rows[0];
  if(prior){if(prior.reason!==input.reason)throw new OrganizationError('This acceptance already has a different recorded hold.',409);return {kind:'revocation',id:prior.id,alreadyRecorded:true};}
  const row=(await db.query('INSERT INTO dis_integration_revocations(id,organization_id,acceptance_id,revoked_by,reason) VALUES($1,$2,$3,$4,$5) RETURNING id',[id,org,acceptanceId,actor,input.reason])).rows[0];return {kind:'revocation',id:row.id,alreadyRecorded:false};
 }
 if(!current.configured)throw new OrganizationError('Configure this organization’s provider connection before running or accepting a check.',503);
 if(!current.binding)throw new OrganizationError('The service needs an exact environment, deployment and source identity before live evidence can be retained.',503);
 if(action==='probe'){
  if(input.sanitizedFixture!==true)throw new OrganizationError('Confirm this is a controlled synthetic fixture with no real family or private client data.');
  const fixture=object(input.fixture);let normalized:Record<string,any>;
  try{
   if(p==='cms_marketplace'){exact(fixture,['state','year','zipcode']);const validated=validateMarketplaceInput({action:'counties',...fixture,consent:true});normalized={state:validated.state,year:validated.year,zipcode:validated.zipcode};}
   else{exact(fixture,['sourceUrl']);normalized={sourceUrl:parseDriveLink(fixture.sourceUrl).url};}
  }catch(error){if(error instanceof CoverageInputError||error instanceof DriveIntakeError)throw new OrganizationError(error.message);throw error;}
  const fixtureSha256=hash(normalized),prior=(await db.query('SELECT * FROM dis_integration_observations WHERE id=$1 AND organization_id=$2',[id,org])).rows[0];
  if(prior){if(prior.provider!==p||prior.fixture_sha256!==fixtureSha256||!matches(prior,current.binding)||prior.root_id!==root)throw new OrganizationError('This check request already belongs to different inputs or configuration. Refresh before a new check.',409);return {kind:'observation',observation:observation(prior),alreadyRecorded:true};}
  const recent=Number((await db.query("SELECT count(*)::int AS n FROM dis_integration_observations WHERE organization_id=$1 AND observed_at>now()-interval '1 hour'",[org])).rows[0].n);
  if(recent>=12)throw new OrganizationError('The controlled check allowance is full for this hour. Review existing evidence before retrying.',429);
  let state='observed_success',result:Record<string,unknown>={kind:'server_exchange',data:'synthetic_fixture',code:'SUCCESS'};
  try{
   if(p==='cms_marketplace'){
    const run=options.marketplace||((value:MarketplaceInput)=>previewMarketplace(value,{env}));
    const counties=await run({action:'counties',state:normalized.state,year:normalized.year,zipcode:normalized.zipcode,consent:true});
    if(counties.kind!=='counties'||!counties.counties.length)throw {code:'NO_SYNTHETIC_COUNTY'};
    const plans=await run({action:'plans',state:normalized.state,year:normalized.year,zipcode:normalized.zipcode,countyFips:counties.counties[0].fips,people:[{age:40,usesTobacco:false}],financialHelp:null,offset:0,consent:true});
    if(plans.kind!=='plans'||!plans.plans.length)throw {code:'NO_SYNTHETIC_PLAN'};
    result={...result,countyCount:counties.counties.length,planCount:plans.plans.length,year:normalized.year};
   }else{
    const captured=await (options.capture||((organizationId:string,link:string)=>captureDriveSnapshot(organizationId,link,{env})))(org,normalized.sourceUrl);
    result={...result,representationMime:captured.representationMime,bytes:captured.bytes,contentSha256:captured.sha256};
   }
  }catch(error){state='observed_failure';result={kind:'server_exchange',data:'synthetic_fixture',code:safeCode(error)};}
  if(JSON.stringify(integrationBinding(p,org,env))!==JSON.stringify(current))throw new OrganizationError('Configuration changed while checking. No observation was accepted; repeat against the current configuration.',409);
  const b=current.binding;
  const row=(await db.query('INSERT INTO dis_integration_observations(id,organization_id,provider,observer_subject,root_id,environment_id,deployment_id,source_revision,configuration_sha256,protocol,fixture_sha256,state,result) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb) RETURNING *',[id,org,p,actor,root,b.environmentId,b.deploymentId,b.sourceRevision,b.configurationSha256,b.protocol,fixtureSha256,state,JSON.stringify(result)])).rows[0];
  return {kind:'observation',observation:observation(row),alreadyRecorded:false};
 }
 if(input.ownerAttestation!==true)throw new OrganizationError('The owner must confirm these cases were actually executed and the referenced evidence was inspected.');
 const checks=checkTimes(input.checks,p,now.getTime()),observationId=uuid(input.observationId),expires=typeof input.expiresAt==='string'?Date.parse(input.expiresAt):NaN;
 if(!Number.isFinite(expires)||expires<=now.getTime()||expires>now.getTime()+30*day)throw new OrganizationError('Acceptance must expire within 30 days.');
 if(typeof input.evidenceReference!=='string'||!/^docs\/assurance\/[A-Za-z0-9_./-]+$/.test(input.evidenceReference)||input.evidenceReference.includes('..')||input.evidenceReference.length>240||typeof input.evidenceSha256!=='string'||!/[a-f0-9]{64}/.test(input.evidenceSha256)||input.evidenceSha256.length!==64)throw new OrganizationError('Reference the sanitized evidence record under docs/assurance/ and its exact SHA-256. URLs, credentials and private case details are not accepted.');
 const observed=await latestObservation(db,org,p);
 if(!observed||observed.id!==observationId||observed.state!=='observed_success'||observed.root_id!==root||!matches(observed,current.binding)||Date.parse(observed.observed_at)<now.getTime()-day||Date.parse(observed.observed_at)>now.getTime())throw new OrganizationError('Acceptance requires the latest successful server exchange within 24 hours for this exact configuration and authority.',409);
 const previous=(await db.query('SELECT a.*,r.revoked_at FROM dis_integration_acceptances a LEFT JOIN dis_integration_revocations r ON r.acceptance_id=a.id AND r.organization_id=a.organization_id WHERE a.id=$1 AND a.organization_id=$2',[id,org])).rows[0];
 if(previous){if(previous.revoked_at)throw new OrganizationError('This acceptance was revoked. Run a new controlled exchange after the withdrawal before recording current evidence.',409);if(previous.observation_id!==observationId||previous.provider!==p||previous.evidence_reference!==input.evidenceReference||previous.evidence_sha256!==input.evidenceSha256||iso(previous.expires_at)!==new Date(expires).toISOString()||JSON.stringify(previous.checks)!==JSON.stringify(checks))throw new OrganizationError('This acceptance request already saved different evidence. Reopen the record.',409);return {kind:'acceptance',review:review(previous),alreadyRecorded:true};}
 // Compare on the database clock with full timestamp precision. Date.parse on
 // a driver-returned Date string can discard milliseconds and reject a valid
 // post-withdrawal exchange in the same second.
 const withdrawn=(await db.query('SELECT EXISTS(SELECT 1 FROM dis_integration_revocations r JOIN dis_integration_acceptances a ON a.id=r.acceptance_id AND a.organization_id=r.organization_id JOIN dis_integration_observations o ON o.id=$3 AND o.organization_id=r.organization_id WHERE r.organization_id=$1 AND a.provider=$2 AND r.revoked_at>=o.observed_at) AS blocked',[org,p,observationId])).rows[0]?.blocked;
 if(withdrawn)throw new OrganizationError('A fresh controlled exchange after the latest withdrawal is required. A new request identifier cannot reactivate withdrawn evidence.',409);
 const row=(await db.query('INSERT INTO dis_integration_acceptances(id,organization_id,observation_id,provider,reviewer_subject,root_id,evidence_reference,evidence_sha256,checks,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10) RETURNING *',[id,org,observationId,p,actor,root,input.evidenceReference,input.evidenceSha256,JSON.stringify(checks),new Date(expires).toISOString()])).rows[0];
 return {kind:'acceptance',review:review(row),alreadyRecorded:false};
}
