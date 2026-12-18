import {urgentHelp} from './resident-safety';
import {publicInquiryIntent} from './public-inquiry';
import {routeFirstContact} from './panorama-first-contact';
import {coordinationQuestion} from './coordination-question';
import {panoramaAccessHelp} from './panorama-access-help';
const personal=/\b(?:i|i'm|i've|im|me|my|mine|we|we're|our|us|someone|somebody|you|your|he|she|his|her|him|yo|mi|mis|me|nos|nuestr[oa]s?|tengo|necesito|necesitamos|estoy|estamos|hij[oa]s?)\b/i;
const general=/^\s*(?:how|what|which|why|does|do|did|is|are|can|compare|summari[sz]e|review)\b[\s\S]*\b(?:reduc\w*|improv\w*|increas\w*|prevent\w*|lower\w*|affect\w*|effect\w*|compar\w*|evidence|research|studies|study|trend\w*|rates?|works? (?:to|for|best))\b/i;
/** True when a question is about the world rather than the person asking. Anything urgent, unsafe or personal
 * still opens local help first. "Uncertain" covers words such as blood pressure, common in research questions. */
export function researchFirst(question:string,deep=false):boolean{
 if(urgentHelp(question)||!['routine','uncertain'].includes(routeFirstContact(question).safety))return false;
 if(personal.test(question)||coordinationQuestion(question)||panoramaAccessHelp(question))return false;
 return deep||general.test(question)||publicInquiryIntent(question)==='SCIENTIFIC_RESEARCH';
}
