import Guide from './guide';
import '../county/county.css';
export const metadata={title:'User guide and public resources | Panorama Wraparound'};
export default async function Page({searchParams}:{searchParams:Promise<{lang?:string}>}){
 return <Guide spanish={(await searchParams).lang==='es'}/>;
}
