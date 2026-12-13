import CouncilLab from '../council-lab';
import {publicInquiryConfiguration} from '../../lib/public-inquiry-configuration';
export const dynamic='force-dynamic';
export const metadata={title:'Council | Panorama Wraparound'};
export default function Page(){return <main><h1>The DIS Council</h1><CouncilLab publicInquiry={publicInquiryConfiguration()}/></main>}
