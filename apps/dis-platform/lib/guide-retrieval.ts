import languages from './guide-languages.json';
// Locally route the published guide vocabulary. No prompt or location leaves the browser.
const normalize=(s:string)=>s.normalize('NFC').toLowerCase().replace(/\s+/gu,' ').trim();
export function guideResource(text:string,topic:'fair'|'shelter'){
 const input=normalize(text);
 const row=languages.find(r=>input.includes(normalize(r[topic==='fair'?18:17])));
 if(row)return row;
 if(topic==='fair'&&/housing discrimination|discrimination in housing|discriminación de vivienda/i.test(input))return languages[input.includes('vivienda')?1:0];
}
