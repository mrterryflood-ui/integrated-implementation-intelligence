import CouncilLab from '../council-lab';
import {publicInquiryConfiguration} from '../../lib/public-inquiry-configuration';
export const dynamic='force-dynamic';
export const metadata={title:'Council | Panorama Wraparound'};
export default function Page(){return <div className="dis-home"><main><h1 className="council-title">Ask the Council</h1><CouncilLab publicInquiry={publicInquiryConfiguration()}/></main></div>}
