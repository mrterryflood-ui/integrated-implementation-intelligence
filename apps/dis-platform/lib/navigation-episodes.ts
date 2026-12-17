// Only bounded operational choices cross this boundary. Self-check answers stay on the device.
export const navigationDomains = ["housing","food","utilities","transportation","safety","family","childcare-education","work-income","health-access","legal"] as const;
export type NavigationDomain = typeof navigationDomains[number];
export const providerStatuses = ["requested","acknowledged","accepted","declined","service_reported","unable"] as const;
export type ProviderStatus = typeof providerStatuses[number];
export type ResidentReport = "received_help" | "still_need_help";
export const navigationActions = ["open","choose_navigator","withdraw_navigator","claim_navigator","grant","withdraw","provider_update","report","measure_consent"] as const;
export type NavigationAction = typeof navigationActions[number];
export interface NavigationCommand {
  episodeId: string; operationId: string; action: NavigationAction; expectedVersion: number;
  domains?: NavigationDomain[]; organizationId?: string; domain?: NavigationDomain;
  status?: Exclude<ProviderStatus,"requested">; report?: ResidentReport; confirmed?: boolean;
  safetyConfirmed?: boolean; allowMeasurement?: boolean;
}
export interface NavigationPartner {
  id:string; name:string; domains:NavigationDomain[]; navigation:boolean; canClaim:boolean; canMeasure:boolean; canReportDomains:NavigationDomain[];
}
export interface NavigationGrant {
  organizationId:string; organizationName:string; domain:NavigationDomain; status:ProviderStatus; version:number;
}
export interface NavigationEpisode {
  id:string; roles:("resident"|"navigator"|"candidate_navigator"|"provider")[];
  version:number|null; domains:NavigationDomain[];
  navigator:{status:"waiting"|"offered"|"assigned"|"private";organizationId:string|null;name:string|null;version:number|null};
  grants:NavigationGrant[];residentReport:ResidentReport|null;measurementConsent:boolean|null;
}
export interface NavigationDashboard { identity:"authenticated"; partners:NavigationPartner[]; episodes:NavigationEpisode[]; nextCursor:string|null }
export function parseNavigationCursor(value: string | null): [string, string] | null {
  if (value === null) return null;
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z)\|([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i.exec(value);
  if (!match || !Number.isFinite(Date.parse(match[1])) || new Date(match[1]).toISOString() !== match[1].slice(0, 23) + 'Z') throw Error('Invalid page cursor.');
  return [match[1], match[2]];
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const domain=(x:unknown): x is NavigationDomain => typeof x==="string" && (navigationDomains as readonly string[]).includes(x);
const extra:Record<NavigationAction,string[]>={
  open:["domains","confirmed","allowMeasurement"],choose_navigator:["organizationId","domains","confirmed","safetyConfirmed"],
  withdraw_navigator:[],claim_navigator:["organizationId"],grant:["organizationId","domain","confirmed","safetyConfirmed"],
  withdraw:["organizationId","domain"],provider_update:["organizationId","domain","status"],report:["report"],measure_consent:["allowMeasurement"],
};
export function parseNavigationCommand(raw:unknown):NavigationCommand {
  if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("A structured request is required.");
  const c=raw as Record<string,unknown>;
  if(!(navigationActions as readonly unknown[]).includes(c.action))throw Error("Unknown navigation action.");
  const action=c.action as NavigationAction;
  const validKeys=new Set(["episodeId","operationId","action","expectedVersion",...extra[action]]);
  if(Object.keys(c).some(k=>!validKeys.has(k))||typeof c.episodeId!=="string"||!uuid.test(c.episodeId)||typeof c.operationId!=="string"||!uuid.test(c.operationId)||c.episodeId.toLowerCase()===c.operationId.toLowerCase())throw Error("Use distinct, valid episode and operation UUIDs and only the permitted fields.");
  if(typeof c.expectedVersion!=="number"||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0||c.expectedVersion>2147483646||(action==="open"&&c.expectedVersion!==0))throw Error("Refresh the current version.");
  if(extra[action].includes("organizationId")&&(typeof c.organizationId!=="string"||!uuid.test(c.organizationId)))throw Error("Choose a participating organization.");
  if(extra[action].includes("domain")&&!domain(c.domain))throw Error("Choose one supported domain.");
  if(extra[action].includes("domains")&&(!Array.isArray(c.domains)||c.domains.length>navigationDomains.length||!c.domains.every(domain)||new Set(c.domains).size!==c.domains.length))throw Error("Choose distinct domains.");
  for(const key of ["confirmed","safetyConfirmed","allowMeasurement"])if(key in c&&typeof c[key]!=="boolean")throw Error("Choose an explicit consent decision.");
  if(extra[action].includes("confirmed")&&c.confirmed!==true)throw Error("Explicit resident consent is required.");
  if(action==="open"&&(c.domains as NavigationDomain[]).includes("safety"))throw Error("Personal safety can only be shared separately with a named recipient.");
  if(action==="choose_navigator"&&!(c.domains as NavigationDomain[]).length)throw Error("Choose a domain for the named navigation organization.");
  if((action==="grant"&&c.domain==="safety"||action==="choose_navigator"&&(c.domains as NavigationDomain[]).includes("safety"))&&c.safetyConfirmed!==true)throw Error("Confirm this separate personal-safety disclosure to the named recipient.");
  if(action==="provider_update"&&(!providerStatuses.includes(c.status as ProviderStatus)||c.status==="requested"))throw Error("Choose a provider report.");
  if(action==="report"&&c.report!=="received_help"&&c.report!=="still_need_help")throw Error("Choose your own outcome.");
  if(action==="measure_consent"&&typeof c.allowMeasurement!=="boolean")throw Error("Choose whether to include this episode in aggregate measurement.");
  return {...c,...(Array.isArray(c.domains)?{domains:[...c.domains].sort()}:{}),
    episodeId:c.episodeId.toLowerCase(),operationId:c.operationId.toLowerCase(),...(typeof c.organizationId==="string"?{organizationId:c.organizationId.toLowerCase()}:{})} as NavigationCommand;
}
export const providerTransitions:Record<ProviderStatus,readonly ProviderStatus[]> = {
  requested:["acknowledged","declined"],acknowledged:["accepted","declined"],accepted:["service_reported","unable"],
  declined:[],service_reported:[],unable:[],
};
