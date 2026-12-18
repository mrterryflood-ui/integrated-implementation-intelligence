'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { NavigationRequestFence, loadNavigationPage, navigationEndpoint, replaceNavigationPage, viewerHeader, watchNavigationWindow } from '../../lib/navigation-viewer-requests';
import { NEEDS_DOMAINS } from '../../lib/needs-check';
import {
  providerTransitions, type NavigationCommand, type NavigationDashboard, type NavigationDomain,
  type NavigationEpisode, type NavigationPartner, type ProviderStatus,
} from '../../lib/navigation-episodes';

const label = (id: string) => NEEDS_DOMAINS.find(domain => domain.id === id)?.label ?? id;
const serviceLabel: Record<ProviderStatus, string> = {
  requested: 'Shared with provider · awaiting receipt', acknowledged: 'Receipt acknowledged',
  accepted: 'Provider accepted responsibility', declined: 'Provider declined',
  service_reported: 'Provider reports service delivered', unable: 'Provider could not deliver',
};
const updateLabel: Record<Exclude<ProviderStatus,'requested'>, string> = {
  acknowledged: 'Acknowledge receipt', accepted: 'Accept this responsibility', declined: 'Decline this request',
  service_reported: 'Report service delivered', unable: 'Report unable to deliver',
};
type Draft = Omit<NavigationCommand, 'operationId'>;
type Act = (draft: Draft) => void;

