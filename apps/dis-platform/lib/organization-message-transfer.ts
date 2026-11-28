/**
 * Organization messages are limited to 8,000 characters by the existing
 * database schema. Never silently shorten a scientific or stakeholder draft.
 *
 * This is an explicit user-preview boundary, not a source summarizer.
 */
export const ORGANIZATION_MESSAGE_MAX_CHARS=8000 as const;
export type DraftTransferResult=
 |{ok:true;body:string;length:number}
 |{ok:false;length:number;limit:number;message:string};

export function prepareOrganizationMessageDraft(draft:string):DraftTransferResult {
 const length=draft.length;
 if(!draft.trim())return{ok:false,length,limit:ORGANIZATION_MESSAGE_MAX_CHARS,
  message:"There is no current draft to insert."};
 if(length>ORGANIZATION_MESSAGE_MAX_CHARS)return{ok:false,length,limit:ORGANIZATION_MESSAGE_MAX_CHARS,
  message:`The complete draft is ${length.toLocaleString("en-US")} characters; the organization message limit is ${ORGANIZATION_MESSAGE_MAX_CHARS.toLocaleString("en-US")}. Nothing was inserted or shortened. Export the full draft, then explicitly review and shorten a copy before posting, or retain it in the research workspace.`};
 return{ok:true,body:draft,length};
}
