import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { productionIdentityBlocked } from '../../lib/release-gates';
import FrontDoors from '../front-doors';
import NavigationPlan from './navigation-plan';
import '../resident-doors.css';
import './navigation.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Get Help Now | Panorama Wraparound',
  description: 'Choose the help you want, keep one navigator through each handoff and decide what each organization may see.',
  referrer: 'no-referrer',
  robots: { index: true, follow: true },
};

export default async function GetHelp() {
  const identityEnabled = !productionIdentityBlocked(process.env);
  const serverActor = identityEnabled ? (await auth()).userId : null;
  return <main id="main-content" className="rd navigation-plan">
    <h1>Get Help Now</h1>
 <p style={{padding:"12px 4%"}}><a style={{textDecoration:"underline",fontWeight:700}} href="/shelter">Need shelter tonight? · ¿Necesitas refugio?</a> · <a style={{textDecoration:"underline"}} href="/austin#housing-help">Austin / Travis County</a></p>
    <p className="lede">Start with what matters to you. You can make a plan here, call someone today, or work with one navigator through each next step.</p>
    <NavigationPlan identityEnabled={identityEnabled} serverActor={serverActor}/>
    <FrontDoors current="/get-help"/>
  </main>;
}
