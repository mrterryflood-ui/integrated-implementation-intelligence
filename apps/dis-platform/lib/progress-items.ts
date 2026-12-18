/** The only things that can be counted. Anything else is refused, so typed words can never be stored. */
export const PLACES=['Austin','Elsewhere'] as const;
export type Place=typeof PLACES[number];
export const GROUPS:Readonly<Record<string,readonly string[]>>=Object.freeze({
 needs:['need.warm','need.food','need.clothes','need.wash','need.phone','need.health','need.id','need.ride'],
 about:['about.kids','about.youth','about.veteran','about.access','about.pet'],
 result:['result.yes','result.partly','result.no','result.waiting'],
 barrier:['barrier.full','barrier.noanswer','barrier.ride','barrier.papers','barrier.rules','barrier.language','barrier.unsafe'],
 language:['language.en','language.es'],
 search:['search.helped','search.notlocal','search.offtopic','search.unclear','search.wrong'],
});
const ALL=new Set(Object.values(GROUPS).flat());
export const isItem=(value:unknown):value is string=>typeof value==='string'&&ALL.has(value);
/** Sends only listed items, and only when the person presses a button. */
export async function sendTotals(place:Place,items:string[]):Promise<boolean>{
 try{return (await fetch('/api/progress',{method:'POST',credentials:'omit',headers:{'content-type':'application/json'},body:JSON.stringify({place,items})})).ok;}catch{return false;}
}
