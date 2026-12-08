import {createHash,createPrivateKey,sign} from 'node:crypto';

/** Read-only, organization-bound intake. No Drive permission/list/write API is used.
 * Official contracts: developers.google.com/identity/protocols/oauth2/service-account
 * and developers.google.com/workspace/drive/api/guides/manage-downloads .
 */
export const DRIVE_VARIABLES = ['DIS_GOOGLE_DRIVE_ORGANIZATION_ID','DIS_GOOGLE_DRIVE_FOLDER_ID','DIS_GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL','DIS_GOOGLE_DRIVE_PRIVATE_KEY'] as const;
export const DRIVE_MAX_BYTES=262144;
export const DRIVE_BINARY_MAX_BYTES=20*1024*1024;
const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.readonly';
const fileIdPattern=/^[a-zA-Z0-9_-]{10,200}$/;
type Environment=Record<string,string|undefined>;
export class DriveIntakeError extends Error {
 constructor(public code:'NOT_CONFIGURED'|'WRONG_ORGANIZATION'|'INVALID_LINK'|'ACCESS_DENIED'|'OUTSIDE_INTAKE'|'UNSUPPORTED'|'TOO_LARGE'|'SOURCE_CHANGED'|'UNAVAILABLE',message:string){super(message);}
}
export type DriveSnapshot={fileId:string;name:string;mimeType:string;version:string;modifiedTime:string;capturedAt:string;sha256:string;bytes:number;representation:string;representationMime:string;coverage:string;text?:string;base64?:string;originalUploadId?:string};
export function driveReadiness(env:Environment=process.env,organizationId?:string){
 const missing=DRIVE_VARIABLES.filter(key=>!env[key]?.trim());
 const bound=Boolean(organizationId&&env.DIS_GOOGLE_DRIVE_ORGANIZATION_ID?.toLowerCase()===organizationId.toLowerCase());
 return {configured:missing.length===0,organizationBound:organizationId?bound:null,missingVariables:missing,mode:'read_only_service_account',liveVerified:false,
  notice:'Configuration presence is not a successful connection. An API key alone cannot authorize private Drive files. Only direct children of the configured intake folder can be read; Drive sharing is never changed.'};
}
export function parseDriveLink(value:unknown){
 if(typeof value!=='string'||value.length>1000)throw new DriveIntakeError('INVALID_LINK','Use a Google Drive, Docs, Sheets or Slides file link.');
 let url:URL;try{url=new URL(value);}catch{throw new DriveIntakeError('INVALID_LINK','Use a complete https Google Drive file link.');}
 if(url.protocol!=='https:'||url.username||url.password||url.port||!['drive.google.com','docs.google.com'].includes(url.hostname))throw new DriveIntakeError('INVALID_LINK','Only https links on drive.google.com or docs.google.com are accepted.');
 let id:string|undefined;
 if(url.hostname==='drive.google.com')id=url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)(?:\/|$)/)?.[1]||(url.pathname==='/open'?url.searchParams.get('id')||undefined:undefined);
 else id=url.pathname.match(/^\/(?:document|spreadsheets|presentation)\/d\/([A-Za-z0-9_-]+)(?:\/|$)/)?.[1];
 if(!id||!fileIdPattern.test(id))throw new DriveIntakeError('INVALID_LINK','A direct file link is required; folders, shortcuts and shared-drive listings are not imported.');
 return {fileId:id,url:`https://drive.google.com/file/d/${id}/view`};
}
function configuration(organizationId:string,env:Environment){
 const state=driveReadiness(env,organizationId);if(!state.configured)throw new DriveIntakeError('NOT_CONFIGURED','Drive capture is not configured. Save the link and paste the material you want reviewed; it will remain labeled as contributor-supplied.');
 if(!state.organizationBound)throw new DriveIntakeError('WRONG_ORGANIZATION','Drive intake is not connected to this organization.');
 const folder=env.DIS_GOOGLE_DRIVE_FOLDER_ID!,email=env.DIS_GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL!;
 if(!fileIdPattern.test(folder)||!/^[-a-zA-Z0-9._]+@[-a-zA-Z0-9.]+\.gserviceaccount\.com$/.test(email))throw new DriveIntakeError('NOT_CONFIGURED','Drive configuration is invalid; an operator must correct it.');
 let key:ReturnType<typeof createPrivateKey>;try{key=createPrivateKey(env.DIS_GOOGLE_DRIVE_PRIVATE_KEY!.replace(/\\n/g,'\n'));}catch{throw new DriveIntakeError('NOT_CONFIGURED','The Drive signing key is invalid.');}
 if(key.asymmetricKeyType!=='rsa'||(key.asymmetricKeyDetails?.modulusLength||0)<2048)throw new DriveIntakeError('NOT_CONFIGURED','Drive requires an RSA service-account signing key of at least 2048 bits.');
 return{folder,email,key};
}
async function boundedFetch(fetcher:typeof fetch,url:string,init:RequestInit,limit:number,signal:AbortSignal){
 let response:Response;try{response=await fetcher(url,{...init,redirect:'error',cache:'no-store',signal});}catch{throw new DriveIntakeError('UNAVAILABLE','Drive did not respond within the permitted capture request. Your saved work is unchanged.');}
 if(!response.ok){await response.body?.cancel();if(response.status===401||response.status===403||response.status===404)throw new DriveIntakeError('ACCESS_DENIED','Drive access is unavailable or revoked. Check that the file is shared with the configured intake service.');throw new DriveIntakeError('UNAVAILABLE','Drive could not provide this file. Retry after checking the source.');}
 if(Number(response.headers.get('content-length'))>limit){await response.body?.cancel();throw new DriveIntakeError('TOO_LARGE','This representation exceeds its capture limit. Text is limited to 256 KiB and private binary documents to 20 MiB. No partial source is retained.');}
 const reader=response.body?.getReader();if(!reader)throw new DriveIntakeError('UNAVAILABLE','Drive returned no response body.');
 const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const item=await reader.read();if(item.done)break;size+=item.value.byteLength;if(size>limit){await reader.cancel();throw new DriveIntakeError('TOO_LARGE','Drive content exceeds the capture limit; no partial snapshot was retained.');}chunks.push(item.value);}}
 catch(error){if(error instanceof DriveIntakeError)throw error;throw new DriveIntakeError('UNAVAILABLE','Drive capture was interrupted; no partial snapshot was retained.');}
 return Buffer.concat(chunks.map(chunk=>Buffer.from(chunk)));
}
function json(bytes:Buffer){try{const value=JSON.parse(bytes.toString('utf8'));if(!value||typeof value!=='object'||Array.isArray(value))throw Error();return value;}catch{throw new DriveIntakeError('UNAVAILABLE','Drive returned an invalid structured response.');}}
/** A fresh assertion obtains a bounded access token for each capture. No static token,
 * domain-wide delegation, impersonation, credential output or token persistence. */
