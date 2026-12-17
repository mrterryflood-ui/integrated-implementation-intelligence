import test from 'node:test';
import assert from 'node:assert/strict';
import {shelterQuestion} from '../lib/shelter-question';
import {AUSTIN_RESOURCE_PATHWAYS} from '../lib/austin-resource-pathways';
import {spanish} from '../app/austin/plan-language';
test('urgent housing questions can get local help without a remote search',()=>{
 for(const q of ['I need shelter tonight','Estoy sin hogar','living in my car','nowhere to go','I am homeless','ECHO coordinated assessment'])assert.equal(shelterQuestion(q),true,q);
 for(const q of ['pet shelter','housing construction','rent prices','funding'])assert.equal(shelterQuestion(q),false,q);
});
test('housing plan contains distinct Austin shelter, assessment and prevention routes in both languages',()=>{
 const links=AUSTIN_RESOURCE_PATHWAYS['Housing stability'].links;
 assert.equal(links[0][1],'/austin#housing-help');
 for(const url of ['https://www.austinecho.org/gethelp/','https://www.austintexas.gov/homeless-strategies/shelters','https://www.austintexas.gov/housing/rental-assistance'])assert.ok(links.some(l=>l[1]===url));
 for(const [label] of links)assert.notEqual(spanish(label),label);
});
import {safetyRoute} from '../lib/panorama-first-contact';
test('national English and Spanish shelter prompts preserve emergency and safeguarding precedence',()=>{
 for(const q of ['shelters near me','need a place to stay','no tengo dónde dormir','evicted today','sleeping outside','emergency housing'])assert.equal(shelterQuestion(q),true,q);
 assert.equal(safetyRoute('homeless tonight with chest pain'),'potential-emergency');
 assert.equal(safetyRoute('I am homeless and fleeing domestic violence'),'safeguarding');
});
