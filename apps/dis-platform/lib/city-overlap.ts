import type {Tract} from './austin-community';
import {metricValue} from './city-map-context';
export const bivarColors=['#d4d8d9','#06a8ca','#f49c28','#9048df'] as const;
function median(v:number[]){
 if(!v.length)return null;
 v.sort((a,b)=>a-b);
 return (v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2;
}
export function compareTracts(rows:Tract[],x:string,y:string){
 const pairs=rows.map(t=>({id:t.geoid,a:metricValue(t,x),b:metricValue(t,y)}));
 const complete=pairs.filter((r):r is {id:string;a:number;b:number}=>r.a!==null&&r.b!==null);
 const mx=median(complete.map(r=>r.a)),my=median(complete.map(r=>r.b));
 const groups=new Map<string,number>(),counts=[0,0,0,0];
 if(mx!==null&&my!==null)for(const r of complete){
  const group=Number(r.a>mx)+2*Number(r.b>my);
  groups.set(r.id,group);counts[group]++;
 }
 const single=pairs.flatMap(r=>r.a===null?[]:[r.a]);
 const min=single.length?Math.min(...single):null,max=single.length?Math.max(...single):null;
 const scores=new Map<string,number|null>(pairs.map(({id,a})=>[id,a===null||min===null||max===null?null:x==='composite'?a:max===min?50:100*(a-min)/(max-min)]));
 const n=complete.length,ax=complete.reduce((sum,v)=>sum+v.a,0)/(n||1),ay=complete.reduce((sum,v)=>sum+v.b,0)/(n||1);
 let xx=0,xy=0,yy=0;
 for(const v of complete){xx+=(v.a-ax)**2;yy+=(v.b-ay)**2;xy+=(v.a-ax)*(v.b-ay);}
 const r=n>=3&&new Set(complete.map(t=>t.a)).size>1&&new Set(complete.map(t=>t.b)).size>1&&xx>0&&yy>0?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):null;
 const xs=complete.map(t=>t.a),ys=complete.map(t=>t.b);
 const x0=n?Math.min(...xs):0,x1=n?Math.max(...xs):0,y0=n?Math.min(...ys):0,y1=n?Math.max(...ys):0;
 const points=complete.map(t=>({id:t.id,x:x1>x0?(t.a-x0)/(x1-x0):.5,y:y1>y0?(t.b-y0)/(y1-y0):.5}));
 return {points,x0,x1,y0,y1,r,groups,counts,mx,my,scores,min,max};
}
