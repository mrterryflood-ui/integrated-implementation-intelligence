import Link from 'next/link';
// The same three doors on each resident and city page, so no tool is more than one tap away.
const DOORS=[
 {href:'/needs',title:'Check where I stand',text:'Choose what you want help with and get one plan.'},
 {href:'/housing',title:'Find affordable housing',text:'Any U.S. ZIP code, with numbers to call.'},
 {href:'/city',title:'See my city',text:'What Austin residents report, beside economic mobility.'},
] as const;
export default function FrontDoors({current}:{current:'/needs'|'/housing'|'/city'}){
 return <nav aria-label="Panorama front doors" className="doors">{DOORS.filter(d=>d.href!==current).map(d=><Link key={d.href} href={d.href}><strong>{d.title}</strong><span className="muted">{d.text}</span></Link>)}</nav>;
}
