import type {ReviewedGuidance} from './public-grant-guidance';

// No identity lookup and no changes. Only product questions with explicit context.
export function panoramaAccessHelp(q:string):ReviewedGuidance|null {
 const s=q.trim().toLowerCase();
 if(!/\b(panorama|workspace)\b/.test(s)&&!(/\bstakeholders?\b/.test(s)&&/\bpermissions?\b/.test(s)))return null;
 if(!/\b(permissions?|roles?|membership|join|access|admin|administrator|invite|selected|revok\w*|approv\w*)\b/.test(s))return null;
 if(/\b(stud(y|ies)|research|evidence|legal|eligibility|laws?|benefits|medical|housing|funding|shelter|emergency|safety)\b/.test(s))return null;
 return {kind:'REVIEWED_GENERAL_GUIDANCE',scope:'Panorama workspace guidance. No account or record was inspected.',
 answer:'Choosing a perspective does not grant access. The organization confirms duties. The resident chooses what to share.',
 steps:[
 {title:'Choose a starting point',description:'Select a role for public guidance. For team work, sign in, choose Join an existing workspace and enter the organization identifier and your reason.',measure:'A request is pending until admitted.',source:0},
 {title:'Verify authority',description:'In Governance & access an administrator checks identity and duties against a trusted roster, callback or delegation. Viewers read shared work, contributors submit and facilitators reconcile. Administrators can revoke ordinary membership.',measure:'Decision authority requires separate delegation.',source:1},
 {title:'Protect each handoff',description:'The resident chooses an enabled navigator organization and authorizes each provider for a specific need. Only eligible staff within scope can act. Sharing lasts 30 days unless withdrawn earlier. Safety sharing and measurement require separate consent.',measure:'Confirm service with the resident before counting success.',source:2}
 ],limits:'This explanation sends no invitation, grants no permission and confirms no local partnership.',
 sources:[['Team planning','/planning'],['Page and access guide','/guide#access-guide'],['Help and consent','/get-help']].map(([title,path])=>({title,url:'https://www.dynamicintel.io'+path,checkedOn:'2026-12-17'}))};
}
