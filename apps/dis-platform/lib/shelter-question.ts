import {guideResource} from './guide-retrieval';
// A local prompt only. Never infer location, eligibility or a shelter opening.
export function shelterQuestion(q:string){
 if(/\b(?:research|statistics|prevalence|systematic reviews?|literature reviews?|studies|estudios|estad[ií]sticas|revisi[oó]n sistem[aá]tica)\b/i.test(q)&&!/\b(?:tonight|esta noche|i am homeless)\b/i.test(q))return false;
 if(guideResource(q,"shelter"))return true;
 return /\b(?:homeless(?:ness)?|unhoused|sin vivienda|vivo en (?:mi |el )?(?:carro|coche)|sleeping rough|sleeping in (?:a|my|our) (?:van|truck)|need (?:somewhere|a roof) (?:to sleep|to stay|tonight)|kicked out tonight|shelters? near me|(?:need|find|looking for) (?:an? )?(?:safe |emergency )?(?:place to (?:sleep|stay)|housing tonight|bed tonight|refuge)|emergency housing|evicted (?:today|tonight|tomorrow)|sleeping (?:outside|on the street)|no tengo (?:casa|donde dormir|dónde dormir)|albergue|(?:emergency |need (?:a )?|find (?:a )?)shelter|shelter tonight|nowhere to (?:stay|go|sleep)|(?:sleeping|living) in (?:a|my|our) (?:car|tent)|no (?:safe )?place to (?:stay|sleep)|sin hogar|sin techo|refugio|donde dormir|dónde dormir|coordinated assessment)\b/i.test(q);
}
