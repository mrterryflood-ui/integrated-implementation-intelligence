import test from 'node:test';
import assert from 'node:assert/strict';
import {urgentHelp} from '../lib/resident-safety';
import {fairHousing} from '../lib/fair-housing';
test('institutional silence must not hide a separate emergency',()=>{
 for(const q of ['My bank is not responding to me','The social worker is not responding','The benefits office is not responding','My caseworker does not respond','The clinic is not responding to my messages']){
  assert.equal(urgentHelp(q),null);
  assert.equal(urgentHelp(q+' and my child is not responding')?.safety,'potential-emergency');
 }
 for(const q of ['Mi madre no responde','Me duele el pecho','I am thinking about suicide','No puedo respirar'])assert.equal(urgentHelp(q)?.safety,'potential-emergency');
 assert.equal(urgentHelp('Mi esposo me pega')?.safety,'safeguarding');
});
test('housing context is required for HUD help',()=>{
 for(const q of ["I was refused housing because I'm Black","My landlord won't rent to me because I have kids"])assert.ok(fairHousing(q));
 assert.equal(fairHousing('My food voucher was unfairly denied'),null);
});
