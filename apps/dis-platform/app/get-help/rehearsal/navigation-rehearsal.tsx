"use client";

import { useState } from "react";
import type { NavigationEpisode, NavigationGrant, ProviderStatus } from "../../../lib/navigation-episodes";
import { rehearsalLength, runNavigationRehearsal } from "../../../lib/navigation-rehearsal";
import styles from "./rehearsal.module.css";

const lenses = [
  ["resident", "Resident"], ["navigator", "Navigator"], ["housing", "Housing provider"],
  ["transit", "Transportation provider"], ["city", "City"], ["research", "Research"],
] as const;
type Lens = (typeof lenses)[number][0];

const statusLabels: Record<ProviderStatus, string> = {
  requested: "Request sent", acknowledged: "Receipt acknowledged", accepted: "Task accepted",
  declined: "Task declined", service_reported: "Service reported by provider", unable: "Unable to provide service",
};

const residentSteps = [
  "Choose what to share", "Choose a navigation organization", "Meet the named navigator",
  "Permit housing support", "Permit transportation support", "Housing confirms receipt",
  "Transportation confirms receipt", "Housing accepts the task", "Housing reports a service",
  "The resident reopens follow-up", "The resident withdraws housing access",
  "Transportation accepts the task", "The resident reports receiving help",
];

function Grants({ grants }: { grants: NavigationGrant[] }) {
  if (grants.length === 0) return <p>No provider currently has permission.</p>;
  return (
    <ul className={styles.grants}>
      {grants.map(grant => (
        <li key={grant.organizationId + grant.domain}>
          <div><strong className={styles.domain}>{grant.domain}</strong><span>{grant.organizationName}</span></div>
          <span className={styles.status}>{statusLabels[grant.status]}</span>
        </li>
      ))}
    </ul>
  );
}

function Outcome({ episode }: { episode: NavigationEpisode }) {
  if (episode.residentReport === "still_need_help") {
    return <p><strong>“I still need help.”</strong> The resident has reopened follow-up with the same navigator.</p>;
  }
  if (episode.residentReport === "received_help") {
    return <p><strong>“I received help.”</strong> The resident can ask for follow-up again. A future check would establish what lasted.</p>;
  }
  return <p>The resident has not reported whether the help worked.</p>;
}

function NavigatorName({ episode }: { episode: NavigationEpisode }) {
  if (episode.navigator.status === "assigned") {
    return <p><strong>{episode.navigator.name}</strong> remains the contact for the needs the resident shared.</p>;
  }
  if (episode.navigator.status === "offered") {
    return <p>Example Navigation Cooperative has permission. A named navigator has yet to accept.</p>;
  }
  return <p>A navigator has yet to be assigned.</p>;
}

function ProviderView({ episode, domain }: { episode: NavigationEpisode | null; domain: "housing" | "transportation" }) {
  return (
    <div>
      <h2 className={styles.lensTitle}>{domain === "housing" ? "Housing provider" : "Transportation provider"} view</h2>
      {episode ? (
        <>
          <p>The specialist can see the task the resident authorized for this organization.</p>
          <Grants grants={episode.grants} />
        </>
      ) : (
        <p>There is no active {domain} permission at this step. This specialist has no case details to open.</p>
      )}
    </div>
  );
}

function Measures({ research }: { research: boolean }) {
  return (
    <div>
      <h2 className={styles.lensTitle}>{research ? "How to test whether help lasts" : "How a city could track handoffs"}</h2>
      <p>{research
        ? "Plan follow-up with residents who choose to take part. Keep a missed contact separate from a reported outcome."
        : "A city could look for where residents lose contact or wait for service. This rehearsal publishes no resident records or counts."}</p>
      <dl className={styles.measures}>
        {research ? (
          <>
            <div><dt>At 30 days</dt><dd>Among consenting residents due for follow-up, record attempts, people reached, people still seeking help and those who report receiving it. Offer a way back to a navigator.</dd></div>
            <div><dt>At 90 days</dt><dd>Ask whether the original need remains met, returned or changed. Show the number due, the number reached and how many declined or could not be reached.</dd></div>
            <div><dt>Check competing explanations</dt><dd>Compare similar starting needs and time periods. Housing availability, transit schedules, staffing and how people entered the service can each change outcomes. Ask residents and frontline staff what changed.</dd></div>
          </>
        ) : (
          <>
            <div><dt>Where handoffs stop</dt><dd>Count authorized requests sent, receipts acknowledged, tasks accepted and services reported. Show each rate against the preceding stage and the time between stages.</dd></div>
            <div><dt>Whether someone stays responsible</dt><dd>Measure time to a named navigator, changes of navigator, and waits after someone asks for help again. Record withdrawal separately from loss of contact.</dd></div>
            <div><dt>What the resident experienced</dt><dd>Report resident-confirmed help and continued need separately from provider reports. Compare unmet need with available appointments, units and staff hours.</dd></div>
          </>
        )}
      </dl>
      <p className={styles.note}>Any published measure would require permission, site review and sufficiently large groups. Suppress small groups and any totals or breakdowns that could reveal them.</p>
    </div>
  );
}

