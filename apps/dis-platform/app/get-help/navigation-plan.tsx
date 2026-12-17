'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SignInButton, useAuth } from '@clerk/nextjs';
import { NEEDS_DOMAINS, type DomainId } from '../../lib/needs-check';
import { usePanoramaSession } from '../panorama-session';
import QuickExit from './quick-exit';
import SelectedTracks from '../dashboard/selected-tracks';
import PrivateEpisodes from './private-episodes';

function AccountFollowUp({ serverActor, domains, dashboard }: {
  serverActor: string | null; domains: DomainId[]; dashboard: boolean;
}) {
  const { isLoaded, userId, sessionId } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (isLoaded && (userId ?? null) !== serverActor) router.refresh();
  }, [isLoaded, userId, serverActor, router]);
  if (!isLoaded) return <p role="status">Checking your sign-in…</p>;
  if (!userId) return <SignInButton mode="modal" forceRedirectUrl={dashboard ? '/dashboard' : '/get-help'}>
    <button>Sign in for private follow-up</button>
  </SignInButton>;
  if (!sessionId || userId !== serverActor) return <p role="status">Confirming the current account…</p>;
  return <PrivateEpisodes key={userId + '/' + sessionId} actor={userId} domains={domains}/>;
}

export default function NavigationPlan({ identityEnabled, serverActor, dashboard=false }: { identityEnabled: boolean; serverActor: string | null; dashboard?:boolean }) {
  const session = usePanoramaSession();
  const [selected, setSelected] = useState<DomainId[]>(session.navigationChoices);
  const plan = dashboard || selected.length > 0;
  const [contact, setContact] = useState('I will make contact myself');
  const [time, setTime] = useState('');
  const chosen = NEEDS_DOMAINS.filter(domain => selected.includes(domain.id));
  function toggle(id: DomainId) {
    const next = selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id];
    setSelected(next);
    session.setNavigationChoices(next);

  }
  function clear() {
    setSelected([]); setContact('I will make contact myself'); setTime(''); session.setNavigationChoices([]);
  }
  return <>
    <QuickExit clear={clear}/>
    <p className="no-print"><a href="tel:211">Call 211 for local help</a> · <a href="https://www.211.org/about-us/your-local-211" rel="noreferrer">Find a local 211 center</a></p>
    <details className="need-selector" open={dashboard ? undefined : true}><summary>{dashboard ? "Choose or change my support needs" : "Choose the help I want"}</summary><fieldset><legend>What would you like help with?</legend>
      <div className="compact-grid">{NEEDS_DOMAINS.map(domain => <label className="choice" data-on={selected.includes(domain.id)} key={domain.id}>
        <input type="checkbox" checked={selected.includes(domain.id)} onChange={() => toggle(domain.id)}/>{domain.label}
      </label>)}</div>
    </fieldset></details>
    <div className="row no-print">{!dashboard && <Link href="/dashboard" className="btn">View my dashboard</Link>}
      {selected.length > 0 && <button className="quiet" onClick={clear}>Clear my choices</button>}
    </div>
    {plan && chosen.length > 0 && <section className="panel" aria-labelledby="my-plan" aria-live="polite">
      <h2 id="my-plan">My support tracks</h2><p>These are your selected next steps. You decide separately when to share a need with a provider.</p>
      <ul className="plan-list">{chosen.map(domain => <li key={domain.id}><strong>{domain.label}</strong><br/><small>Local plan · you choose whom to contact</small><br/>
        {domain.resources.map((r,index) => <span key={r.href}>{index > 0 && ' · '}{r.href.startsWith('/') ? <Link href={r.href}>{r.label}</Link> : <a href={r.href} rel="noreferrer">{r.label}</a>}</span>)}
      </li>)}</ul>
      <details className="control"><summary>How I want someone to reach me</summary>
        <p>Use this as a reminder when you talk with a navigator. These preferences stay in this tab.</p>
        <label>Safe contact method <select value={contact} onChange={event => setContact(event.target.value)}>
          {['I will make contact myself','Speak in person only','Call if I agree in advance','Text if I agree in advance','Email if I agree in advance'].map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Safe time <select value={time} onChange={event => setTime(event.target.value)}>
          <option value="">I will arrange a time directly</option>{['Morning','Afternoon','Evening'].map(x => <option key={x}>{x}</option>)}</select></label>
      </details>
      <p>Your choices stay in this tab. You can give a provider a phone or paper update yourself.</p>
    </section>}
    {dashboard && <SelectedTracks/>}
    <section className="panel" aria-labelledby="navigator-heading">
      <h2 id="navigator-heading">Work with one navigator</h2>
      <p>Your navigator follows up across services. You choose which needs each organization may see. Each provider reports on its own work, and you can say you still need help at any point.</p>
      {identityEnabled ? <AccountFollowUp serverActor={serverActor} domains={selected} dashboard={dashboard}/> :
        <p className="evidence">Private online follow-up is awaiting verified sign-in. For a human connection today, call 211 and ask who can follow up with you. Making a plan here does not contact anyone.</p>}
      <Link className="quiet-link" href="/get-help/rehearsal">Try a handoff with a fictional resident</Link>
    </section>
    <details><summary>Using Panorama with a local team</summary>
      <p>A financial coach can help with income while a housing provider handles an application. A clinic can follow access to an appointment while a local navigator follows transportation. A city can track where handoffs stall. Each organization takes responsibility for its own work.</p>
      <p><Link href="/san-antonio">San Antonio services</Link> · <Link href="/austin">Austin services and mobility data</Link> · <Link href="/planning?view=implementation">Implementation planning</Link></p>
    </details>
  </>;
}
