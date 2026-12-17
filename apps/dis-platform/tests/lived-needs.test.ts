import test from 'node:test';
import assert from 'node:assert/strict';
import {routeFirstContact as route} from '../lib/panorama-first-contact';
import {communityClues} from '../lib/community-clues';
import {suggest} from '../lib/panorama-impact';

test('same-day pickup arithmetic generalizes and ambiguous inputs ask for clarification',()=>{
 for(const [q,gap] of [
 ['I get off at 5. It takes 45 minutes. My daughter has to be picked up by 5:30.',15],
 ['My shift ends at 4:15. The trip takes 37 minutes. School pickup closes at 4:45.',7],
 ['My shift ends at 17:05. Travel takes 20 minutes. Child pickup by 17:40.',-15],
 ['Salgo a las cinco. Tardo 45 minutos en recoger a mi hija a las cinco y media.',15],
 ['I get off at 5. School pickup closes at 5:30. Late fee after 45 minutes.',undefined],
 ['School pickup by 5:30. I leave work at 5. Travel takes 45 minutes.',undefined],
 ['I get off at 11 pm. Child pickup by 1 am. Travel takes 40 minutes.',undefined],
 ] as const){const x=route(q);assert.equal(x.primary?.id,'childcare',q);assert.equal(x.need?.gap,gap,q)}
});
test('implicit needs, languages, blocked attempts and role-specific evidence',()=>{
 for(const [q,kind] of [
 ['I have not eaten since yesterday','food'],['No he comido desde ayer','food'],
 ['I have no way home after they moved my visit','ride'],['No tengo cómo regresar de mi cita','ride'],
 ['My biggest customer pays Wednesday. I owe my employees Friday.','payroll'],['Tengo que pagar la nómina','payroll'],
 ['Already called. They said no.','blocked'],['Ya lo intenté','blocked'],
 ['What evidence shows whether transportation improves postpartum follow-up?','evidence'],
 ['¿Qué estudios hay sobre el transporte?','evidence']
 ] as const)assert.equal(route(q).need?.kind,kind,q);
 assert.deepEqual(suggest('I have no way home after they moved my visit').risks,['schedule']);
 assert.ok(suggest('I moved to another city').risks.includes('relocation'));
 assert.equal(route('I have not eaten since yesterday because I am fasting').need,undefined);
 assert.equal(route('I have chest pain and need a ride').need,undefined);
 assert.equal(route('Our nonprofit needs funding for childcare and transportation').primary?.id,'funding');
 assert.equal(route('I have no food').safety,'social-crisis');
 assert.equal(route('My daughter was picked up by a friend. I have chest pain').primary,null);
});
test('Woodhue service paraphrase matches with conflicting and safety controls',()=>{
 const example='The lady said a van does breast checks near the church on Woodhue';
 assert.equal(communityClues(example)?.sources.length,3);
 assert.equal(communityClues(example+' in Dallas')?.sources.length,0);
 assert.equal(communityClues(example+' chest pain'),null);
});
test('do not guess the pickup type, repeat an excluded option or use a superseded deadline',()=>{
 const q='I get off at 5. It takes 45 minutes. Pickup closes at 5:30.';
 assert.equal(route(q).need?.gap,15);
 assert.equal(route(q).primary?.id,'community');
 assert.equal(route(q+' Actually, pickup is at six.').need?.gap,undefined);
 assert.doesNotMatch(route('I get off at 5. It takes 45 minutes. My daughter has pickup at 5:30. No one else can help.').need!.steps.join(' '),/trusted adult/);
});
test('ordinary travel does not assume a clinical appointment',()=>{
 for(const q of ['I need a ride to work','I need a ride to soccer practice','I have no way home after a visit with family','I have no way to get groceries','No tengo transporte al trabajo']){
   const need=route(q).need;
   assert.equal(need?.kind,'ride');
   assert.doesNotMatch(JSON.stringify(need),/practice|clinical|appointment|cita|medico|scheduler/i);
 }
 assert.match(route('I have no way home after they moved my visit').need!.steps.join(' '),/practice/);
});

test('incomplete pickup questions open neutral guidance instead of falling through',()=>{
 for(const q of ['Pickup','I get off work at 5 and have pickup at 5:30','Work ends at 5. Pickup closes at 5:30.','I have pickup after my shift','Tengo recogida después del turno','Salgo a las cinco y tengo recogida a las cinco y media','Pickup at 5:30. No kids.','I get off at 5. It takes 45 minutes. Pickup closes at 5:30. Actually, pickup is at six.']){
  const x=route(q);
  assert.equal(x.need?.kind,'pickup',q);
  assert.equal(x.primary?.id,'community',q);
  assert.equal(x.need?.gap,undefined,q);
  assert.match(x.need!.summary,/What kind of pickup|Qué tipo de recogida/i,q);
  assert.doesNotMatch(JSON.stringify(x.need),/trusted adult|persona de confianza|childcare resources|cuidado infantil/i,q);
 }
 assert.equal(route('Tengo recogida después del turno').need?.es,true);
 assert.equal(route('I get off at 5. It takes 45 minutes. Pickup is by 5:30.').need?.gap,15);
 assert.equal(route('Salgo a las cinco. Tardo 45 minutos. Recogida para las cinco y media.').need?.gap,15);
 assert.equal(route('I get off at 5. It takes 45 minutes. My daughter has pickup at 5:30.').primary?.id,'childcare');
 assert.equal(route('Salgo a las cinco. Tardo 45 minutos en recoger a mi hija a las cinco y media.').primary?.id,'childcare');
 for(const q of ['What time is trash pickup today?','Can I book a pickup truck after work?','What is the package pickup deadline?','¿A qué hora es la recogida de basura?'])assert.notEqual(route(q).need?.kind,'pickup',q);
 assert.equal(route('Pickup after work and I have chest pain').safety,'potential-emergency');
 assert.equal(route('Pickup after work and I have chest pain').need,undefined);
 assert.doesNotMatch(route('Salgo a las cinco. Tardo 45 minutos en recoger a mi hija a las cinco y media. Nadie puede.').need!.steps.join(' '),/persona de confianza/i);
});