export default function NavigationRehearsal() {
  const [position, setPosition] = useState(0);
  const [lens, setLens] = useState<Lens>("resident");
  const scene = runNavigationRehearsal(position);
  const current = scene.steps.at(-1);
  const isFinished = position === rehearsalLength;
  return (
    <>
      <section className={styles.workbench} aria-label="Interactive navigation rehearsal">
        <div className={styles.controls}>
          <div className={styles.progressText}>
            <h2>Walk through the case</h2>
            <span aria-live="polite">Step {position} of {rehearsalLength}</span>
          </div>
          <progress className={styles.progress} value={position} max={rehearsalLength} aria-label="Rehearsal progress" />
          <p className={styles.simulation}>The people and providers are fictional. Steps run on this page. No request is sent or saved.</p>
          <div className={styles.buttons}>
            <button type="button" className={styles.primary} onClick={() => setPosition(isFinished ? 0 : position + 1)}>
              {isFinished ? "Start again" : position === 0 ? "Start rehearsal" : "Next step"} <span aria-hidden="true">{isFinished ? "↺" : "→"}</span>
            </button>
            <button type="button" className={styles.secondary} disabled={position === 0} onClick={() => setPosition(position - 1)}>Previous step</button>
          </div>
          {lens === "resident" && (
            <label className={styles.jump}>Jump to a step
              <select value={position} onChange={event => setPosition(Number(event.target.value))}>
                <option value={0}>Before the first step</option>
                {residentSteps.map((label, index) => <option key={label} value={index + 1}>{index + 1}. {label}</option>)}
              </select>
            </label>
          )}
        </div>
        <div className={styles.viewer}>
          <fieldset className={styles.lensPicker}>
            <legend>Choose a perspective</legend>
            <div>{lenses.map(([key, label]) => (
              <button type="button" key={key} aria-pressed={lens === key} onClick={() => setLens(key)}>{label}</button>
            ))}</div>
          </fieldset>
          <section className={styles.lensContent} aria-label="Selected perspective" aria-live="polite">
            {lens === "resident" && (
              <>
                <h2 className={styles.lensTitle}>{position ? residentSteps[position - 1] : "Before the first step"}</h2>
                <p>{current?.observation ?? "The resident chooses what to share about housing and transportation, gives each provider permission, and keeps the final say on whether help arrived."}</p>
                {position > 0 && (
                  <>
                    <h3>Who is staying in touch?</h3><NavigatorName episode={scene.resident} />
                    <h3>Current provider permissions</h3><Grants grants={scene.resident.grants} />
                    <h3>Resident’s outcome</h3><Outcome episode={scene.resident} />
                  </>
                )}
              </>
            )}
            {lens === "navigator" && (
              <>
                <h2 className={styles.lensTitle}>Navigator view</h2>
                {scene.navigator ? (
                  <>
                    <NavigatorName episode={scene.navigator} />
                    <p>The resident shared {scene.navigator.domains.join(" and ")} with this navigator.</p>
                    <h3>Current provider permissions</h3><Grants grants={scene.navigator.grants} />
                    <h3>Resident’s outcome</h3><Outcome episode={scene.navigator} />
                  </>
                ) : <p>A named navigator must accept the resident’s invitation before this view opens.</p>}
              </>
            )}
            {lens === "housing" && <ProviderView episode={scene.providerB} domain="housing" />}
            {lens === "transit" && <ProviderView episode={scene.providerA} domain="transportation" />}
            {lens === "city" && <Measures research={false} />}
            {lens === "research" && <Measures research />}
          </section>
        </div>
      </section>
      <details className={styles.adapt}>
        <summary>How could other entry points use this?</summary>
        <p>These are possible uses to discuss with each institution. The rehearsal implies no partnership, data exchange or endorsement.</p>
        <dl className={styles.measures}>
          <div><dt>Frost Bank</dt><dd>A financial well-being desk could offer the public entry link. Any approved program report could show grouped handoff rates while keeping household financial information private.</dd></div>
          <div><dt>Dartmouth</dt><dd>A team studying navigation could invite voluntary follow-up under an approved protocol and report sufficiently large groups. A referral would confer no access to a person’s research or clinical record.</dd></div>
          <div><dt>San Antonio</dt><dd>A city contact center or digital navigator could offer the same entry link. A local agreement would define ownership and consent before connecting a city system. City reports could show waits and unresolved demand across sufficiently large groups.</dd></div>
        </dl>
      </details>
    </>
  );
}
