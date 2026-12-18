/** Detect a staff question without moving the question into a URL or external inference. */
export function coordinationQuestion(value:string){
 const q=value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 return /\b(shelters?|refugios?|albergues?)\b/.test(q)&&/\b(full|capacity|reroute|rerouting|dispatch|coordinat\w*|notify|lleno\w*|capacidad|desviar|avisar|coordinar)\b/.test(q);
}
