import {auth} from '@clerk/nextjs/server';
import {productionIdentityBlocked} from '../../lib/release-gates';
import NavigationPlan from '../get-help/navigation-plan';
import '../resident-doors.css';
export const dynamic='force-dynamic';
export const metadata={title:'My dashboard | Panorama Wraparound',referrer:'no-referrer' as const};
export default async function Dashboard() {
 const identityEnabled=!productionIdentityBlocked(process.env);
 const serverActor=identityEnabled ? (await auth()).userId : null;
 return <main id="main-content" className="rd navigation-plan"><h1>My dashboard</h1>
   <p className="lede">Your selected tracks, next steps and follow-up in one place.</p>
   <NavigationPlan dashboard identityEnabled={identityEnabled} serverActor={serverActor}/>
 </main>;
}
