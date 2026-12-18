/** True only in this open page, after someone starts a safety plan. Never stored, sent or added to an address. */
let planning=false;
export const startSafetyPlan=()=>{planning=true;};
export const clearSafetyPlan=()=>{planning=false;};
export const safetyPlanOpen=()=>planning;
export const PRIVACY_PROMISE='We never sell your personal information. We share it with an organization only if you agree to a referral or handoff.';
