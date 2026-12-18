import {gunzipSync} from 'node:zlib';
import p0 from './tract-data/part-0.json';
import p1 from './tract-data/part-1.json';
import p2 from './tract-data/part-2.json';
import p3 from './tract-data/part-3.json';
import p4 from './tract-data/part-4.json';
import p5 from './tract-data/part-5.json';
import p6 from './tract-data/part-6.json';
import p7 from './tract-data/part-7.json';
import p8 from './tract-data/part-8.json';
import p9 from './tract-data/part-9.json';
import p10 from './tract-data/part-10.json';
import p11 from './tract-data/part-11.json';
import p12 from './tract-data/part-12.json';
import p13 from './tract-data/part-13.json';
import p14 from './tract-data/part-14.json';
import p15 from './tract-data/part-15.json';
import p16 from './tract-data/part-16.json';
import p17 from './tract-data/part-17.json';
import p18 from './tract-data/part-18.json';
const groups:Record<string,string>[]=[p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10,p11,p12,p13,p14,p15,p16,p17,p18];
// Aggregate data only. Connecticut's 2022 planning regions have different codes
// from its 2020 counties. Do not invent a crosswalk from tract suffixes.
export function estimates(id:string):Record<string,(number|null)[]>{
 if(!/^\d{5}$/.test(id))return {};
 const value=groups[Number(id)%groups.length][id];
 return value?JSON.parse(gunzipSync(Buffer.from(value,'base64'),{maxOutputLength:1000000}).toString('utf8')):{};
}
