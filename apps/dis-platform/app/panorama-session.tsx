'use client';
import {createContext,useContext,useState,type ReactNode} from 'react';
import {defaultOptionalPermissions,type OptionalPermission} from '../lib/panorama-first-contact';
type Session={question:string;setQuestion:(v:string)=>void;roles:string[];setRoles:(v:string[])=>void;permissions:Record<OptionalPermission,boolean>;setPermission:(k:OptionalPermission,v:boolean)=>void;reset:()=>void};
const Context=createContext<Session|null>(null);
/** Memory only. No browser persistence, analytics, geolocation or external requests. */
export function PanoramaSession({children}:{children:ReactNode}){
 const [question,setQuestion]=useState(''),[roles,setRoles]=useState<string[]>([]),[permissions,setPermissions]=useState(defaultOptionalPermissions);
 const reset=()=>{setQuestion('');setRoles([]);setPermissions(defaultOptionalPermissions());};
 return <Context.Provider value={{question,setQuestion,roles,setRoles,permissions,setPermission:(key,value)=>setPermissions(p=>({...p,[key]:value})),reset}}>{children}</Context.Provider>;
}
export function usePanoramaSession(){const value=useContext(Context);if(!value)throw new Error('Panorama session provider is required.');return value;}
