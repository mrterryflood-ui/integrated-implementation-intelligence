import assert from 'node:assert/strict';
import test from 'node:test';
import languages from '../lib/guide-languages.json';
import {matchedTopics} from '../lib/resource-topics';
import {fairHousing} from '../lib/fair-housing';
import {shelterQuestion} from '../lib/shelter-question';
test('Austin guide has English plus all twelve named written translations',()=>{
 assert.deepEqual(languages.map(r=>r[0]),['en','es','zh-Hans','vi','ar','ko','fr','hi','ne','sw','ps','my','ti']);
});
for(const row of languages)test(row[0]+' guide headings and local resource retrieval',()=>{
 assert.equal(row.length,24);assert.ok(row.every(x=>x.trim()));
 assert.ok(matchedTopics(row[17]).includes('shelter'));
 assert.ok(matchedTopics(row[18]).includes('fair'));
 assert.ok(shelterQuestion(row[17]));
 const answer=fairHousing(row[18]);
 assert.ok(answer);assert.ok(answer.guidance.sources.some(s=>s.url==='https://www.hud.gov/reporthousingdiscrimination'));
 assert.ok(JSON.stringify(answer.guidance.steps).includes('800-669-9777'));
 assert.ok(!JSON.stringify(answer).includes('512-974'));
});
