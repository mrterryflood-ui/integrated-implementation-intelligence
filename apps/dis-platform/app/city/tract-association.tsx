'use client';
import {useMemo} from 'react';
import type {Tract} from '../../lib/austin-community';
import {AUSTIN_LEMI_SOURCE_NOTES,incomePovertyAssociation} from '../../lib/city-map-context';
export default function TractAssociation({records,primary,peer}:{records:Tract[];primary:string;peer:string}){
  const {points,r}=useMemo(()=>incomePovertyAssociation(records),[records]);
  const xMax=Math.max(50000,Math.ceil(Math.max(0,...points.map(p=>p.x))/50000)*50000),yMax=Math.max(20,Math.ceil(Math.max(0,...points.map(p=>p.y))/20)*20);
  const xPos=(x:number)=>61+x/xMax*460,yPos=(y:number)=>193-y/yMax*165;
  const selected=points.filter(p=>p.id===primary||p.id===peer);
  return <section className="tract-association" aria-labelledby="association-title"><div><span className="city-kicker">Across Austin census tracts</span><h3 id="association-title">Household income and poverty</h3><p><strong>{r===null?'Correlation unavailable':'Pearson r = '+r.toFixed(2)}</strong> · {records.length?`${points.length} of ${records.length} published tracts have both values.`:'Published tract data unavailable.'}</p>
    <p>Each dot is one 2020 census tract. The 2020–24 ACS estimates compare median household income (2024 dollars) with the percentage below poverty among people for whom poverty status is determined. Each tract has equal weight. Sampling uncertainty and spatial dependence limit interpretation. The association cannot establish cause or a household’s circumstances.</p>
    {(primary||peer)&&<p>{[primary,peer].map((id,i)=>{if(!id)return null;const p=selected.find(v=>v.id===id);return <span key={id} className="scatter-selection">{i?'B':'A'} · {p?`${p.name}: $${p.x.toLocaleString('en-US')} and ${p.y.toFixed(1)}%`:'Both values are required to plot this tract.'}</span>;})}</p>}
    <a href={AUSTIN_LEMI_SOURCE_NOTES} target="_blank" rel="noreferrer">City release data sources and notes ↗</a></div>
    {points.length>0&&<svg viewBox="0 0 545 241" role="img" aria-label="Scatterplot of median household income and poverty across published Austin census tracts. Selected tracts are identified in the text.">
      {[0,.5,1].map(f=><g key={f}><line x1="61" x2="521" y1={yPos(f*yMax)} y2={yPos(f*yMax)} stroke="#425865"/><text x="53" y={yPos(f*yMax)+5} textAnchor="end">{f*yMax}%</text><text x={xPos(f*xMax)} y="213" textAnchor="middle">${Math.round(f*xMax/1000)}k</text></g>)}
      <text x="61" y="16">People below poverty (%)</text><text x="285" y="234" textAnchor="middle">Median household income (2024 dollars)</text>
      {points.map(p=><circle key={p.id} cx={xPos(p.x)} cy={yPos(p.y)} r="3.2" fill="#84c8d6" opacity=".65"/>)}{selected.map(p=><circle key={p.id} cx={xPos(p.x)} cy={yPos(p.y)} r="6" fill="none" stroke={p.id===primary?'#fff174':'#ff95dd'} strokeWidth="3"/>)}
    </svg>}</section>;
}
