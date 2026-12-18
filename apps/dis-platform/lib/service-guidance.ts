import {matchedTopics,topics,officeLines} from "./resource-topics";
import { safetyRoute } from "./panorama-first-contact";
import { livedNeed } from "./lived-needs";
import type { ReviewedGuidance } from "./public-grant-guidance";

/** Locally reviewed navigation only. No user text in sources, storage or network calls.
 * Multiple matches retain independent actions. A directory cannot certify delivery. */
export function serviceGuidance(input:string):{es:boolean;guidance:ReviewedGuidance}|null {
  const safety=safetyRoute(input);
  if (safety!=="routine" && safety!=="social-crisis") return null;
  const q=input.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[’‘]/g,"'").replace(/\s+/g," ").trim();
  if (!q || /\b(literature|prevalencia|literatura|research|studies|study|statistics|evidence (?:on|about|for|of)|policy analysis|literature review|systematic review|papers|prevalence|grant applications?|grant proposals?|food service licen[cs]e|grants|clinical trial|data analysis|investigacion|estudios|estadisticas|evidencia (?:sobre|de)|subvenciones|revision sistematica)\b/.test(q)) return null;
  const es=/[¿¡]/.test(q)||/\b(quitaron|rechazaron|denegaron|cancelaron|suspendieron|no se que hacer|agencia|llamada|buscando|perdi|comer|consulta|necesito|busco|quiero|puedo|tengo|ayuda|donde|como puedo|me han|negaron|rechazaron|apelacion|apelar|beneficios|cupones|vivienda|comida|guarderia|escuela|trabajo|cortaron|nadie|llame|interprete|autobus|silla de ruedas|transporte|despidieron|desalojo|factura|abogado|clinica|cita|me dijeron|discapacidad)\b/.test(q);
  const t=(en:string,sp:string)=>es?sp:en;
  const denial=/\b(denied|denial|refused|rejected|turned (?:me |us )?down|appeal\w*|were cut|was cut|cut off|ended|denegaron|expired|closed for|perdi|terminaron|se acabo|cut my .{1,24} off|terminated|stopped|lost (?:my )?(?:coverage|benefits|medicaid)|suspended|cancel+ed|reduced|negaron|negad[oa]s?|rechazaron|cortaron|suspendieron|quitaron|cancelaron|apela\w*)\b/.test(q);
  const conflict=/\b(conflicting|contradictory|different (?:answers|advice|information|things|instructions)|opposite answers|disagree|contradictorias?|respuestas (?:distintas|diferentes)|cosas distintas)\b/.test(q);
  const stalled=/\b(?:won't answer (?:my |our )?calls|hasn't called back|has not called back|haven't called back|no responde a mis llamadas)\b/.test(q)||/\b(?:office|bank|social worker|clinic|provider|case ?worker|agency|program|oficina|clinica|agencia) (?:is not responding|does not respond|isn't responding|doesn't respond|won't respond|unresponsive|is unresponsive|no responde)\b/.test(q)||/\b((?:no one|nobody|never|no) (?:has )?(?:called|calls|answered|responded|replied|response|reply|answer|callback|call back|got back|heard back|followed up)|haven't heard|didn't call back|referral (?:failed|went nowhere|fell through|didn't work)|sent me (?:back|in circles)|keep (?:calling|transferring)|number (?:was |is )?disconnected|nunca (?:me )?(?:devolvi\w*|llam\w*|contest\w*)|wrong number|already (?:called|tried)|they said no|turned me away|waitlist\w*|waiting list|nadie (?:me )?(?:llam\w*|respond\w*|contest\w*)|ya llame|sin respuesta|no me llamaron|lista de espera|me dijeron que no)\b/.test(q);
  const access=/\b(wheelchair|inaccessible|not accessible|accommodation\w*|interpreter|sign language|screen reader|accessible format|silla de ruedas|inaccesible|no es accesible|interprete|lengua de senas|lector de pantalla|adaptacion)\b/.test(q);
  const jobBias=/\b(fired|hire me|laid off|employer|workplace|at work|despidieron|empleador|en el trabajo)\b/.test(q)&&/\b(because|discrimin\w*|pregnan\w*|retaliat\w*|disability|embarazada|por mi|represalias)\b/.test(q);
  const request=/\b(need|needs|i have no|looking for|seeking|shutting off|turning off|shut (?:my |our )?\w+ off|buscando|donde (?:puedo|hay|consigo|encontrar)|nada para comer|help (?:me|with|paying)|find me|how (?:do|can) (?:i|we)|where (?:do|can) (?:i|we) (?:get|apply|go)|i (?:can't|cant|cannot)|can't afford|cannot afford|i lost|behind on|struggling|laid off|shut ?off|disconnected|eviction|evicted|hungry|no food|no tengo|necesito|busco|ayuda|quiero|sin dinero|no puedo|desalojo|tengo hambre|como puedo)\b/.test(q);
  const navigation=/^(?:311|211|3-1-1|2-1-1)[?!.]*$/.test(q)||/\b((?:call |dial |contact |llamar al )(?:311|3-1-1|211|2-1-1)|who (?:can|do|should) (?:i|we) (?:call|contact|talk to)|which (?:city )?office|where (?:can|do) i turn|a quien (?:llamo|puedo llamar)|que oficina|servicios municipales|city services|need (?:some )?help|help me find help|necesito ayuda)\b/.test(q);
  if (!(navigation||request||denial||conflict||stalled||access||jobBias)) return null;
  const local=livedNeed(input);
  if((local?.kind==="evidence"&&!denial)||local?.kind==="payroll")return null;
  // Avoid interpreting ordinary inquiries about tools or transport policy as an access incident.
  if(!request&&!denial&&!stalled&&!conflict&&!jobBias&&access&&!/\b(can't|cannot|won't|will not|did not|would not|could not|does not|wouldn't|couldn't|unable|no ofrece|no proporciona|no acepta|refus\w*|me|my|no puedo|no me|mi|no hay|inaccessible|inaccesible)\b/.test(q))return null;
  const steps:ReviewedGuidance["steps"][number][]=[];
  const sources:ReviewedGuidance["sources"][number][]=[];
  const add=(title:string,description:string,measure:string,sourceName:string,url:string)=>{
    let source=sources.findIndex(s=>s.url===url);
    if(source<0) source=sources.push({title:sourceName+" • "+title,url,checkedOn:"2026-12-17"})-1;
    steps.push({title,description,measure,source});
  };
  const receipt=t("Keep a dated copy and ask for a receipt.","Guarda una copia con fecha y pide un comprobante.");
  const confirm=t("Confirm availability, cost and timing directly.","Confirma disponibilidad, costo y horario directamente.");
  const usa="https://www.usa.gov/";
  const snap=/\b(snap|food stamps?|cupones de (?:comida|alimentos))\b/.test(q);
  const medicaid=/\bmedicaid\b/.test(q);
  const benefits=/\b(benefits?|public assistance|social services|beneficios|ayuda publica|servicios sociales)\b/.test(q);
  const transit=/\b(bus|train|transit|transportation|ride|paratransit|autobus|tren|transporte)\b/.test(q);
  const language=/\b(interpreter|interprete|language access|traduccion)\b/.test(q);
  const medical=/\b(health cent(?:er|re)|consulta|clinic|doctor|appointment|hospital|health ?care|medical care|uninsured|clinica|medico|cita|atencion medica)\b/.test(q);
  const urgentFood=local?.kind==="food"||/\b(hungry|no food(?! stamps)|tengo hambre|nada para comer|no tenemos comida|no tengo comida)\b/.test(q);
  if(urgentFood || (!snap && /\b(food|groceries|meal|comida|alimentos)\b/.test(q)))
    add(t("Food assistance","Ayuda alimentaria"),t("For a meal today, call 211 and ask about food nearby, delivery or pickup. Ask separately about ongoing groceries.","Para comer hoy, llama al 211 y pregunta por comida cercana, entrega o recogida. Pregunta también por alimentos a largo plazo."),confirm,"USA.gov",usa+"food-help");
  if(snap) add("SNAP",denial?t("Contact your state SNAP office today. Ask for the written reason, how to request a fair hearing and the deadline on your notice.","Comunícate hoy con la oficina estatal de SNAP. Pide el motivo por escrito, cómo solicitar una audiencia imparcial y el plazo que indica el aviso."):t("Find your state SNAP office to ask about applying and the documents needed.","Busca la oficina estatal de SNAP para preguntar cómo solicitar ayuda y qué documentos presentar."),receipt,"USA.gov",usa+"food-stamps");
  if(medicaid && denial) add(t("Medicaid review","Revisión de Medicaid"),t("Check the notice today for the appeal or fair hearing office and deadline. Ask whether coverage can continue during review and what you must do now.","Revisa hoy el aviso para identificar la oficina de apelaciones o audiencias y el plazo. Pregunta si la cobertura puede continuar durante la revisión y qué debes hacer ahora."),receipt,"Medicaid.gov • PDF","https://www.medicaid.gov/resources-for-states/downloads/mdcid-fair-hrings-prtnr-rsurce.pdf");
  if(medicaid) add("Medicaid",t("Find your state Medicaid agency and ask who handles your case.","Busca la agencia estatal de Medicaid y pregunta quién se encarga de tu caso."),confirm,"USA.gov",usa+"medicaid-chip-insurance");
  if(benefits&&!snap&&!medicaid) add(t("Benefits office","Oficina de beneficios"),t("Contact the office on your notice. Ask for the written decision, any review procedure and its deadline today. For state programs, use the state directory.","Contacta a la oficina del aviso. Pide hoy la decisión escrita, el proceso de revisión y el plazo. Para programas estatales, usa el directorio estatal."),receipt,"USA.gov",usa+"state-social-services");
  if(jobBias) add(t("Potential workplace discrimination","Posible discriminación laboral"),t("Save messages and dates. Contact the EEOC promptly about filing options and time limits. Mention if you work for a federal agency.","Guarda mensajes y fechas. Consulta pronto a la EEOC sobre denuncias y plazos. Indica si trabajas para una agencia federal."),receipt,"EEOC","https://www.eeoc.gov/filing-charge-discrimination");
  if(access&&transit) add(t("Transit access","Acceso al transporte"),t("Record the route, time and stop. Ask the transit agency for an accessible alternative now, and check the Federal Transit Administration complaint process.","Anota ruta, hora y parada. Pide ahora una alternativa accesible a la agencia de transporte y consulta el proceso de quejas de la Administración Federal de Transporte."),receipt,"FTA","https://www.transit.dot.gov/regulations-and-guidance/civil-rights-ada/fta-civil-rights-complaint-form");
  if(language&&medical) add(t("Interpreter for care","Intérprete para la consulta"),t("Ask the appointment office for a qualified interpreter in your language. If unavailable, ask for patient relations and review the HHS language access options.","Pide a la oficina de citas un intérprete calificado en tu idioma. Si no está disponible, pide atención al paciente y consulta las opciones de acceso lingüístico del HHS."),t("Confirm arrangements before the visit.","Confirma el servicio antes de la cita."),"HHS","https://www.hhs.gov/LanguageAccess");
  if(access&&!transit&&!(language&&medical)) add(t("Accessible service","Servicio accesible"),t("Ask for the format or support you need and a way to complete the task without the barrier. For disability access questions, contact the ADA Information Line.","Pide el formato o apoyo que necesitas y otra forma de completar el trámite. Para consultas sobre discapacidad, contacta a la línea de información de la ADA."),receipt,"ADA.gov","https://www.ada.gov/infoline/");
  if(/\b(housing|hud|section ?8|rent|rental assistance|apartment|evict\w*|vivienda|alquiler|renta|desalojo)\b/.test(q))
    add(t("Rental help","Ayuda con el alquiler"),t("Ask your local housing office about rent support, applications and waiting lists. Mention any notice date first.","Consulta a la oficina local de vivienda sobre alquiler, solicitudes y listas de espera. Indica primero la fecha de cualquier aviso."),confirm,"USA.gov",usa+"rental-housing-programs");
  if(/\b(legal aid|legal help|lawyer|attorney|eviction|abogado|ayuda legal|desalojo)\b/.test(q))
    add(t("Civil legal help","Ayuda legal civil"),t("Find a local legal aid office. Ask about intake and flag any court dates or deadlines immediately.","Busca una oficina local de ayuda legal. Pregunta por la admisión e indica de inmediato cualquier fecha judicial o plazo."),confirm,"Legal Services Corporation","https://www.lsc.gov/about-lsc/what-legal-aid/i-need-legal-help");
  if(/\b(job|work search|employment|jobs|laid off|empleo|trabajo)\b/.test(q)&&!jobBias)
    add(t("Find work","Buscar empleo"),t("Ask a job center about openings and training that fit your hours and travel limits.","Pregunta en un centro de empleo por vacantes y capacitación compatibles con tu horario y transporte."),confirm,"USA.gov",usa+"find-a-job");
  if(/\b(unemployment|desempleo|laid off|lost my job|perdi mi trabajo)\b/.test(q)) add(t("Unemployment","Desempleo"),t("Find the state office and ask how to apply or challenge a decision before the notice deadline.","Busca la oficina estatal y pregunta cómo solicitar ayuda o impugnar la decisión antes del plazo indicado."),receipt,"USA.gov",usa+"unemployment-benefits");
  if(/\b(child ?care|day ?care|guarderia|cuidado infantil)\b/.test(q)) add(t("Child care","Cuidado infantil"),t("Ask about child care assistance, openings and pickup times before changing shifts.","Pregunta por asistencia, cupos y horas de recogida antes de cambiar turnos."),confirm,"USA.gov",usa+"child-care-head-start");
  if(/\b(iep|special education|school enrollment|enroll .{0,25}school|education|educacion|escuela|inscripcion escolar)\b/.test(q)){
    const special=/\b(iep|special education|educacion especial|disability|discapacidad)\b/.test(q);
    add(t("School support","Apoyo escolar"),t("Ask the school for the person responsible for enrollment or student support and the next meeting date. Request written instructions.","Pide a la escuela el contacto de inscripción o apoyo estudiantil y la fecha de la próxima reunión. Solicita instrucciones escritas."),receipt,"USA.gov",usa+(special?"special-education":"education"));
  }
  if(/\b(utility|utilities|electric\w*|gas bill|heating bill|power bill|power shutoff|shutting off (?:my |our )?power|power (?:is |was )?(?:cut|disconnected|turned off)|luz|electricidad|servicios publicos|calefaccion)\b/.test(q))
    add(t("Utility bills","Servicios públicos"),t("Call your provider about any shutoff date and payment arrangements. Check energy assistance separately.","Llama a la compañía sobre la fecha de corte y planes de pago. Consulta también la ayuda energética."),confirm,"USA.gov",usa+"help-with-utility-bills");
  if(medical&&!language&&!transit&&(!access||/\b(need (?:a )?(?:doctor|clinic|health care)|uninsured|sin seguro)\b/.test(q))) add(t("Health center","Centro de salud"),t("Search HRSA’s health centers. Ask about appointments, fees and insurance before traveling.","Busca centros de salud de HRSA. Pregunta por citas, tarifas y seguros antes de ir."),confirm,"HRSA","https://findahealthcenter.hrsa.gov/");
  if(transit&&!access) add(t("Transportation","Transporte"),t("Ask 211 for local ride options. Check both trips, pickup times and accessibility.","Pregunta al 211 por transporte local. Verifica la ida y vuelta, horarios y accesibilidad."),confirm,"211","https://www.211.org/");
  if(conflict||stalled||(!steps.length&&/\b(referrals?|agency|services?|help finding help|servicios|agencia|derivacion|application|solicitud)\b/.test(q))){
    add(t("Another way to get help","Otra forma de obtener ayuda"),conflict?t("Ask the responsible office for the current written rule, a supervisor and the applicable deadline. Keep both messages.","Pide a la oficina responsable la regla vigente por escrito, un supervisor y el plazo aplicable. Guarda ambos mensajes."):t("Ask the referring office to confirm receipt with the provider, name a follow-up contact and offer an alternative. Ask 211 for a different provider if needed.","Pide a la oficina que confirme la recepción con el proveedor, identifique a un responsable y ofrezca otra opción. Si hace falta, pide otro proveedor al 211."),t("Agree on a callback date. Check whether the service actually happened.","Acuerda una fecha de llamada. Comprueba si recibiste el servicio."),"211","https://www.211.org/");
  }
  if(request||navigation||denial){
    for(const k of matchedTopics(q)){
      if(!["veterans","aging","immigration","disaster","behavioral"].includes(k))continue;
      const match=topics[k],line=officeLines[k];
      add(es?match.es:match.en,(line?line[0]+" · "+line[1]+". ":"")+t("Use the national directory to find the office for your area. Ask about intake and what to bring.","Busca la oficina de tu zona en el directorio nacional. Pregunta cómo solicitar ayuda y qué llevar."),confirm,new URL(match.url).hostname,match.url);
    }
  }
  if(!steps.length&&navigation)
    add(t("Local assistance","Asistencia local"),t("For social services, ask 211 for the office that handles your need. For city services, check the municipality below.","Para servicios sociales, pide al 211 la oficina que corresponde. Para servicios municipales, consulta la ciudad abajo."),confirm,"211","https://www.211.org/");
  if(!steps.length || (steps.length===1&&local&&["pickup","ride","food"].includes(local.kind)&&!access&&!denial&&!stalled&&!conflict))return null;
  return {es,guidance:{
    kind:"REVIEWED_GENERAL_GUIDANCE",sources,steps,
    scope:t("U.S. guidance. No one has been contacted. Eligibility and openings are unverified.","Orientación para EE. UU. No se ha contactado a nadie. No se han verificado requisitos ni cupos."),
    answer:denial?t("Check any written notice today. Ask about deadlines even if you are still waiting for a callback.","Revisa hoy cualquier aviso escrito. Pregunta por los plazos aunque estés esperando una llamada."):stalled||conflict?t("This still needs follow-up. You can ask for a different route.","Esto sigue pendiente. Puedes pedir otra vía de ayuda."):t("Here are places to start. Choose what needs attention first.","Estas son opciones para empezar. Elige qué atender primero."),
    limits:t("What still needs to happen, and by when? Keep names, case numbers and addresses private.","¿Qué queda por resolver y para cuándo? No compartas nombres, números de caso ni direcciones.")
  }};
}
