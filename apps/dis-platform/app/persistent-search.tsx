'use client';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {usePanoramaSession} from './panorama-session';
export default function PersistentSearch(){const pathname=usePathname(),router=useRouter(),session=usePanoramaSession();const question=session.question,setQuestion=session.setQuestion;
 if(pathname==='/')return null;
 return <form className="dis-persistent-search" aria-label="Ask Panorama" onSubmit={e=>{e.preventDefault();if(!question.trim())return;session.setQuestion(question.trim());router.push('/#start');}}>
 <Link href="/" aria-label="Panorama home">PANORAMA</Link><label htmlFor="persistent-dis-question">Ask your next question</label><input id="persistent-dis-question" value={question} onChange={e=>setQuestion(e.target.value)} maxLength={1200} placeholder="What matters to you now?"/><button type="submit">Find a starting point</button><Link href="/marketplace">Resources</Link><Link href="/privacy">Your privacy</Link>
 </form>;
}
