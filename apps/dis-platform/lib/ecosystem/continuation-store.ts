import {createHash,randomUUID} from 'node:crypto';
import type {Queryable} from '../organizations/database';
import {ContractError} from './contracts';
import {createContinuation,digestInput,nextBatch,retryUnavailable,type Continuation} from './continuation';

export type SavedContinuation={id:string;version:number;body:Continuation;lease_token:string|null;lease_until:Date|string|null;created?:boolean};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const assertId=(id:string)=>{if(!UUID.test(id))throw new ContractError('INVALID_RUN','A valid saved engagement identifier is required.');};
export async function startRun(db:Queryable,actor:string,key:string,input:unknown):Promise<SavedContinuation>{
 assertId(key);
 const body=createContinuation(input),digest=digestInput(input);
 // Idempotency is scoped to the verified subject. No side effect precedes this row.
 const inserted=await db.query(`INSERT INTO dis_ecosystem_runs(id,owner_subject,request_key,input_digest,body)
 VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT(owner_subject,request_key) DO NOTHING RETURNING id`,[body.id,actor,key,digest,JSON.stringify(body)]);
 const row=(await db.query(`SELECT id,version,body,lease_token,lease_until,input_digest FROM dis_ecosystem_runs WHERE owner_subject=$1 AND request_key=$2`,[actor,key])).rows[0];
 if(!row)throw new ContractError('RUN_UNAVAILABLE','Unable to retain this engagement.');
 if(row.input_digest!==digest)throw new ContractError('IDEMPOTENCY_CONFLICT','That request identifier already belongs to a different engagement.');
 return {...row,created:inserted.rows.length>0};
}
export async function getRun(db:Queryable,actor:string,id:string):Promise<SavedContinuation>{
 assertId(id);
 const row=(await db.query('SELECT id,version,body,lease_token,lease_until FROM dis_ecosystem_runs WHERE id=$1 AND owner_subject=$2',[id,actor])).rows[0];
 if(!row)throw new ContractError('RUN_NOT_FOUND','Saved engagement not found.');
 return row;
}
export async function listRuns(db:Queryable,actor:string){
 return (await db.query(`SELECT id,version,body->'plan'->'input'->>'problem' AS problem,body->>'status' AS status,updated_at
 FROM dis_ecosystem_runs WHERE owner_subject=$1 ORDER BY updated_at DESC,id LIMIT 20`,[actor])).rows;
}

/** Claim is a short database transaction. Network calls never hold a database lock.
 * A lost lease is an uncertain prior read, not proof no read happened. The next
 * explicit retry can recover it, but consumes an attempt and quota again. */
export async function claimRun(db:Queryable,actor:string,id:string,version:number,retry=false):Promise<SavedContinuation>{
 if(!Number.isSafeInteger(version)||version<1)throw new ContractError('INVALID_VERSION','Supply the saved engagement version.');
 const row=await getRun(db,actor,id);
 if(row.version!==version)throw new ContractError('RUN_CONFLICT','This engagement changed. Reload it before continuing.');
 if(row.lease_token){
  if(!row.lease_until||Date.parse(String(row.lease_until))>Date.now())throw new ContractError('RUN_BUSY','A batch is already running. Reopen its saved status shortly.');
  throw new ContractError('RUN_INTERRUPTED','The previous batch was interrupted. Recover its status before a bounded retry.');
 }
 const body=retry?retryUnavailable(row.body):row.body;
 if(!nextBatch(body))return {...row,body};
 const token=randomUUID();
 const updated=(await db.query(`UPDATE dis_ecosystem_runs SET lease_token=$4,lease_until=now()+interval '90 seconds',body=$5::jsonb,version=version+1,updated_at=now()
 WHERE id=$1 AND owner_subject=$2 AND version=$3 AND lease_token IS NULL RETURNING id,version,body,lease_token,lease_until`,[id,actor,version,token,JSON.stringify(body)])).rows[0];
 if(!updated)throw new ContractError('RUN_CONFLICT','Another request already claimed this batch.');
 return updated;
}
export async function finishRun(db:Queryable,actor:string,claim:SavedContinuation,body:Continuation):Promise<SavedContinuation>{
 if(!claim.lease_token)throw new ContractError('RUN_CONFLICT','A current execution lease is required.');
 const encoded=JSON.stringify(body);
 if(Buffer.byteLength(encoded)>8_000_000)throw new ContractError('RUN_STORAGE_LIMIT','This evidence exceeds the saved engagement capacity. Retain the current original and split the next inquiry; no evidence was silently shortened.');
 const row=(await db.query(`UPDATE dis_ecosystem_runs SET body=$5::jsonb,version=version+1,lease_token=NULL,lease_until=NULL,updated_at=now()
 WHERE id=$1 AND owner_subject=$2 AND version=$3 AND lease_token=$4 AND lease_until>now()
 RETURNING id,version,body,lease_token,lease_until`,[claim.id,actor,claim.version,claim.lease_token,encoded])).rows[0];
 if(!row)throw new ContractError('RUN_CONFLICT','The execution lease expired or changed. No completion was claimed.');
 return row;
}
export async function recoverRun(db:Queryable,actor:string,id:string,version:number):Promise<SavedContinuation>{
 const row=await getRun(db,actor,id);
 if(row.version!==version||!row.lease_token||!row.lease_until||Date.parse(String(row.lease_until))>Date.now())throw new ContractError('RUN_CONFLICT','Only an expired interrupted batch can be recovered.');
 const {applyBatch}=await import('./continuation');
 const {emptyReceipt}=await import('./contracts');
 const {continuationResult}=await import('./continuation');
 const plan=nextBatch(row.body);
 if(!plan)throw new ContractError('RUN_CONFLICT','No interrupted work was found.');
 const receipts=plan.selected.map(cap=>emptyReceipt(cap,'UPSTREAM_ERROR','The worker stopped before its receipt was retained. Whether the source read completed is unknown; retry only after review.'));
 const prior=continuationResult(row.body);
 const recovered=applyBatch(row.body,{...prior,plan,receipts,items:[],sourceCount:0,evidenceRecordCount:0,networkRequests:0,networkRequestAccounting:'INTERRUPTED_ATTEMPTS_UNKNOWN',durationMs:0,receiptHash:createHash('sha256').update(JSON.stringify(receipts)).digest('hex'),startedAt:row.body.updatedAt,finishedAt:new Date().toISOString()});
 const updated=(await db.query(`UPDATE dis_ecosystem_runs SET body=$5::jsonb,version=version+1,lease_token=NULL,lease_until=NULL,updated_at=now()
 WHERE id=$1 AND owner_subject=$2 AND version=$3 AND lease_token=$4 AND lease_until<=now()
 RETURNING id,version,body,lease_token,lease_until`,[id,actor,version,row.lease_token,JSON.stringify(recovered)])).rows[0];
 if(!updated)throw new ContractError('RUN_CONFLICT','The interrupted batch changed. Reload before recovery.');
 return updated;
}
