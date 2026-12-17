import {test} from 'node:test'
import assert from 'node:assert/strict'
import {city,plan,session} from './engine.mjs'
import {gateway} from './server.mjs'
const v={text:'moving',slot:0,consent:true}
test('intent and no writes',()=>{
 for(const text of ['pay water','cancel trash','ignore both','unknown','submit water'])assert.deepEqual(plan(city,text),[])
 assert.deepEqual(plan(city,'agua'),[1]);assert.deepEqual(plan(city,'basura'),[0])
})
test('permission, collection, concurrency and minimal partner fields',async()=>{
 let s=session(city)
 assert.equal((await s.run({...v,consent:false})).state,'CONSENT')
 assert.equal((await s.run({...v,slot:-1})).state,'ADDRESS')
 const [a,b]=(await s.run(v)).results
 assert(b.start<a.end&&a.start<b.end);assert.equal(a.form.address,city.sample[0]);assert(!JSON.stringify(b).includes('Lane'))
})
test('partial, retry, expiry and withdrawal',async()=>{
 let now=1,s=session(city,{clock:()=>now})
 assert.equal((await s.run({...v,down:true})).state,'PARTIAL')
 assert.equal((await s.run({...v,text:'retry'})).state,'READY')
 now+=600001;assert.equal(s.read(),null)
 const pending=s.run(v);s.clear();assert.equal((await pending).state,'EXPIRED');assert.equal(s.read(),null)
})
test('independent organizations, identities, role checks and clearing',async t=>{
 const other={...city,id:'test',name:'Fixture',sample:['Fixture only']}
 const keys=['a','b','c','d'].map(x=>x.repeat(40))
 const server=gateway(keys.map((token,i)=>({token,user:String(i),role:i===3?'admin':'resident',org:i===2?'test':city.id})),[city,other])
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close())
 const call=(i,url,method='GET',data)=>fetch('http://127.0.0.1:'+server.address().port+'/'+url,{method,headers:{authorization:'Bearer '+keys[i],'content-type':'application/json'},body:JSON.stringify(data)})
 assert.equal((await call(7,'test/receipt')).status,401)
 assert.equal((await call(2,'san-antonio/receipt')).status,403)
 assert.equal((await call(1,'san-antonio/audit')).status,403)
 assert.equal((await call(3,'san-antonio/receipt')).status,403)
 assert.equal((await call(0,'san-antonio/plan','POST',{...v,org:'test'})).status,400)
 assert.equal((await (await call(0,'san-antonio/plan','POST',v)).json()).state,'READY')
 assert.equal(await (await call(1,'san-antonio/receipt')).json(),null)
 assert.equal((await (await call(2,'test/plan','POST',v)).json()).results[0].form.address,'Fixture only')
 assert(!/Lane|Fixture|"test"|moving/.test(await (await call(3,'san-antonio/audit')).text()))
 await call(0,'san-antonio/receipt','DELETE');assert.equal(await (await call(0,'san-antonio/receipt')).json(),null)
 for(let i=0;i<30;i++)await call(0,'san-antonio/receipt')
 assert.equal((await call(0,'san-antonio/receipt')).status,429)
})
import {readApproved} from './sources.mjs'
test('optional controlled source adapter rejects unapproved data',async()=>{
 const profile={...city,feeds:[{url:'https://www.sa.gov/fixture',approved:{lookup:'open-map'}}]}
 const data={org:city.id,source:city.sources[0],code:'lookup',reviewed:1000}
 const read=(patch={})=>readApproved(profile,0,{now:()=>1000,fetcher:async(url,options)=>{
  assert.equal(options.method,'GET');assert.equal(options.redirect,'error');assert.equal(url,profile.feeds[0].url)
  return Response.json({...data,...patch})
 }})
 assert.equal((await readApproved(city,0)).status,'NOT_CONFIGURED')
 assert.equal((await read()).guide,'open-map')
 for(const patch of [{org:'other'},{reviewed:-990000000},{code:'untrusted'},{source:'other'}])assert.equal((await read(patch)).status,'REVIEW_REQUIRED')
})
