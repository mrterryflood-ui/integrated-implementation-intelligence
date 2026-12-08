'use client';
import Link from 'next/link';
import {useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import {readProfessionalInquiry,usePanoramaSession} from './panorama-session';
export default function PersistentSearch(){const pathname=usePathname(),router=useRouter(),session=usePanoramaSession();
 const professional=pathname==='/planning';
 const [choice,setChoice]=useState<{path:string|null;mode:'public'|'quick'|'deep'}|null>(null),[error,setError]=useState('');
 const mode=choice?.path===pathname?choice.mode:professional?'quick':'public';
 const question=mode==='public'?session.question:session.professionalQuestion,setQuestion=mode==='public'?session.setQuestion:session.setProfessionalQuestion;
 if(pathname==='/')return null;
 return <form className="dis-persistent-search" aria-label="Ask Panorama" onSubmit={e=>{e.preventDefault();setError('');if(!question.trim())return;if(mode==='public'){session.clearProfessionalInquiry();session.setQuestion(question.trim());router.push('/#start');return;}const inquiry=readProfessionalInquiry({question,mode});if(!inquiry){setError(mode==='quick'?'Workspace search accepts up to 200 characters. Shorten the question or choose deep research.':'Use a question of 1–1,200 characters.');return;}session.queueProfessionalInquiry(inquiry,professional);if(!professional)router.push('/planning');}}>
 <Link href="/" aria-label="Panorama home">PANORAMA</Link><label htmlFor="persistent-dis-question">Ask your next question</label><input id="persistent-dis-question" value={question} onChange={e=>{setError('');if(mode!=='public')session.clearProfessionalInquiry();setQuestion(e.target.value)}} maxLength={mode==='quick'?200:1200} placeholder="What matters to you now?"/><select aria-label="Research depth" value={mode} onChange={e=>{const next=e.target.value as 'public'|'quick'|'deep';if(mode==='public'&&next!=='public')session.setProfessionalQuestion(session.question);setError('');setChoice({path:pathname,mode:next});}}><option value="public">Find a starting point</option><option value="quick">Find in my workspace</option><option value="deep">Prepare deep research</option></select><button type="submit">{mode==='quick'?'Search workspace':mode==='deep'?'Prepare research':'Find a starting point'}</button><Link href="/marketplace">Resources</Link><Link href="/privacy">Your privacy</Link>{error&&<span role="alert">{error}</span>}
 </form>;
}
