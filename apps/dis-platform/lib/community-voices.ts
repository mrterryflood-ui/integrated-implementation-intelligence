/** Community Voices service. Lived experience only — never presented as
 * evidence. Posts wait for the owner or an approved moderator. Row-level
 * security in db/011 enforces every rule below; these checks give clear errors. */
import type {Queryable} from './organizations/database';

export const OWNER_SUBJECT='dis:community:owner';
export const PUBLIC_SUBJECT='dis:public:voices';
export const TOPICS=['Getting help','Health care','Family & caregiving','Work & money','Housing','Veterans','Community','Other'] as const;
export type Voice={id:string,display_name:string|null,place:string|null,topic:string,body:string,status:string,created_at:string,reviewed_at:string|null};

export class VoiceInputError extends Error{constructor(message:string){super(message);this.name='VoiceInputError';}}
const clean=(v:unknown,max:number)=>typeof v==='string'?v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'').trim().slice(0,max):'';

/** Owner = a verified email listed in DIS_COMMUNITY_OWNER_EMAILS. */
export function isOwnerEmail(verifiedEmails:string[],env:Record<string,string|undefined>=process.env){
 const owners=(env.DIS_COMMUNITY_OWNER_EMAILS||'').split(',').map(e=>e.trim().toLowerCase()).filter(Boolean);
 return owners.length>0&&verifiedEmails.some(e=>owners.includes(e.toLowerCase()));
}

export function parseSubmission(input:unknown){
 const o=(input&&typeof input==='object'?input:{}) as Record<string,unknown>;
 const body=clean(o.body,1500),topic=clean(o.topic,60),display=clean(o.displayName,60),place=clean(o.place,80);
 if(body.length<20)throw new VoiceInputError('Please share at least 20 characters.');
 if(!(TOPICS as readonly string[]).includes(topic))throw new VoiceInputError('Choose a topic.');
 if(/\b\d{3}[-.\s]?\d{2}[-.\s]?\d{4}\b/.test(body))throw new VoiceInputError('Please remove anything that looks like an ID number.');
 return{body,topic,displayName:display||null,place:place||null};
}

export async function listApproved(db:Queryable,limit=24):Promise<Voice[]>{
 return (await db.query("SELECT id,display_name,place,topic,body,status,created_at,reviewed_at FROM dis_community_voices WHERE status='APPROVED' ORDER BY reviewed_at DESC NULLS LAST,created_at DESC LIMIT $1",[Math.min(Math.max(limit,1),50)])).rows;
}
export async function submit(db:Queryable,author:string,input:unknown){
 const v=parseSubmission(input);
 const row=(await db.query('INSERT INTO dis_community_voices(author_subject,display_name,place,topic,body) VALUES($1,$2,$3,$4,$5) RETURNING id,status,created_at',[author,v.displayName,v.place,v.topic,v.body])).rows[0];
 return row;
}
export async function reviewQueue(db:Queryable):Promise<Voice[]>{
 return (await db.query("SELECT id,display_name,place,topic,body,status,created_at,reviewed_at FROM dis_community_voices WHERE status='PENDING' ORDER BY created_at ASC LIMIT 100")).rows;
}
export async function isReviewer(db:Queryable,subject:string){
 if(subject===OWNER_SUBJECT)return true;
 return (await db.query('SELECT 1 FROM dis_community_moderators WHERE subject_id=$1',[subject])).rows.length===1;
}
export async function decide(db:Queryable,reviewer:string,id:unknown,decision:unknown){
 if(typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id))throw new VoiceInputError('Unknown post.');
 if(decision!=='APPROVED'&&decision!=='REJECTED')throw new VoiceInputError('Choose approve or reject.');
 const r=await db.query("UPDATE dis_community_voices SET status=$2,reviewed_by=$3,reviewed_at=now() WHERE id=$1 AND status='PENDING' RETURNING id,status",[id,decision,reviewer]);
 if(r.rows.length!==1)throw new VoiceInputError('That post was already reviewed or is not visible to you.');
 return r.rows[0];
}
export async function listModerators(db:Queryable){return (await db.query('SELECT subject_id,display_name,added_at FROM dis_community_moderators ORDER BY added_at')).rows;}
export async function addModerator(db:Queryable,subject:unknown,name:unknown){
 const s=clean(subject,200),n=clean(name,80);
 if(!/^user_[A-Za-z0-9]{10,60}$/.test(s))throw new VoiceInputError('Enter the moderator’s DIS user ID (starts with user_).');
 if(!n)throw new VoiceInputError('Enter the moderator’s name.');
 await db.query('INSERT INTO dis_community_moderators(subject_id,display_name) VALUES($1,$2) ON CONFLICT(subject_id) DO NOTHING',[s,n]);
}
export async function removeModerator(db:Queryable,subject:unknown){await db.query('DELETE FROM dis_community_moderators WHERE subject_id=$1',[clean(subject,200)]);}
