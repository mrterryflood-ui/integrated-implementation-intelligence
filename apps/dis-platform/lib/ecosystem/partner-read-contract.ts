import {ContractError} from './contracts';
import {asRecord,publicHttps} from './transport';

/** Validate a received projection before admitting any of it as public evidence. */
export function strictObject(value:unknown,keys:readonly string[]):Record<string,unknown>{
 const record=asRecord(value);
 if(Object.keys(record).some(key=>!keys.includes(key)))throw new ContractError('INVALID_PARTNER_RESPONSE','The partner returned fields outside its reviewed public projection.');
 return record;
}
export function sourceText(value:unknown,max:number,nullable=false):string|null{
 if(nullable&&value===null)return null;
 if(typeof value!=='string'||!value.trim()||value.length>max||/(?:Bearer\s+[A-Za-z0-9._-]{16,}|sk_(?:live|test)_|-----BEGIN[^\n]*PRIVATE KEY)/i.test(value))throw new ContractError('INVALID_PARTNER_RESPONSE','A partner evidence field is missing, oversized, or sensitive-looking.');
 return value;
}
export function sourceDate(value:unknown,now:number,nullable=false):string|null{
 if(nullable&&value===null)return null;
 const text=sourceText(value,64)!;
 if(!/^\d{4}-\d{2}-\d{2}T/.test(text)||!Number.isFinite(Date.parse(text))||Date.parse(text)>now+300000)throw new ContractError('INVALID_PARTNER_RESPONSE','The partner source timestamp is invalid or in the future.');
 return text;
}
export function evidenceUrl(value:unknown):string{
 const url=publicHttps(value);
 if(!url)throw new ContractError('INVALID_PARTNER_RESPONSE','A public HTTPS source URL is required.');
 const parsed=new URL(url);
 if(parsed.port||parsed.hostname==='localhost'||parsed.hostname.endsWith('.localhost')||/^\d+\.\d+\.\d+\.\d+$/.test(parsed.hostname)||parsed.hostname.startsWith('[')||[...parsed.searchParams.keys()].some(key=>/^(?:token|key|secret|authorization|api_key|access_token|email|tenant|subject)$/i.test(key)))throw new ContractError('INVALID_PARTNER_RESPONSE','The source URL is not suitable for a public evidence projection.');
 return url;
}
export function stablePartnerJson(value:unknown):string{
 const canonical=(item:unknown):unknown=>Array.isArray(item)?item.map(canonical):item&&typeof item==='object'?Object.fromEntries(Object.keys(item).sort().map(key=>[key,canonical((item as Record<string,unknown>)[key])])):item;
 return JSON.stringify(canonical(value));
}
