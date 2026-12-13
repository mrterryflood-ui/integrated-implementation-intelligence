import JourneyNavigation from '../journey-navigation';
import Marketplace from './marketplace';
import type {Core5ResourceCategory} from '../../lib/ecosystem/core5-local-resources';
export const metadata={title:'Find support | Panorama Wraparound',description:'Source-backed childcare, veteran, community and funding pathways for Austin, Manor and Pflugerville.'};
export default async function MarketplacePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const search=await searchParams,category=typeof search.category==='string'&&['childcare','veteran','community','funding'].includes(search.category)?search.category as Core5ResourceCategory:'childcare';
 const track=search.track==='organization'?'organization':'individual';
 return <><JourneyNavigation current="marketplace"/><Marketplace initialCategory={category} initialTrack={track}/></>;
}
