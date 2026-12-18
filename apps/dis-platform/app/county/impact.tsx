import {useState} from 'react';
import {comparison} from '../../lib/tract-comparison';
const prompts=['Pilot before','Pilot after','Comparison before','Comparison after'];
export default function Impact({area,other}:{area:string;other:string}){
 const [fields,setFields]=useState<string[]>(Array(10).fill('')),[demo,setDemo]=useState(false);
 const result=comparison(fields);
 function input(i:number,label:string){
  return <label>{label}<input type="number" min={0} step={i<8?1:0.01} value={fields[i]} onChange={e=>setFields(fields.map((v,n)=>n===i?e.target.value:v))}/></label>
 }
 return <details><summary>Estimate the change in completions and return on investment</summary>
 <p>Pilot · {area} / Comparison · {other||'choose a second tract above'}. Use aggregate counts only. Values stay in this tab and reset when the pair or measure changes.</p>
 <button onClick={()=>{setFields(['100','40','100','62','100','40','100','45','1700','150']);setDemo(true)}}>Try an illustrative scenario</button>
 <button onClick={()=>{setFields(Array(10).fill(''));setDemo(false)}}>Clear all figures</button>
 {demo&&<strong>Illustrative scenario · includes sample inputs</strong>}
 {prompts.map((name,i)=><fieldset key={name}><legend>{name}</legend><div className="county-controls">{input(2*i,'Eligible referrals')}{input(2*i+1,'Completed in 30 days')}</div></fieldset>)}
 {input(8,'Incremental program cost ($)')}{input(9,'Assumed net benefit per additional completion before program costs ($)')}
 <p role="status">{result?'Adjusted change of '+result.points.toFixed(1)+' percentage points · '+result.extra.toFixed(1)+' estimated additional completions. '+(result.per===null?'No positive gain.':'Cost per additional completion $'+result.per.toFixed(2)+'. ')+(result.roi===null?' ROI undefined at zero cost.':' Scenario ROI '+result.roi.toFixed(1)+'%.'):'Complete all fields. Eligible counts must be positive and completions cannot exceed referrals.'}</p>
 <p>Subtract the comparison area’s change in completion rate from the pilot’s change, then multiply by pilot referrals after launch. ROI divides estimated net benefits after program costs by program costs. Check prior trends, case mix, missing follow-ups and other changes before attributing effects. A scenario does not demonstrate savings.</p>
 </details>
}
