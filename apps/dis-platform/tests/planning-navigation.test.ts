import test from 'node:test';
import assert from 'node:assert/strict';
import {planningReturnPath} from '../lib/planning-navigation';
test('the chosen tool survives sign-in without permitting arbitrary redirect paths',()=>{
 assert.equal(planningReturnPath({view:'meetings'}),'/planning?view=meetings');
 assert.equal(planningReturnPath({view:'implementation',organizationId:'edb8435b-093e-4ec3-a268-244c3480dc17'}),'/planning?view=implementation&organizationId=edb8435b-093e-4ec3-a268-244c3480dc17');
 assert.equal(planningReturnPath({view:'https://example.org',organizationId:'../private',redirect:'https://example.org'}),'/planning');
 assert.equal(planningReturnPath({view:['meetings','knowledge']}),'/planning');
});


test('coverage sign-in retains only routing context and contributions retain the chosen view',()=>{
 assert.equal(planningReturnPath({view:'coverage',state:'CT',year:'2027',income:'50000',name:'Private name'}),'/planning?view=coverage&state=CT&year=2027');
 assert.equal(planningReturnPath({view:'coverage',state:'https://example.org',year:'2027&redirect=x'}),'/planning?view=coverage');
 assert.equal(planningReturnPath({view:'contributions',state:'TX',year:'2027'}),'/planning?view=contributions');
});


test('only an opaque coverage preparation reference survives sign-in',()=>{
 const nonce='6fbb0b34-45ab-49de-a89f-a09531db7e44';
 assert.equal(planningReturnPath({view:'coverage',state:'CT',year:'2027',coverageDraft:nonce,income:'42000'}),'/planning?view=coverage&state=CT&year=2027&coverageDraft='+nonce);
 assert.equal(planningReturnPath({view:'coverage',coverageDraft:'https://outside.example/redirect'}),'/planning?view=coverage');
 assert.equal(planningReturnPath({view:'contributions',coverageDraft:nonce}),'/planning?view=contributions');
});
