import {createHash} from 'node:crypto';

/** Owner-approved paid models for consented public questions that already have retrieved sources.
 * Figures are USD per million tokens and are ceilings, a little above the listed price so a US regional
 * endpoint or prompt-cache write still fits. OpenRouter refuses the request if it would cost more. */
export type PriceCeiling={prompt:number;completion:number};
export const PAID_PUBLIC_ROUTES:Readonly<Record<string,PriceCeiling>>=Object.freeze({
 'openai/gpt-6-luna':{prompt:0.15,completion:0.75},
 'google/gemini-3.1-flash-lite':{prompt:0.32,completion:1.9},
 'google/gemini-3.8-flash':{prompt:0.95,completion:4.75},
});
/** One shared daily total in the existing ledger, held as millionths of a dollar. Caller keys are
 * secret-keyed digests, so no visitor can produce this fixed one. */
export const PAID_SPEND_BUCKET='caller:'+createHash('sha256').update('dis:public:paid-spend:v1').digest('hex');
/** Default $2 a day, approved by the owner on December 18, 2026. Zero turns paid models off. An invalid value does too. */
export function paidDailyMicroUsd(env:Record<string,string|undefined>=process.env):number{
 const raw=env.DIS_PUBLIC_PAID_DAILY_USD;
 if(raw===undefined)return 2_000_000;
 return /^\d{1,2}(\.\d{1,2})?$/.test(raw)&&Number(raw)<=25?Math.round(Number(raw)*1e6):0;
}
/** Text cannot hold more tokens than bytes, so this is an upper bound, not an estimate. */
export function worstCaseMicroUsd(price:PriceCeiling,inputBytes:number,maxTokens:number):number{
 return Math.ceil((inputBytes+2000)*price.prompt+maxTokens*price.completion);
}
export function withinCeiling(pricing:any,price:PriceCeiling):boolean{
 const perMillion=(value:unknown)=>typeof value==='string'&&/^\d+(?:\.\d+)?(?:e-?\d+)?$/i.test(value)||typeof value==='number'?Number(value)*1e6:NaN;
 const prompt=perMillion(pricing?.prompt),completion=perMillion(pricing?.completion);
 const fixed=pricing?.request===undefined?0:perMillion(pricing.request);
 return prompt>0&&prompt<=price.prompt&&completion>0&&completion<=price.completion&&fixed===0;
}
