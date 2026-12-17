import {localOffices} from './local-offices';
import states from './pha-states.json';
export function namedOffice(q:string){
 const text=q.toLowerCase().replace(/\s+/g,' ');
 if(/\b(?:outside|not in|moved from|left|no estoy en|fuera de|moving from|between|near)\b/.test(text))return;
 const matches=localOffices.filter(o=>new RegExp('\\b'+o.city+'\\b','i').test(text));
 if(matches.length!==1)return;
 const o=matches[0];
 const state=states[o.state as keyof typeof states];
 if(new RegExp('\\b'+o.city+'(?:,? +)(?:'+state+'|'+o.state+')\\b','i').test(text))return o;
}
export function housingTopic(q:string){
 return /\b(?:housing|rental|landlord|hud|section ?8|housing voucher|homeless\w*|shelter|rent|alquiler|vivienda|arrendador|refugio|sin techo|sin hogar|apartamento|apartment)\b/i.test(q);
}
