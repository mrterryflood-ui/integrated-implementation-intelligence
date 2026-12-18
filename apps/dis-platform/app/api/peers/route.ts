import {directory,peers} from '../../../lib/place-peers';
export async function GET(request:Request){
 const p=new URL(request.url).searchParams;
 const data=p.get('list')==='1'?directory():peers(p.get('id')??'',p.get('includePlaces')!=='1');
 return data?Response.json(data,{headers:{'Cache-Control':'public, max-age=86400'}}):Response.json({error:'Unknown place'},{status:400});
}
