// Per-process, short-lived transport health. Never keep questions, tokens, user IDs or answers.
// A cooldown ends in a probe on the next eligible user request, never a background dispatch.
export class ProviderHealth {
 private pauses=new Map<string,number>();
 private strikes=new Map<string,number>();
 private answered=new Map<string,number>();
 constructor(private now:()=>number=()=>Date.now()){}
 remaining(id:string){
  const ms=(this.pauses.get(id)??0)-this.now();
  if(ms<=0){this.pauses.delete(id);return 0;}
  return Math.ceil(ms/1000);
 }
 failed(id:string,status:number,retryAfter?:string|null){
  if(![404,429,500,502,503,504].includes(status))return;
  const suggested=retryAfter&&/^\d+$/.test(retryAfter)?Number(retryAfter):0;
  const seconds=Math.min(900,Math.max(suggested,status===404?600:status===429?90:30));
  this.pauses.set(id,Math.max(this.pauses.get(id)||0,this.now()+seconds*1000));
 }
 // An open connection that never answers is worse than a refusal. Back off further each time.
 stalled(id:string){
  const strikes=Math.min(4,(this.strikes.get(id)||0)+1);
  this.strikes.set(id,strikes);
  this.pauses.set(id,Math.max(this.pauses.get(id)||0,this.now()+Math.min(900,120*2**(strikes-1))*1000));
 }
 pause(id:string,seconds:number){
  this.pauses.set(id,Math.max(this.pauses.get(id)||0,this.now()+Math.min(900,Math.max(1,seconds))*1000));
 }
 succeeded(id:string){this.strikes.delete(id);this.answered.set(id,this.now());}
 /** Available routes, with the one that most recently answered first. Otherwise keep the reviewed order. */
 rank(ids:string[]){
  return ids.filter(id=>!this.remaining(id)).sort((a,b)=>(this.answered.get(b)??-Infinity)>(this.answered.get(a)??-Infinity)?1:(this.answered.get(b)??-Infinity)<(this.answered.get(a)??-Infinity)?-1:0);
 }
 choose(primary:string,others:string[]){
  if(!this.remaining(primary))return primary;
  return others.find(id=>!this.remaining(id));
 }
}
export const providerHealth=new ProviderHealth();
