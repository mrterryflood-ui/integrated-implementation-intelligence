import JourneyNavigation from '../journey-navigation';
import CoverageNavigator from './navigator';
export const metadata={title:'Family coverage navigation | Panorama',description:'Find official health-coverage routes, compare questions that matter, and keep a private follow-up checklist.'};
export default function CoveragePage(){return <><JourneyNavigation current="coverage"/><CoverageNavigator/></>;}
