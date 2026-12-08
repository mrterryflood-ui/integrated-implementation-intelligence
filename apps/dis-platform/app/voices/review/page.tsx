import ReviewClient from './review-client';
export const metadata={title:'Community Voices review | Panorama'};
export const dynamic='force-dynamic';
export default function Page(){return <main className="dis-home" style={{minHeight:'100vh',padding:'32px 20px'}}><ReviewClient/></main>;}
