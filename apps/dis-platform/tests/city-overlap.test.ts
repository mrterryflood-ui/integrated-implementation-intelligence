import {compareTracts} from '../lib/city-overlap';
import type {Tract} from '../lib/austin-community';
import test from 'node:test';
import assert from 'node:assert/strict';
test('map uses the selected variable and pairs only reported tract values',()=>{
 const rows=[[-1,3],[0,2],[1,1],[3,null]].map(([a,b],i)=>({geoid:String(i),measures:{a,b}} as unknown as Tract));
 const pair=compareTracts(rows,'a','b');
 assert.equal(pair.r,-1);assert.equal(pair.groups.size,3);assert.equal(pair.mx,0);
 assert.equal(pair.scores.get('0'),0);assert.equal(pair.scores.get('3'),100);
 assert.deepEqual(pair.counts,[1,1,1,0]);assert.equal(pair.points[0].y,1);
 assert.equal(compareTracts(rows.slice(0,2),'a','b').r,null);
 assert.equal(compareTracts(rows,'a','unknown').groups.size,0);
 assert.equal(compareTracts(rows,'b','a').scores.get('3'),null);
});
