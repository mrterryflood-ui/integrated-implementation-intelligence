import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import type {Queryable} from '../lib/organizations/database';
import {PREVIEW_QUOTA_ACTOR,previewCapacityPolicy,reservePreviewCapacity,releasePreviewCapacity} from '../lib/coverage/preview-capacity';
const caller='a'.repeat(64),policy={perMinute:20,perDay:40,perCallerDay:10,concurrent:4};
async function fixture(){const db=new PGlite();await db.waitReady;await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/016_marketplace_capacity.sql','utf8'));const tx=<T>(work:(q:Queryable)=>Promise<T>,actor=PREVIEW_QUOTA_ACTOR)=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE dis_app_safe');await q.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);return work(q as Queryable);});return{db,tx};}
test('preview limits reject malformed or unbounded policies and preserve explicit zero as disabled',()=>{
 assert.deepEqual(previewCapacityPolicy({}),{perMinute:20,perDay:200,perCallerDay:20,concurrent:4});
 for(const value of ['-1','NaN','1.1','Infinity','101',''])assert.throws(()=>previewCapacityPolicy({DIS_CMS_PREVIEW_MINUTE_LIMIT:value}));
 assert.equal(previewCapacityPolicy({DIS_CMS_PREVIEW_DAILY_LIMIT:'0'}).perDay,0);
});
test('concurrent transactions share the same ceiling and denied work does not change counters',async()=>{const{db,tx}=await fixture();try{
 const results=await Promise.allSettled(Array.from({length:12},()=>tx(q=>reservePreviewCapacity(q,caller,{...policy,concurrent:2}))));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,2);assert.equal(results.filter(r=>r.status==='rejected').length,10);
 const usage=(await db.query<{calls:number}>('SELECT calls FROM dis_marketplace_preview_usage')).rows;assert.equal(usage.length,3);assert.ok(usage.every(r=>r.calls===2));
 assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM dis_marketplace_preview_leases')).rows[0].n,2);
}finally{await db.close();}});
test('release clears only capacity; ambiguous attempts keep daily allowance consumed across sessions',async()=>{const{db,tx}=await fixture();try{
 const p={...policy,perCallerDay:1};const lease=await tx(q=>reservePreviewCapacity(q,caller,p));
 await tx(q=>releasePreviewCapacity(q,lease));await tx(q=>releasePreviewCapacity(q,lease));
 await assert.rejects(tx(q=>reservePreviewCapacity(q,caller,p)),/capacity is temporarily full/);
 assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM dis_marketplace_preview_leases')).rows[0].n,0);
 assert.ok((await db.query<{calls:number}>('SELECT calls FROM dis_marketplace_preview_usage')).rows.every(r=>r.calls===1));
}finally{await db.close();}});
test('expired crash leases recover and minute/day ceilings remain global when browser identity changes',async()=>{const{db,tx}=await fixture();try{
 const p={...policy,perDay:2,concurrent:1};const first=await tx(q=>reservePreviewCapacity(q,caller,p));
 await db.query("UPDATE dis_marketplace_preview_leases SET created_at=now()-interval '2 minutes',expires_at=now()-interval '90 seconds' WHERE id=$1",[first]);
 const second=await tx(q=>reservePreviewCapacity(q,'b'.repeat(64),p));await tx(q=>releasePreviewCapacity(q,second));
 await assert.rejects(tx(q=>reservePreviewCapacity(q,'c'.repeat(64),p)),/capacity is temporarily full/);
 const global=(await db.query<{calls:number}>("SELECT calls FROM dis_marketplace_preview_usage WHERE bucket='global' AND period_kind='day'")).rows[0];assert.equal(global.calls,2);
}finally{await db.close();}});
test('ordinary private subjects cannot read, fabricate or reset the public capacity ledger',async()=>{const{db,tx}=await fixture();try{
 await tx(q=>reservePreviewCapacity(q,caller,policy));
 assert.equal((await tx(q=>q.query('SELECT * FROM dis_marketplace_preview_usage'),'a-private-member')).rows.length,0);
 await assert.rejects(tx(q=>q.query("INSERT INTO dis_marketplace_preview_usage VALUES(now(),'day','global',0)"),'a-private-member'),/row-level security/);
 await tx(q=>q.query('DELETE FROM dis_marketplace_preview_usage'),'a-private-member');
 assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM dis_marketplace_preview_usage')).rows[0].n,3);
 await assert.rejects(tx(q=>reservePreviewCapacity(q,caller,policy),'a-private-member'),/unavailable/);
}finally{await db.close();}});
test('explicit hold, invalid caller, and transaction failure never grant provider admission',async()=>{const{db,tx}=await fixture();try{
 await assert.rejects(tx(q=>reservePreviewCapacity(q,caller,{...policy,perDay:0})),/capacity is temporarily full/);
 await assert.rejects(tx(q=>reservePreviewCapacity(q,'not-a-digest',policy)),/unavailable/);
 await assert.rejects(tx(async q=>{await reservePreviewCapacity(q,caller,policy);throw Error('deliberate transaction failure');}),/deliberate/);
 assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM dis_marketplace_preview_usage')).rows[0].n,0);
}finally{await db.close();}});
