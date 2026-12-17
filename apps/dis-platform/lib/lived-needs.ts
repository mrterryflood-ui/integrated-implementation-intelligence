// Local interpretation only. Never infer a household identity, geographic eligibility or a confirmed service.
export type NeedKind='pickup'|'food'|'ride'|'payroll'|'blocked'|'evidence';
export type Need={kind:NeedKind;es:boolean;title:string;summary:string;steps:string[];check:string;href:string;action:string;gap?:number};
const words:Record<string,number>={una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
function timing(q:string){
 if(/\b(?:correction|actually|instead|rather|sorry|i meant|quise decir|mejor dicho|correccion)\b/.test(q))return;
 const times=Array.from(q.matchAll(/\b(?:at|by|until|before|a las|para las|hasta las|ends(?: at)?|closes?(?: at)?|off(?: at)?|salgo(?: a las)?|termino(?: a las)?)\s+(\d{1,2}|[a-z]+)(?::([0-5]\d)| (y media|thirty|y cuarto|fifteen))?(?:\s*([ap])\.?m\.?)?\b/g)).flatMap(m=>{
  if(/^0?0$/.test(m[1])||/^[:.][0-9]/.test(q.slice((m.index??0)+m[0].length)))return [];
  const h=Number(m[1])||words[m[1]];
  if(!Number.isInteger(h)||!h||h>23||h>12&&m[4]||/^:\d|^\s*(?:minutes?|minutos?|mins?)\b/.test(q.slice((m.index??0)+m[0].length)))return [];
  const t=(m[4]?(h%12)+(m[4]==='p'?12:0):h)*60+(m[2]?Number(m[2]):m[3]?(/thirty|media/.test(m[3])?30:15):0);
  return [t];
 });
 const trips=Array.from(q.matchAll(/\b(\d{1,3})[ -]*(?:minutes?|mins?|minutos?)\b/g));
 if(!/\b(?:takes?|viaje|tardo|tarda|camino|recorrido|drive|commute|travel|ride|trip|away|bus|minutes to get)\b/.test(q))return;
 if(times.length!==2||trips.length!==1||/\b(?:fee|late|early|antes|tarde)\s+\d+\s*min|\d+\s*min\w*\s+(?:late|early|antes|tarde)|\b(?:hours?|horas?)\b/.test(q))return;
 const trip=Number(trips[0][1]);
 if(trip<1||trip>360||times[1]<times[0]||times[1]-times[0]>360)return;
 const first=q.search(/\b(?:pick|picked|pickup|collect|recoger\w*|recogida|closes?|guarderia)\b/);
 const end=q.search(/\b(?:off|finish|leave work|ends?|salgo|termino|shift|turno)\b/);
 if(end<0||first<end)return;
 return times[0]+trip-times[1];
}
export function livedNeed(input:string):Need|null{
 if(input.length>2400)return null;
 const q=input.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").replace(/\s+/g,' ');
 const es=/\b(?:necesito|tengo|comido|salgo|hija|hijo|guarderia|cuidado infantil|turno|recoger\w*|recogida|nomina|pagar|cita|regresar|evidencia|estudios|investigacion|dijeron|llame|comida|transporte|empleados|dinero|sueldo|ayuda|viaje)\b/.test(q);
 const l=(en:string,spanish:string)=>es?spanish:en;
 const community='/marketplace?category=community', explore=l('Explore community resources','Explorar recursos comunitarios');
 if(/\b(?:we (?:have not|haven't) eaten|skipping meals|going hungry|fridge is empty|empty fridge|no groceries|no hemos comido|mis hijos no han comido|no hay comida|i (?:have not|haven't|havent) eaten|nothing to eat|ran out of food|cannot afford food|can't afford groceries|no he comido|no nos queda comida|sin comer|no tengo para comer)\b/.test(q)&&!(/\b(?:fasting|ayuno|before surgery|por indicacion|research|study)\b/.test(q)))return {kind:'food',es,
 title:l('Food today','Comida para hoy'),summary:l('Do you need a meal now? A meal today and groceries for the week are separate needs.','¿Necesitas comer ahora? Una comida hoy y alimentos para la semana son necesidades distintas.'),
 steps:[l('What city or ZIP should we use to look for a meal today? No street address needed.','¿En qué ciudad o código postal buscas comida para hoy? No hace falta tu dirección.'),l('If pickup is a barrier, ask a local food program about delivery or a ready-to-eat meal nearby.','Si no puedes recogerla, pregunta por una entrega o comida preparada cercana.')],
 check:l('Confirm hours, cost and availability before traveling. Keep this open until you have food.','Confirma el horario, costo y disponibilidad antes de salir. Mantén el plan abierto hasta tener comida.'),href:community,action:explore};
 if(/\b(?:what evidence|which studies|studies on|systematic review|que evidencia|que estudios|revision sistematica|evidencia sobre)\b/.test(q))return {kind:'evidence',es,title:l('Review the evidence','Revisar la evidencia'),summary:l('Which population, outcome and time period matter?','¿Qué población, resultado y período te interesan?'),steps:[l('Compare studies with the same outcome and check who was left out.','Compara estudios con el mismo resultado y revisa a quiénes excluyeron.'),l('If evidence is sparse, broaden one term at a time and document the change.','Si hay poca evidencia, amplía un término a la vez y registra el cambio.')],check:l('Check dates and original sources before changing practice.','Verifica fechas y fuentes originales antes de cambiar la práctica.'),href:'/research-program',action:l('Open research tools','Abrir herramientas de investigación')};
 const pickupMention=/\b(?:pick(?:ed)?[ -]?up|pick (?:her|him|them|my (?:son|daughter|kids?)) up|collect|recog(?:er\w*|ida)|busca[rl]\w*)\b/.test(q);
 // A work shift is not evidence of childcare. Preserve explicitly non-care
 // municipal/vehicle questions and never infer a child from an excluded option.
 const nonCare=/\b(?:pickup truck|(?:trash|garbage|recycling|waste|parcel|package|order) (?:pickup|pick up|collection)|recogida (?:de basura|de residuos|de paquetes))\b/.test(q);
 const childDenied=/\b(?:not (?:a )?(?:child|school|childcare|daycare) pickup|no (?:kids|children|child)|sin hijos|no es (?:recogida de |para )?(?:un nino|una nina|la escuela))\b/.test(q);
 const pickup=pickupMention&&!nonCare&&!childDenied&&/\b(?:daughter|son|kids?|child\w*|day ?care|school|hij[oa]s?|nina|nino|escuela|guarderia|cuidado infantil)\b/.test(q);
 const pickupGap=timing(q);
 const pickupTimingContext=/\b(?:time|deadline|late|early|earlier|later|work|shift|closes?|ends?|minutes?|travel|hour|today|tomorrow|hora|horario|minutos?|turno|tarde|temprano|trabajo|salgo|viaje|hoy|manana)\b/.test(q)||/\b(?:at|by|a las|para las)\s+\d/.test(q);
 if(!pickup&&pickupMention&&!nonCare&&(pickupGap!==undefined||pickupTimingContext||/^(?:pickup|pick up|recogida|recoger)[?!. ]*$/.test(q.trim()))){
  const gap=pickupGap;
  const timingSummary=gap===undefined?'':gap>0?l('You would arrive '+gap+' minutes late if those times are on the same day. ','Llegarías '+gap+' minutos tarde si es el mismo día. '):l('The trip fits with '+(-gap)+' minutes to spare if those times are on the same day. ','Te quedan '+(-gap)+' minutos de margen si es el mismo día. ');
  return {kind:'pickup',es,gap,title:l('Check the pickup time','Revisar la hora de recogida'),
   summary:timingSummary+l('What kind of pickup is this?','¿Qué tipo de recogida es?'),
   steps:[l('Is this a person, an item or another pickup? Confirm when work ends, the travel time and the deadline. No names or addresses are needed.','¿Es una persona, un artículo u otra recogida? Confirma cuándo termina el trabajo, el tiempo de viaje y la hora límite. No hacen falta nombres ni direcciones.'),l('Check the applicable arrangements and deadline with the responsible person or service before traveling.','Consulta el acuerdo y la hora límite con la persona o el servicio responsable antes de salir.')],
   check:l('Verify the new arrangement before traveling.','Confirma el nuevo acuerdo antes de salir.'),href:community,action:explore};
 }
 if(pickup||!childDenied&&!nonCare&&/\b(?:child ?care|guarderia|day ?care|cuidado infantil)\b/.test(q)&&/\b(?:schedule|transpor\w*|turno|horario|shift|closes?)\b/.test(q)){
 const gap=timing(q);
 return {kind:'pickup',es,gap,title:l('Work and pickup','Trabajo y recogida'),
 summary:gap===undefined?l('When does work end, how long is the trip and when does pickup close?','¿A qué hora sales, cuánto dura el viaje y a qué hora cierra el centro?'):gap>0?l('You would arrive '+gap+' minutes late if those times are on the same day. Is this for today or a recurring problem?','Llegarías '+gap+' minutos tarde si es el mismo día. ¿Es solo hoy o se repite?'):l('The trip fits with '+(-gap)+' minutes to spare. What if there is a delay?','Te quedan '+(-gap)+' minutos de margen. ¿Qué pasa si hay un retraso?'),
 steps:[...(/\b(?:no (?:other |trusted |authorized )?adult|no one (?:can|else)|nobody (?:can|else)|nadie puede|no tengo a nadie)\b/.test(q)?[]:[l('Can a trusted adult you choose make pickup at no cost? Confirm permission with the program first.','¿Puede una persona de confianza recoger a tu hijo sin costo? Primero confirma la autorización con el centro.')]),l('Ask the program coordinator to help identify an approved backup before pickup. Explain any fee limit and which options already failed.','Pide a la coordinación del centro una alternativa autorizada antes de la salida. Explica tu límite de gasto y lo que ya falló.'),l('If nobody can cover pickup, keep the gap open. Ask the service lead to confirm who will call you before the next shift.','Si nadie puede recogerlo, mantén el caso abierto. Pide al responsable que confirme quién te llamará antes del próximo turno.')],
 check:l('Verify both the shift and pickup. Check whether the backup adds travel or fees.','Confirma tanto el turno como la recogida. Revisa si la alternativa implica más viajes o gastos.'),href:'/marketplace?category=childcare',action:l('Explore childcare resources','Explorar opciones de cuidado infantil')};
 }
 if(/\b(?:no way (?:back|home|to get)|no ride|need a ride|cannot get home|can't get home|ride home|return ride|stranded|no tengo (?:carro|auto|transporte|como (?:volver|regresar|llegar))|sin transporte|necesito transporte|how (?:will|can|do) i get home|no puedo volver|no puedo regresar)\b/.test(q)){
  if(!/\b(?:doctor|clinic|hospital|appointment|(?:moved|rescheduled|changed) (?:my |the )?visit|medical|cita|consulta|clinica|medico)\b/.test(q))return {kind:'ride',es,
   title:l('Plan both trips','Planifica ambos viajes'),
   summary:l('Where do you need to go and when do you need to return? A city or general area is enough.','¿Adónde necesitas ir y cuándo tienes que regresar? Basta con indicar la ciudad o zona.'),
   steps:[l('Check the outward and return schedules, fares and accessibility before you leave.','Comprueba los horarios de ida y vuelta, las tarifas y la accesibilidad antes de salir.'),l('If the route does not work, ask a local navigator about another way to reach your destination or bring the service closer.','Si la ruta no funciona, pide ayuda local para buscar otro transporte o acercar el servicio.')],
   check:l('Confirm you can get there and home within your time and cost limits.','Confirma que los dos viajes se ajustan a tu horario y presupuesto.'),href:community,action:explore};
  return {kind:'ride',es,title:l('Getting there and back','Viaje de ida y vuelta'),summary:l('Can you get to the appointment and back home?','¿Puedes llegar a la cita y volver a casa?'),
 steps:[l('Check the return trip with the scheduler before agreeing to a change. Confirm cost and accessibility.','Confirma el viaje de regreso, el costo y la accesibilidad con quien programa la cita antes de aceptar un cambio.'),l('If either ride fails, ask the team to name a callback owner before the deadline. The treating practice sets any clinical deadline.','Si falla alguno de los viajes, pide que alguien te llame antes del plazo. El equipo médico determina el plazo clínico.')],
 check:l('Keep this open until you confirm both trips and the visit.','Mantén el plan abierto hasta confirmar los dos viajes y la visita.'),href:community,action:explore};
 }
 if(/\b(?:payroll|pay (?:my |our )?(?:staff|employees|workers|team)|owe (?:my |our )?(?:employees|workers|staff)|nomina|pagar(?:les)? a (?:mis |los )?empleados)\b/.test(q)&&!/\b(?:payroll software|payroll tax|payroll job)\b/.test(q))return {kind:'payroll',es,title:l('Cash flow and payroll','Flujo de caja y nómina'),summary:l('Which comes first, payroll or cleared funds? Confirm the dates before assuming a shortfall.','¿Qué ocurre primero, el pago de nómina o la disponibilidad de los fondos? Confirma las fechas antes de asumir que falta dinero.'),
 steps:[l('Mark both dates on a cash-flow calendar. Keep balances private.','Marca ambas fechas en un calendario de flujo de caja. Mantén los saldos en privado.'),l('If payment is delayed, ask your coach to review alternatives before payroll is due.','Si se retrasa el pago, revisa alternativas con tu asesor antes del vencimiento de la nómina.')],
 check:l('Using the forecast is one outcome. Verify separately whether employees were paid.','Usar el pronóstico es un resultado. Verifica por separado si se pagó al personal.'),href:'/#compare-support',action:l('Compare staffing options','Comparar opciones de apoyo')};
 if(/\b(?:tried that|they said no|already called|ya llame|ya lo intente|me dijeron que no)\b/.test(q))return {kind:'blocked',es,title:l('Keep the need open','La necesidad sigue pendiente'),summary:l('Which option failed and what still needs to happen?','¿Qué opción falló y qué falta por resolver?'),steps:[l('Name the barrier or deadline without personal details. We can look for a different route.','Describe el obstáculo o el plazo sin datos personales para buscar otra vía.')],check:l('A refusal is not a resolution.','Una negativa no resuelve la necesidad.'),href:community,action:explore};
 return null;
}
