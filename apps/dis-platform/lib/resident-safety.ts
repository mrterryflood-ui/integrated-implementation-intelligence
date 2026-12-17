import {routeFirstContact} from './panorama-first-contact';

// Do not dispatch a recognized urgent or safeguarding request to external research.
export function urgentHelp(question:string){
 const route=routeFirstContact(question);
 return ['potential-emergency','safeguarding','urgent-maternal','time-sensitive-health'].includes(route.safety)?route:null;
}
