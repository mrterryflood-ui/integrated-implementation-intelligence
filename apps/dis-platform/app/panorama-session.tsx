'use client';
import type {DomainId} from '../lib/needs-check';
import {createContext,useCallback,useContext,useRef,useState,type ReactNode} from 'react';
import {defaultOptionalPermissions,type OptionalPermission} from '../lib/panorama-first-contact';
export type ProfessionalInquiry={question:string;mode:'quick'|'deep'};
export type ProfessionalScope={subject:string;organizationId:string};
type PendingInquiry=ProfessionalInquiry&{id:number;scope:ProfessionalScope|null;subject:string|null};
export function readProfessionalInquiry(value:unknown):ProfessionalInquiry|null{
 try{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  if(Object.getPrototypeOf(value)!==Object.prototype&&Object.getPrototypeOf(value)!==null)return null;
  const input=value as Record<string,unknown>;
  const keys=Reflect.ownKeys(input),question=Object.getOwnPropertyDescriptor(input,'question'),mode=Object.getOwnPropertyDescriptor(input,'mode');
  if(keys.length!==2||!question||!mode||!('value' in question)||!('value' in mode)||(input.mode!=='quick'&&input.mode!=='deep')||typeof input.question!=='string')return null;
  if(input.question.length>(input.mode==='quick'?200:1200)||!input.question.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(input.question))return null;
  return{question:input.question.trim(),mode:input.mode};
 }catch{return null;}
}
const sameScope=(a:ProfessionalScope|null,b:ProfessionalScope|null)=>Boolean(a&&b&&a.subject===b.subject&&a.organizationId===b.organizationId);
type PublicTract={geoid:string;name:string};
export type CommunityCity='austin'|'sa';
type Session={communityCity:CommunityCity;setCommunityCity:(v:CommunityCity)=>void;publicTract:PublicTract|null;setPublicTract:(v:PublicTract|null)=>void;navigationChoices:DomainId[];setNavigationChoices:(v:DomainId[])=>void;question:string;setQuestion:(v:string)=>void;roles:string[];setRoles:(v:string[])=>void;permissions:Record<OptionalPermission,boolean>;setPermission:(k:OptionalPermission,v:boolean)=>void;reset:()=>void;resetVersion:number;
 professionalQuestion:string;setProfessionalQuestion:(v:string)=>void;professionalScope:ProfessionalScope|null;pendingInquiry:PendingInquiry|null;
 setProfessionalScope:(scope:ProfessionalScope|null)=>void;queueProfessionalInquiry:(value:unknown,bindToCurrentScope?:boolean)=>boolean;confirmProfessionalInquiry:(id:number,scope:ProfessionalScope)=>boolean;takeProfessionalInquiry:(id:number,scope:ProfessionalScope)=>ProfessionalInquiry|null;clearProfessionalInquiry:()=>void};
const Context=createContext<Session|null>(null);
/** Memory only. No browser persistence, analytics, geolocation or external requests. */
export function PanoramaSession({children}:{children:ReactNode}){
 const [communityCity,setCommunityCity]=useState<CommunityCity>('austin');
 const [publicTract,setPublicTract]=useState<PublicTract|null>(null);
 const [navigationChoices,setNavigationChoices]=useState<DomainId[]>([]);
 const [question,setQuestion]=useState(''),[roles,setRoles]=useState<string[]>([]),[permissions,setPermissions]=useState(defaultOptionalPermissions);
 const [professionalQuestion,setProfessionalQuestion]=useState(''),[professionalScope,setScope]=useState<ProfessionalScope|null>(null),[pendingInquiry,setPending]=useState<PendingInquiry|null>(null),[resetVersion,setResetVersion]=useState(0);
 const pendingRef=useRef<PendingInquiry|null>(null),scopeRef=useRef<ProfessionalScope|null>(null),lastSubject=useRef<string|null>(null),sequence=useRef(0);
 const clearProfessionalInquiry=useCallback(()=>{pendingRef.current=null;setPending(null);},[]);
 const setProfessionalScope=useCallback((scope:ProfessionalScope|null)=>{
  const previous=scopeRef.current;
  if(scope&&lastSubject.current&&lastSubject.current!==scope.subject){clearProfessionalInquiry();setProfessionalQuestion('');}
  if(previous&&!sameScope(previous,scope)){if(pendingRef.current?.scope)clearProfessionalInquiry();setProfessionalQuestion('');}
  if(scope){lastSubject.current=scope.subject;const pending=pendingRef.current;if(pending&&!pending.subject){const bound={...pending,subject:scope.subject};pendingRef.current=bound;setPending(bound);}}
  scopeRef.current=scope;setScope(old=>sameScope(old,scope)||old===scope?old:scope);
 },[clearProfessionalInquiry]);
 const queueProfessionalInquiry=useCallback((value:unknown,bindToCurrentScope=false)=>{
  const parsed=readProfessionalInquiry(value);if(!parsed)return false;
  const scope=bindToCurrentScope?scopeRef.current:null,pending={...parsed,id:++sequence.current,scope,subject:scope?.subject??lastSubject.current};
  pendingRef.current=pending;setPending(pending);setProfessionalQuestion(parsed.question);return true;
 },[]);
 const confirmProfessionalInquiry=useCallback((id:number,scope:ProfessionalScope)=>{
  const pending=pendingRef.current;if(!pending||pending.id!==id||!sameScope(scopeRef.current,scope)||(pending.subject&&pending.subject!==scope.subject))return false;
  const bound={...pending,scope,subject:scope.subject};pendingRef.current=bound;setPending(bound);return true;
 },[]);
 const takeProfessionalInquiry=useCallback((id:number,scope:ProfessionalScope)=>{
  const pending=pendingRef.current;if(!pending||pending.id!==id||!sameScope(pending.scope,scope)||!sameScope(scopeRef.current,scope))return null;
  clearProfessionalInquiry();return{question:pending.question,mode:pending.mode};
 },[clearProfessionalInquiry]);
 const reset=useCallback(()=>{try{sessionStorage.removeItem('dis:public-question')}catch{};setCommunityCity('austin');setPublicTract(null);setNavigationChoices([]);setQuestion('');setRoles([]);setPermissions(defaultOptionalPermissions());setProfessionalQuestion('');clearProfessionalInquiry();scopeRef.current=null;lastSubject.current=null;setScope(null);setResetVersion(v=>v+1);},[clearProfessionalInquiry]);
 return <Context.Provider value={{communityCity,setCommunityCity,publicTract,setPublicTract,navigationChoices,setNavigationChoices,question,setQuestion,roles,setRoles,permissions,setPermission:(key,value)=>setPermissions(p=>({...p,[key]:value})),reset,resetVersion,professionalQuestion,setProfessionalQuestion,professionalScope,pendingInquiry,setProfessionalScope,queueProfessionalInquiry,confirmProfessionalInquiry,takeProfessionalInquiry,clearProfessionalInquiry}}>{children}</Context.Provider>;
}
/** The standalone consultation editor can be used without a public-session handoff.
 * All consumers that require identity/session state keep the strict accessor. */
export function useOptionalPanoramaSession(){return useContext(Context);}
export function usePanoramaSession(){const value=useOptionalPanoramaSession();if(!value)throw new Error('Panorama session provider is required.');return value;}
