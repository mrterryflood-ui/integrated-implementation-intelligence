import {workParams} from './community-work';
const VIEWS=new Set(['overview','contributions','coverage','meetings','implementation','knowledge','connections','plans','work','evidence','people','chat','files','governance']);
/** Preserve a chosen DIS tool across sign-in without accepting a redirect URL. */
export function planningReturnPath(params:Record<string,string|string[]|undefined>){
 const query=new URLSearchParams();
 if(typeof params.view==='string'&&VIEWS.has(params.view))query.set('view',params.view);
 if(typeof params.organizationId==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(params.organizationId))query.set('organizationId',params.organizationId);
 // Routing context and an opaque, expiring preparation reference only.
 // Household answers never travel in the return URL.
 if(params.view==='work'&&typeof params.fips==='string'&&typeof params.goal==='string'){
  const work=workParams(params.fips,typeof params.city==='string'?params.city:'',params.goal);
  new URLSearchParams(work).forEach((v,k)=>query.set(k,v));
 }
 if(params.view==='coverage'){
  if(typeof params.state==='string'&&/^[A-Z]{2}$/.test(params.state))query.set('state',params.state);
  if(typeof params.year==='string'&&/^20\d{2}$/.test(params.year))query.set('year',params.year);
  if(typeof params.coverageDraft==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(params.coverageDraft))query.set('coverageDraft',params.coverageDraft);
 }
 if(params.view==='plans'&&typeof params.austinDraft==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(params.austinDraft))query.set('austinDraft',params.austinDraft);
 return '/planning'+(query.size?'?'+query.toString():'');
}
