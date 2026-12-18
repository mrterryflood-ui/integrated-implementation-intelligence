import {gunzipSync} from 'node:zlib';
import g0 from './peer-data/group-0.json';
import g1 from './peer-data/group-1.json';
import g2 from './peer-data/group-2.json';
import g3 from './peer-data/group-3.json';
import g4 from './peer-data/group-4.json';
import g5 from './peer-data/group-5.json';
import g6 from './peer-data/group-6.json';
import g7 from './peer-data/group-7.json';
import g8 from './peer-data/group-8.json';
import g9 from './peer-data/group-9.json';
import g10 from './peer-data/group-10.json';
import g11 from './peer-data/group-11.json';
import g12 from './peer-data/group-12.json';
import g13 from './peer-data/group-13.json';
import g14 from './peer-data/group-14.json';
import g15 from './peer-data/group-15.json';
import g16 from './peer-data/group-16.json';
export type Place=[string,string,string,number,number,...([number,number,number]|null)[]];
const groups=[g0,g1,g2,g3,g4,g5,g6,g7,g8,g9,g10,g11,g12,g13,g14,g15,g16];
let all:Place[]|undefined;
function places():Place[]{
 return all??=groups.flatMap(group=>JSON.parse(gunzipSync(Buffer.from(group[0],'base64'),{maxOutputLength:1500000}).toString('utf8')) as Place[]);
}
export function peers(id:string,incorporated=true){
 const origin=places().find(p=>p[0]===id);
 if(!origin)return null;
 const score=(p:Place)=>Math.abs(p[3]-origin[3]);
 const options=places().filter(p=>p!==origin&&(!incorporated||p[4])&&score(p)<=origin[3]*.25);
 options.sort((a,b)=>score(a)-score(b)||a[0].localeCompare(b[0]));
 return {origin,options:options.slice(0,15)};
}
export function directory(){
 return places().map(([id,state,name,pop,inc])=>[id,state,name,pop,inc]);
}