function ConsentEditor({ episode, partners, act, navigator }: {
  episode: NavigationEpisode; partners: NavigationPartner[]; act: Act; navigator?: boolean;
}) {
  const [orgId, setOrgId] = useState('');
  const [domain, setDomain] = useState<NavigationDomain | ''>('');
  const [areas, setAreas] = useState<NavigationDomain[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [safetyConfirmed, setSafetyConfirmed] = useState(false);
  const choices = partners.filter(p => navigator ? p.navigation : p.domains.length > 0);
  const partner = choices.find(p => p.id === orgId);
  const allowed = NEEDS_DOMAINS.filter(d => partner?.domains.includes(d.id) && (episode.domains.includes(d.id) || d.id === 'safety'));
  const selection = navigator ? areas : domain ? [domain] : [];
  const available = selection.length > 0 && selection.every(id => allowed.some(d => d.id === id));
  const sensitive = selection.includes('safety');
  function resetConsent() { setConfirmed(false); setSafetyConfirmed(false); }
  return <details className="control">
    <summary>{navigator ? 'Choose or renew my navigation team' : 'Give a provider access to one need'}</summary>
    {!choices.length ? <p>No participating {navigator ? 'navigation team' : 'provider'} is enrolled for this account yet. You can use the phone and in-person routes above.</p> : <>
      <label>{navigator ? 'Navigation organization' : 'Recipient organization'} <select value={orgId} onChange={e => {setOrgId(e.target.value); setAreas([]); setDomain(''); resetConsent();}}>
        <option value="">Choose an organization</option>{choices.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      {partner && <>{navigator ? <fieldset><legend>Needs this navigator may see</legend>{allowed.map(d => <label key={d.id}>
        <input type="checkbox" checked={areas.includes(d.id)} onChange={() => {setAreas(areas.includes(d.id) ? areas.filter(id => id !== d.id) : [...areas,d.id]);resetConsent();}}/> {d.label}</label>)}</fieldset> :
        <label>Need this provider may see <select value={domain} onChange={e => {setDomain(e.target.value as NavigationDomain | '');resetConsent();}}>
          <option value="">Choose one need</option>{allowed.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select></label>}
        {sensitive && <label><input type="checkbox" checked={safetyConfirmed} onChange={e => setSafetyConfirmed(e.target.checked)}/> I separately agree to tell {partner.name} about personal safety.</label>}
        {available && <label><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/> I agree to share {selection.map(label).join(', ')} with {partner.name} for this request. Access lasts 30 days unless I withdraw it sooner.</label>}
        <button type="button" disabled={!available || !confirmed || (sensitive && !safetyConfirmed)} onClick={() => {
          if (!available || !confirmed || !partner || episode.version === null || (sensitive && !safetyConfirmed)) return;
          const base = {episodeId: episode.id, expectedVersion: episode.version, organizationId: partner.id, confirmed: true, ...(sensitive ? {safetyConfirmed: true} : {})};
          if (navigator) act({...base, action:'choose_navigator', domains:areas});
          else if (domain) act({...base, action:'grant', domain});
          resetConsent();
        }}>{navigator ? 'Confirm navigation team' : 'Confirm this sharing choice'}</button>
      </>}
    </>}
  </details>;
}

function Episode({ episode, partners, act, number }: { episode: NavigationEpisode; partners: NavigationPartner[]; act: Act; number: number }) {
  const own = episode.roles.includes('resident');
  const nav = episode.navigator;
  const navigatorOrg = partners.find(p => p.id === nav.organizationId);
  const residentAction = (draft: Omit<Draft,'episodeId'|'expectedVersion'>) => {
    if (episode.version !== null) act({...draft,episodeId:episode.id,expectedVersion:episode.version});
  };
  return <section className="panel" aria-label={'Follow-up plan '+number}>
    <h3>{own ? 'My follow-up' : 'Assigned work'} · {number}</h3>
    {episode.domains.length > 0 && <p>{episode.domains.map(label).join(' · ')}</p>}
    {nav.status !== 'private' && <p><strong>Navigator</strong> · {nav.status === 'assigned' ? (nav.name || 'Assigned team member') :
      nav.status === 'offered' ? 'Waiting for a team member to accept' : 'Awaiting a navigation team'}{navigatorOrg && ' · '+navigatorOrg.name}</p>}
    {episode.roles.includes('candidate_navigator') && navigatorOrg?.canClaim && nav.version !== null &&
      <button type="button" onClick={() => act({episodeId:episode.id,expectedVersion:nav.version!,action:'claim_navigator',organizationId:navigatorOrg.id})}>Take responsibility as the continuing navigator</button>}
    {own && <>
      <ConsentEditor episode={episode} partners={partners} act={act} navigator/>
      {nav.organizationId && <button className="quiet" onClick={() => residentAction({action:'withdraw_navigator'})}>Withdraw navigation team access</button>}
      <ConsentEditor episode={episode} partners={partners} act={act}/>
    </>}
    {episode.grants.length > 0 && <ul className="plan-list">{episode.grants.map(g => {
      const provider = partners.find(p => p.id === g.organizationId);
      return <li key={g.organizationId+g.domain}><strong>{g.organizationName} · {label(g.domain)}</strong><br/>{serviceLabel[g.status]}
        <div className="row">{own && <button type="button" className="quiet" onClick={() => residentAction({action:'withdraw',organizationId:g.organizationId,domain:g.domain})}>Withdraw access to {label(g.domain)}</button>}
        {episode.roles.includes('provider') && provider?.canReportDomains.includes(g.domain) && providerTransitions[g.status].map(status =>
          status !== 'requested' && <button key={status} onClick={() => act({episodeId:episode.id,expectedVersion:g.version,action:'provider_update',organizationId:g.organizationId,domain:g.domain,status})}>{updateLabel[status]}</button>)}</div>
      </li>;
    })}</ul>}
    {(own || episode.roles.includes('navigator')) && <p><strong>Resident’s account</strong> · {episode.residentReport === 'received_help' ? 'Received help' : episode.residentReport === 'still_need_help' ? 'Still needs help · follow-up requested' : 'Awaiting resident feedback'}</p>}
    {own && <><div className="row"><button onClick={() => residentAction({action:'report',report:'still_need_help'})}>I still need help</button>
      <button className="quiet" onClick={() => residentAction({action:'report',report:'received_help'})}>I received help</button></div>
      <details><summary>My measurement choice</summary><p>Allow this plan to contribute to grouped service measures. You can change this choice.</p>
        <button className="quiet" onClick={() => residentAction({action:'measure_consent',allowMeasurement:!episode.measurementConsent})}>{episode.measurementConsent ? 'Withdraw from grouped measures' : 'Allow grouped measurement'}</button></details></>}
  </section>;
}

export default function PrivateEpisodes({ actor, domains }: { actor: string; domains: NavigationDomain[] }) {
  const [dashboard, setDashboard] = useState<NavigationDashboard | null>(null);
  const [message, setMessage] = useState('Checking your private follow-up…');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState<NavigationCommand | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [reads] = useState(() => new NavigationRequestFence());
  const [writes] = useState(() => new NavigationRequestFence());
  const inFlight = useRef(false);
  const cursor = useRef<string | null>(null);
  const safe = domains.filter(d => d !== 'safety');

  const refresh = useCallback((next: string | null) => {
    cursor.current = next;
    setAgreed(false);
    return replaceNavigationPage(reads, signal => loadNavigationPage(actor, next, signal), setDashboard, setMessage);
  }, [actor, reads]);

  const discard = useCallback(() => {
    reads.clear();
    writes.clear();
    inFlight.current = false;
    cursor.current = null;
    setDashboard(null); setRetry(null); setBusy(false); setAgreed(false);
    setMessage('Your private follow-up needs a fresh access check.');
  }, [reads, writes]);

  useEffect(() => {
    // Clear before the browser snapshots a background page or restores it from history.
    if (document.visibilityState !== 'hidden' && document.hasFocus()) void refresh(null);
    const stop = watchNavigationWindow(() => flushSync(discard), () => { void refresh(null); });
    return () => {
      stop();
      reads.clear();
      writes.clear();
    };
  }, [discard, reads, refresh, writes]);
  useEffect(() => {setAgreed(false);}, [domains]);

  async function send(command: NavigationCommand) {
    if (inFlight.current) return;
    const signal = writes.start();
    inFlight.current = true;
    setBusy(true); setRetry(null); setMessage('Saving your choice…');
    try {
      const response = await fetch(navigationEndpoint, {
        method:'POST', credentials:'same-origin', cache:'no-store', signal,
        headers:{'Content-Type':'application/json', [viewerHeader]:actor}, body:JSON.stringify(command),
      });
      if (!writes.accepts(signal)) return;
      if (response.status === 401 || response.status === 403 || (response.ok && response.headers.get(viewerHeader) !== actor)) {
        discard();
        return;
      }
      if (!response.ok) {
        if (response.status >= 500) throw Error('Confirmation unavailable');
        const verified = await refresh(cursor.current);
        if (verified && writes.accepts(signal)) setMessage(response.status === 409 ? 'The plan changed. Review its current state before choosing again.' : 'This choice was not accepted. Check the current plan.');
        return;
      }
      const receipt = await response.json();
      if (!writes.accepts(signal)) return;
      if (receipt.recorded !== true || receipt.episodeId !== command.episodeId) throw Error('Confirmation unavailable');
      if (await refresh(cursor.current) && writes.accepts(signal)) setMessage('Your choice is recorded.');
    } catch {
      if (writes.accepts(signal)) {
        reads.clear(); setDashboard(null); setAgreed(false); setRetry(command);
        setMessage('Confirmation is unavailable. Retry this exact change to check its receipt.');
      }
    } finally {
      if (writes.accepts(signal)) { inFlight.current=false; setBusy(false); }
    }
  }
  const act:Act = draft => {if (!retry) void send({...draft,operationId:crypto.randomUUID()});};
  return <div><p role="status" className="state-msg">{message}</p>
    {retry && <button disabled={busy} onClick={() => void send(retry)}>Retry the same change</button>}
    {!dashboard && <button className="quiet" onClick={() => {setRetry(null); void refresh(null);}}>Refresh private follow-up</button>}
    {dashboard && <fieldset disabled={busy || !!retry}><legend>My private workspace</legend>
      {(dashboard.nextCursor || cursor.current) && <p>Showing {dashboard.episodes.length} authorized plans on this page, up to 100 at a time. Access is checked again on each page.</p>}
      {dashboard.episodes.map((ep,i) => <Episode key={ep.id} episode={ep} partners={dashboard.partners} act={act} number={i+1}/>)}
      {(cursor.current || dashboard.nextCursor) && <nav aria-label="Private plan pages">
        {cursor.current && <button type="button" onClick={() => void refresh(null)}>Return to newest plans</button>}
        {dashboard.nextCursor && <button type="button" onClick={() => void refresh(dashboard.nextCursor)}>Next plans</button>}
      </nav>}
      <details className="control"><summary>Start a private follow-up plan</summary>
        {safe.length ? <><p>Save these needs privately in your account: {safe.map(label).join(', ')}. Choose individual recipients after opening your plan.</p>
          <label><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)}/> Save these needs to my private plan.</label>
          <button disabled={!agreed} onClick={() => {if (agreed) act({episodeId:crypto.randomUUID(),expectedVersion:0,action:'open',domains:safe,confirmed:true});}}>Open my private plan</button></> :
          <p>Select at least one need above. Personal safety can be shared separately with a named recipient. You may open an empty plan to do that privately.</p>}
        {!safe.length && <button onClick={() => act({episodeId:crypto.randomUUID(),expectedVersion:0,action:'open',domains:[],confirmed:true})}>Open an empty private plan</button>}
      </details>
    </fieldset>}
  </div>;
}