export async function captureDriveSnapshot(organizationId:string,link:unknown,options:{env?:Environment;fetcher?:typeof fetch;now?:()=>number}={}):Promise<DriveSnapshot>{
 const parsed=parseDriveLink(link),config=configuration(organizationId,options.env||process.env),fetcher=options.fetcher||fetch;
 const now=options.now||Date.now,issued=Math.floor(now()/1000),signal=AbortSignal.timeout(15000);
 const header=Buffer.from(JSON.stringify({alg:'RS256',typ:'JWT'})).toString('base64url');
 const claims=Buffer.from(JSON.stringify({iss:config.email,scope:DRIVE_SCOPE,aud:'https://oauth2.googleapis.com/token',iat:issued,exp:issued+3600})).toString('base64url');
 const unsigned=`${header}.${claims}`,assertion=`${unsigned}.${sign('RSA-SHA256',Buffer.from(unsigned),config.key).toString('base64url')}`;
 const token=json(await boundedFetch(fetcher,'https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}).toString()},16384,signal));
 if(typeof token.access_token!=='string'||token.access_token.length>8192||token.access_token.length<10||!Number.isFinite(token.expires_in)||token.expires_in<=0)throw new DriveIntakeError('UNAVAILABLE','Drive authorization did not return a valid temporary token.');
 const headers={Authorization:`Bearer ${token.access_token}`};
 const base=`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(parsed.fileId)}`;
 const metadataUrl=`${base}?fields=id,name,mimeType,modifiedTime,version,parents,trashed,size,capabilities(canDownload)&supportsAllDrives=true`;
 const metadata=()=>boundedFetch(fetcher,metadataUrl,{headers},16384,signal).then(json);
 const before=await metadata();
 function validate(meta:any){
  if(meta.id!==parsed.fileId||typeof meta.name!=='string'||meta.name.length>500||typeof meta.version!=='string'||!/^\d+$/.test(meta.version)||typeof meta.modifiedTime!=='string'||!Number.isFinite(Date.parse(meta.modifiedTime)))throw new DriveIntakeError('UNAVAILABLE','Drive metadata is incomplete; this version cannot be frozen safely.');
  if(meta.trashed||meta.capabilities?.canDownload!==true)throw new DriveIntakeError('ACCESS_DENIED','This file is removed or download access is restricted.');
  if(!Array.isArray(meta.parents)||!meta.parents.includes(config.folder))throw new DriveIntakeError('OUTSIDE_INTAKE','Place the file directly inside the configured intake folder. Nested folders and shortcuts are deliberately excluded.');
 }
 validate(before);
 let representationMime=before.mimeType,representation='original_bytes',coverage='Complete downloaded file bytes. The platform does not execute code, inspect embedded attachments, or certify safety.';
 let url=`${base}?alt=media&supportsAllDrives=true`,isText=false;
 if(before.mimeType==='application/vnd.google-apps.document'){
  representationMime='text/plain';representation='google_document_text_export';isText=true;coverage='Complete plain-text export only. Original layout, figures, comments, attachments and revision history are not retained.';
 }else if(before.mimeType==='application/vnd.google-apps.spreadsheet'){
  representationMime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';representation='google_spreadsheet_xlsx_export';coverage='Complete Drive XLSX export bytes. This is an exported workbook, not the native document, comments or revision history; review it before approval.';
 }else if(before.mimeType==='application/vnd.google-apps.presentation'){
  representationMime='application/pdf';representation='google_presentation_pdf_export';coverage='Complete Drive PDF export bytes. Animations, comments and source revision history are not retained; review the PDF before approval.';
 }else if(['text/plain','text/markdown','text/csv','application/json'].includes(before.mimeType))isText=true;
 else if(!['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation'].includes(before.mimeType))throw new DriveIntakeError('UNSUPPORTED','Capture supports Google Docs, Sheets and Slides; text, Markdown, CSV, JSON, PDF, DOCX, XLSX and PPTX. Keep other files as links with an explicitly reviewed excerpt.');
 if(representation!=='original_bytes')url=`${base}/export?mimeType=${encodeURIComponent(representationMime)}`;
 const captureLimit=isText?DRIVE_MAX_BYTES:DRIVE_BINARY_MAX_BYTES;
 if(Number(before.size)>captureLimit)throw new DriveIntakeError('TOO_LARGE','This file exceeds its capture limit: 256 KiB text or 20 MiB private binary document. No partial source was saved.');
 const bytes=await boundedFetch(fetcher,url,{headers},captureLimit,signal);
 if(!bytes.length)throw new DriveIntakeError('UNAVAILABLE','Drive returned an empty source; no snapshot was saved.');
 const after=await metadata();validate(after);
 if(before.version!==after.version||before.modifiedTime!==after.modifiedTime||before.mimeType!==after.mimeType||before.name!==after.name)throw new DriveIntakeError('SOURCE_CHANGED','The Drive file changed while it was being captured. Retry so one complete version is reviewed.');
 let content:{text:string}|{base64:string};
 if(isText){let text:string;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw new DriveIntakeError('UNSUPPORTED','The source is not valid UTF-8 text; use a supported document format.');}content={text};}else content={base64:bytes.toString('base64')};
 return {fileId:parsed.fileId,name:before.name,mimeType:before.mimeType,version:before.version,modifiedTime:before.modifiedTime,capturedAt:new Date(now()).toISOString(),sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,representation,representationMime,coverage,...content};
}
