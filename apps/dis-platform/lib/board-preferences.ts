import {ROLES,type RoleId} from './panorama-channels';
import {DASHBOARD_TRACKS} from './dashboard-tracks';
import {findCouncilStakeholder,findCouncilJourney,type CouncilStakeholderId,type CouncilJourneyId} from './council-stakeholder-journeys';
export type Prefs={role:RoleId|null,place:string,board:string[],perspective:CouncilStakeholderId|null,additionalPerspectives:CouncilStakeholderId[],storyId:CouncilJourneyId};
export const KEY='panorama:home:v1';
export const EMPTY:Prefs={role:null,place:'',board:['ask','find-help','wrap-demo'],perspective:null,additionalPerspectives:[],storyId:'marcus'};
function normalizePrefs(value:unknown):Prefs{
 if(!value||typeof value!=='object'||Array.isArray(value))return EMPTY;
 const p=value as Record<string,unknown>;
 const perspective=typeof p.perspective==='string'?findCouncilStakeholder(p.perspective)?.id??null:null;
 const additionalPerspectives=Array.isArray(p.additionalPerspectives)?[...new Set(p.additionalPerspectives.filter((id:unknown):id is CouncilStakeholderId=>typeof id==='string'&&id!==perspective&&Boolean(findCouncilStakeholder(id))))].slice(0,2):[];
 return{role:ROLES.some(r=>r.id===p.role)?p.role as RoleId:null,place:typeof p.place==='string'?p.place.slice(0,60):'',board:Array.isArray(p.board)?[...new Set(p.board.filter((id:unknown):id is string=>typeof id==='string'&&DASHBOARD_TRACKS.some(c=>c.id===id)))]:EMPTY.board,perspective,additionalPerspectives:perspective?additionalPerspectives:[],storyId:typeof p.storyId==='string'?findCouncilJourney(p.storyId)?.id??'marcus':'marcus'};
}
export const REMEMBER='panorama:home:remember:v1';
export const TEMP='panorama:home:tab:v1';
export function portable(p:Prefs):Prefs{return {...normalizePrefs(p),place:''};}
export function load():Prefs{try{const raw=localStorage.getItem(REMEMBER)==='yes'?localStorage.getItem(KEY):sessionStorage.getItem(TEMP);return raw?portable(JSON.parse(raw)):EMPTY;}catch{return EMPTY;}}


export function addBoardTrack(id:string){
 if(!DASHBOARD_TRACKS.some(t=>t.id===id))return;
 try{
  const prefs=load(); if(prefs.board.includes(id))return;
  const data=JSON.stringify(portable({...prefs,board:[...prefs.board,id]}));
  sessionStorage.setItem(TEMP,data);
  if(localStorage.getItem(REMEMBER)==='yes')localStorage.setItem(KEY,data);
 }catch{/* Private browsing may disable browser preferences. */}
}
