import {organizationActor,organizationFailure} from '../../../../../lib/organizations/http';
import {downloadContributionDocument} from '../../../../../lib/organizations/contribution-document-download';
import {OrganizationError} from '../../../../../lib/organizations/service';
import {ObjectStoreError} from '../../../../../lib/organizations/object-store';
import {DriveIntakeError} from '../../../../../lib/integrations/google-drive';
export const runtime='nodejs';export const maxDuration=120;
function attachmentDisposition(filename:string){
 // Headers require ASCII bytes; the extended parameter retains the UTF-8 name.
 const name=filename.replace(/[\x00-\x1f\x7f]/g,'_'),fallback=name.replace(/[^\x20-\x7e]|["\\]/g,'_');
 const encoded=encodeURIComponent(name).replace(/['()*]/g,char=>'%'+char.charCodeAt(0).toString(16).toUpperCase());
 return 'attachment; filename="'+fallback+'"; filename*=UTF-8\'\''+encoded;
}
export async function GET(request:Request){try{
 const actor=await organizationActor(),p=new URL(request.url).searchParams;
 if(p.getAll('organizationId').length!==1||p.getAll('id').length!==1||p.getAll('kind').length!==1||!['draft','snapshot'].includes(p.get('kind')||''))throw new OrganizationError('Choose one exact contribution version.',400);
 const file=await downloadContributionDocument(actor,p.get('organizationId'),p.get('id'),p.get('kind') as 'draft'|'snapshot');
 return new Response(new Uint8Array(file.bytes),{headers:{'Content-Type':'application/octet-stream','Content-Disposition':attachmentDisposition(file.filename),'Content-Length':String(file.bytes.length),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'"}});
 }catch(error){return organizationFailure(error instanceof ObjectStoreError?new OrganizationError(error.message,error.status):error instanceof DriveIntakeError?new OrganizationError(error.message,409):error);}}
