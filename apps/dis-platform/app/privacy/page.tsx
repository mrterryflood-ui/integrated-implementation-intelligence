import JourneyNavigation from '../journey-navigation';
import {PRIVACY_PROMISE} from '../../lib/safe-context';
import PrivacyChoices from './privacy-choices';
export const metadata={title:'My Data. My Decisions. | Panorama Wraparound'};
export default function PrivacyPage(){return <><JourneyNavigation current="privacy"/><section className="privacy-promise" aria-labelledby="promise-title"><h2 id="promise-title">Our promise to you</h2><p><strong>{PRIVACY_PROMISE}</strong></p><p>If you use search or AI, the words you type go to outside search and AI services so they can answer. Please leave out names and private details.</p><p>You can choose to tell us what you needed and whether you got help. We only add to a count, such as “food”. We do not keep your name, address or words with it, only the date and whether it was about Austin. A number is shown only after the same answer is picked at least 10 times. Nothing is added unless you press the button.</p></section><PrivacyChoices/></>;}
