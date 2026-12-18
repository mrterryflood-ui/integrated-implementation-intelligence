import JourneyNavigation from '../journey-navigation';
import {PRIVACY_PROMISE} from '../../lib/safe-context';
import PrivacyChoices from './privacy-choices';
export const metadata={title:'My Data. My Decisions. | Panorama Wraparound'};
export default function PrivacyPage(){return <><JourneyNavigation current="privacy"/><section className="privacy-promise" aria-labelledby="promise-title"><h2 id="promise-title">Our promise to you</h2><p><strong>{PRIVACY_PROMISE}</strong></p><p>If you use search or AI, the words you type go to outside search and AI services so they can answer. Please leave out names and private details.</p></section><PrivacyChoices/></>;}
