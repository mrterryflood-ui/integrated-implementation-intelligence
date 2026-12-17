import test from 'node:test';
import assert from 'node:assert/strict';
import {offersAustinConfirmation,publicTransitGuidance} from '../lib/public-inquiry';

test('bare Austin offers a choice without presuming Texas',()=>{
 for(const prompt of ['I need a ride to work in Austin tomorrow. What can I do?', 'What are my transportation options in Austin?']){
  assert.equal(publicTransitGuidance(prompt),'LOCAL_UNCONFIRMED');
  assert.equal(offersAustinConfirmation(prompt),true);
 }
 for(const prompt of ['What are my transit options in Austin, Minnesota?', 'I need a ride to work tomorrow.', 'Review studies of public transit options and employment.', 'What are my transportation options in Austin, TX?']){
  assert.equal(offersAustinConfirmation(prompt),false);
 }
 assert.equal(publicTransitGuidance('What are my transportation options in Austin, TX?'),'AUSTIN_TEXAS');
});
