import Link from 'next/link';
import {AUDIENCE_PATHS} from '../lib/audience-paths';

export const FRONT_DOORS = [
  { href: '/get-help', title: 'Get Help Now', text: 'Make a plan with a navigator and decide what to share.' },
  { href: '/housing', title: 'Find Housing', text: 'Look up housing by ZIP and contact the people who manage it.' },
  { href: '/needs', title: 'Check Where I Stand', text: 'Take a private self-check and choose the help you want.' },
  { href: '/city', title: 'See My City', text: 'Explore Civic Signal 311 requests and Austin’s economic mobility data.' },
] as const;

export default function FrontDoors({ current }: { current?: typeof FRONT_DOORS[number]['href'] }) {
  return <nav className="doors panorama-doors" aria-label="Panorama front doors">
    {FRONT_DOORS.filter(door => door.href !== current).map(door =>
      <Link key={door.href} prefetch={false} href={door.href}>
        <strong>{door.title}</strong><span>{door.text}</span>
      </Link>)}
  </nav>;
}

const workspaces = [
  {label:'Individual or family', href:'/get-help'},
  {label:'Navigator or service provider', href:'/get-help#navigator-heading'},
  {label:'City or department team', href:'/city'},
  {label:'Business or community organization', href:AUDIENCE_PATHS.find(path=>path.id==='business')!.href},
  {label:'Research or evaluation team', href:'/research-program'},
  {label:'Funder or policymaker', href:'/?focus=policy-community#consult'},
] as const;

export function PerspectiveEntry() {
  return <details className="panorama-workspaces"><summary>Choose a workspace for my role</summary>
    <nav aria-label="Workspaces by role">{workspaces.map(item=>item.href.startsWith('/?focus=')
      ? <a href={item.href} key={item.href}>{item.label}</a>
      : <Link href={item.href} prefetch={false} key={item.href}>{item.label}</Link>)}
    </nav>
  </details>;
}
