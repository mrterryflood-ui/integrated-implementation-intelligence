import test from 'node:test';
import assert from 'node:assert/strict';
import {actOnOrganization} from '../lib/organizations/service';
import {PLANNING_SCHEMA} from '../lib/planning-fields';

test('Austin initial private save replays only the same payload, user and organization',async()=>{
 const org='95ff40ea-66d5-45fe-adc2-44ca652a0eaa',nonce='a77fa068-d48b-4c75-adcf-ce88d72a1461';
 const rows:any[]=[];
 let locks=0,role='member';
 const db={query:async(sql:string,args:any[])=>{
  if(sql.includes('pg_advisory_xact_lock')){locks++;return {rows:[]};}
  if(sql.includes('FROM dis_organization_members'))return {rows:[{role}]};
  if(sql.includes("body->>'austinPreparationDigest'")){
   assert.match(sql,/owner_subject=\$2 AND kind='draft' AND visibility='private'/);
   return {rows:rows.filter(r=>r.organization_id===args[0]&&r.owner_subject===args[1]&&r.body.austinPreparationDigest===args[2])};
  }
  if(sql.startsWith('INSERT INTO dis_organization_records')){
   const [id,organization_id,owner_subject,kind,title,raw,digest,visibility]=args;
   const row={id,organization_id,owner_subject,kind,title,body:JSON.parse(raw),digest,visibility,version:1};
   rows.push(row);return {rows:[row]};
  }
  throw Error('Unexpected query '+sql);
 }} as any;
 const report={schemaVersion:PLANNING_SCHEMA,title:'Austin test',sections:{}};
 const save=(patch={},actor='first')=>actOnOrganization(db,actor,{action:'save-draft',organizationId:org,report,austinPreparationId:nonce,...patch});
 const first=await save();
 assert.ok(!JSON.stringify(first.body).includes(nonce));
 assert.equal((await save({austinPreparationId:nonce.toUpperCase()})).id,first.id);
 assert.equal(rows.length,1);
 await assert.rejects(save({report:{...report,title:'Changed'}}),{status:409});
 await assert.rejects(save({austinPreparationId:'bad'}),{status:400});
 role='viewer';await assert.rejects(save(),{status:403});role='member';
 first.version=2;await assert.rejects(save(),{status:409});
 assert.equal(rows.length,1);
 assert.notEqual((await save({},'second')).id,first.id);
 assert.notEqual((await save({organizationId:'f77031c3-e417-4f20-bc32-b8447a820ff3'})).id,first.id);
 assert.equal(rows.length,3);assert.equal(locks,8);
});
