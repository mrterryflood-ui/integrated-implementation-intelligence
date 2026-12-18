import test from 'node:test';
import assert from 'node:assert/strict';
import {isCounty,shapes,directory,countyUrl} from '../lib/county-shapes';
import travis from '../lib/travis-2020.json';
import {GET} from '../app/api/county/route';

test('2020 directory includes equivalents and preserves leading zeros',()=>{
 assert.equal(Object.keys(directory).length,3234);
 assert.equal(new Set(Object.values(directory).map(n=>n.slice(0,2))).size,56);
 assert.equal(directory['48453'],'TX · Travis County');
 assert.equal(isCounty('02020'),true);
 assert.equal(isCounty('constructor'),false);
 assert.throws(()=>countyUrl('48453 OR 1=1'));
});
test('Travis base layer operates offline and rejects partial or conflicting geometry',async()=>{
 const res=await GET(new Request('https://example.test/api/county?fips=48453'));
 assert.equal(res.status,200);
 const {rows}=await res.json();
 assert.equal(rows.length,290);
 assert.equal(new Set(rows.map((r:{id:string})=>r.id)).size,290);
 assert.equal(rows.reduce((n:number,r:{people:number})=>n+r.people,0),1290188);
 assert.throws(()=>shapes({...travis,exceededTransferLimit:true},'48453'));
 assert.throws(()=>shapes(travis,'48491'));
 assert.throws(()=>shapes({...travis,features:travis.features.slice(1)},'48453'));
 const copy=structuredClone(travis);
 copy.features[0]=copy.features[1];
 assert.throws(()=>shapes(copy,'48453'));
 assert.equal((await GET(new Request('https://example.test/api/county?fips=48491&layer=council'))).status,400);
});

import {estimates} from '../lib/tract-estimates';
import {comparison} from '../lib/tract-comparison';
test('national snapshot keeps margins and suppressed data separate and excludes conflicting Connecticut geography',()=>{
 const tx=estimates('48453');
 assert.equal(Object.keys(tx).length,290);
 assert.deepEqual(tx['48453000101'].slice(0,2),[9.8,5.4]);
 assert.equal(Object.values(tx).filter(v=>v[0]!==null).length,288);
 assert.equal(Object.keys(estimates('06037')).length,2495);
 assert.equal(estimates('06037')['06037990100'],undefined);
 assert.deepEqual(estimates('09001'),{});
});
test('change in changes and ROI use the comparison trend and reject impossible completions',()=>{
 const values=['100','40','100','62','100','40','100','45','1700','150'];
 const result=comparison(values)!;
 assert.equal(result.points.toFixed(1),'17.0');
 assert.equal(result.per?.toFixed(2),'100.00');
 assert.equal(result.roi?.toFixed(1),'50.0');
 values[1]='101';assert.equal(comparison(values),null);
});

import {directory as cityDirectory,peers} from '../lib/place-peers';
test('place peers use 2020 population only and preserve unavailable social fields and uncertainty',()=>{
 const all=cityDirectory();
 assert.equal(all.length,29923);
 assert.equal(all.filter(p=>p[4]).length,18804);
 const a=peers('4805000')!;
 assert.equal(a.origin[2],'Austin');
 assert.equal(a.options[0][2],'Jacksonville');
 assert.equal(a.options[1][2],'Fort Worth');
 assert.equal(a.origin[8],null);
 assert.deepEqual(a.origin[5],[14.5,13.1,15.9]);
 assert.ok(a.options.every(p=>p[4]&&p[0]!==a.origin[0]&&Math.abs(p[3]-a.origin[3])<=a.origin[3]*.25));
 assert.equal(peers('48453'),null);
 assert.equal(estimates('48453')['48453000101'][12],0.1173);
});
