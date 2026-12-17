// A local prompt only. Never infer location, eligibility or a shelter opening.
export function shelterQuestion(q:string){
 return /\b(?:homeless(?:ness)?|unhoused|shelters? near me|(?:need|find|looking for) (?:an? )?(?:safe |emergency )?(?:place to (?:sleep|stay)|housing tonight|bed tonight|refuge)|emergency housing|evicted (?:today|tonight|tomorrow)|sleeping (?:outside|on the street)|no tengo (?:casa|donde dormir|dónde dormir)|albergue|(?:emergency |need (?:a )?|find (?:a )?)shelter|shelter tonight|nowhere to (?:stay|go|sleep)|(?:sleeping|living) in (?:a|my|our) (?:car|tent)|no (?:safe )?place to (?:stay|sleep)|sin hogar|sin techo|refugio|donde dormir|dónde dormir|coordinated assessment)\b/i.test(q);
}
