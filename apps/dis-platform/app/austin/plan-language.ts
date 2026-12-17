import type {AustinPriority} from '../../lib/austin-resource-pathways';
import type {AustinCheck} from '../../lib/austin-plan-handoff';

const needs:Record<AustinPriority,string>={
 'Housing stability':'Vivienda estable','Childcare and education':'Cuidado infantil y educación',
 'Health and accessibility':'Salud y accesibilidad','Income and employment':'Ingresos y empleo',
 Transportation:'Transporte','Financial security':'Seguridad económica','Community belonging':'Apoyo comunitario'
};
export const nextStep:Record<AustinPriority,string>={
 'Housing stability':'¿Necesitas refugio esta noche? Llama al 211 y confirma el ingreso antes de viajar. Pregunta por la evaluación o la prevención de desalojos.',
 'Childcare and education':'Confirma la edad, el horario, el lugar, el costo, las vacantes y la lista de espera.',
 'Health and accessibility':'Confirma los requisitos, la disponibilidad de citas, la accesibilidad y la cobertura.',
 'Income and employment':'Pregunta por las fechas de capacitación, los requisitos, el sueldo, el cuidado infantil y el transporte.',
 Transportation:'Confirma el origen, el destino, el horario, la accesibilidad y el viaje de regreso.',
 'Financial security':'Confirma si hay fondos y qué requisitos y documentos debe presentar tu hogar.',
 'Community belonging':'Pregunta qué apoyo hay en tu comunidad y con quién puedes dar seguimiento.'
};
const terms:Record<string,string>={
 ...needs,Today:'Hoy','This week':'Esta semana',Later:'Más adelante',Unsure:'No lo sé',
 Cost:'Costo',Timing:'Horario','Getting there':'Cómo llegar','Access or language':'Accesibilidad o idioma',
 'No reply yet':'Aún no hay respuesta','Something else or unsure':'Otra dificultad o no lo sé',
 'Nothing else right now':'Nada más por ahora',
 'Exploring options':'Estoy explorando opciones','Plan to contact a source':'Planeo contactar a un servicio',
 'Waiting for a response':'Espero una respuesta','Encountered a barrier':'Encontré una dificultad',
 'Self-reported addressed':'Informé que se atendió mi necesidad',
 'Emergency shelter and housing help':'Refugio de emergencia y vivienda','City shelter intake':'Ingreso a refugios de la Ciudad','ECHO Coordinated Assessment':'Evaluación coordinada de ECHO',
 'Austin Housing eviction prevention':'Prevención de desalojos de Austin Housing',
 'Displacement Prevention Navigators':'Orientación para prevenir el desplazamiento',
 'Workforce Solutions child care assistance':'Ayuda de Workforce Solutions para el cuidado infantil',
 'Panorama childcare marketplace':'Opciones de cuidado infantil de Panorama',
 'Austin Neighborhood Centers':'Centros vecinales de Austin','HRSA health center finder':'Buscador de centros de salud de HRSA',
 'Panorama coverage':'Cobertura en Panorama','Workforce Solutions job seekers':'Búsqueda de empleo en Workforce Solutions',
 'Austin renter resources':'Recursos de Austin para inquilinos','USA.gov benefits finder':'Buscador de beneficios de USA.gov',
 'Austin Equity and Inclusion resources':'Equidad e inclusión en Austin',
 'Find your state and local government':'Encuentra tu gobierno estatal y local',
 'Find nearby services through 211':'Busca servicios cercanos con el 211',
 'Official local offices, programs and contact information':'Oficinas, programas y datos de contacto oficiales',
 'Local resource navigation; confirm provider eligibility and availability':'Orientación local. Confirma los requisitos y la disponibilidad con el proveedor.'
};
export function spanish(text:string){return Object.hasOwn(terms,text)?terms[text]:text;}
export function checkSummary(c:AustinCheck){
 return 'Consulta al preparar el plan · '+spanish(c.timing)+' · '+spanish(c.barrier)+(c.hasNextStep?' · Tengo un próximo paso':'');
}
