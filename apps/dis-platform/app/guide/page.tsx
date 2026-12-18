import {workParams} from '../../lib/community-work';
import Guide from './guide';
import '../county/county.css';
export const metadata={title:'User guide and public resources | Panorama Wraparound'};
export default async function Page({searchParams}:{searchParams:Promise<{lang?:string;fips?:string;goal?:string;city?:string}>}){
 const q=await searchParams;
 const context=workParams(q.fips??'48453',q.city??'',q.goal??'shift');
 return <Guide lang={q.lang||'en'} context={context}/>;
}
