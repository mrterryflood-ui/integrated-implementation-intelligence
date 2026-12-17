"use client";

import type { HousingPlace } from "../../lib/housing-finder";
import {
  bedroomLabel, bedroomSizes, emptyHousingPreferences, evaluateHousingPreferences, housingLocalSources,
  incomeLabels, relevantHousingSource, type HousingPreferences,
} from "../../lib/housing-preferences";

const selectStyle = { minHeight: 44, maxWidth: "100%", border: "1px solid #9fb2c8", borderRadius: 8, padding: ".4rem .65rem", color: "#13253a", background: "white", font: "inherit" };

export function HousingPreferenceControls({ value, onChange }: { value: HousingPreferences; onChange: (value: HousingPreferences) => void }) {
  return (
    <fieldset className="panel" style={{ margin: "1rem 0", minWidth: 0 }}>
      <legend><strong>Housing preferences</strong></legend>
      <p>Choose what matters to you. Filters use information recorded about a property. Unit availability, current rent and household eligibility need separate confirmation.</p>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <label>Bedroom size<br />
          <select style={selectStyle} value={value.bedrooms ?? ""} onChange={e => {
            const selected = bedroomSizes.find(size => String(size) === e.target.value);
            onChange({ ...value, bedrooms: selected ?? null });
          }}>
            <option value="">Any size</option>
            {bedroomSizes.map(size => <option value={size} key={size}>{bedroomLabel(size)}</option>)}
          </select>
        </label>
        <label>Tax-credit project income election<br />
          <select style={selectStyle} value={value.incomeElection ?? ""} onChange={e => {
            const code = e.target.value;
            onChange({ ...value, incomeElection: code === "50" || code === "60" || code === "average" ? code : null });
          }}>
            <option value="">Any project election</option>
            <option value="50">{incomeLabels["50"]}</option><option value="60">{incomeLabels["60"]}</option>
            <option value="average">{incomeLabels.average}</option>
          </select>
        </label>
      </div>
      <p className="muted">The income election describes the project’s recorded tax-credit arrangement. A property may have several unit-specific limits. You can search without entering household income.</p>
      <div className="answers" role="group" aria-label="Items to confirm with a provider">
        {([
          ["voucher", "I use a tenant-based voucher"], ["accessibility", "I need accessible features"], ["transit", "I need transit access"],
        ] as const).map(([key, label]) => (
          <label key={key}><input type="checkbox" checked={value[key]} onChange={e => onChange({ ...value, [key]: e.target.checked })} /> {label}</label>
        ))}
      </div>
      <p className="muted">The national records do not confirm these three features for a particular unit. Include unverified records to see which questions to ask.</p>
      <div className="row">
        <label><input type="checkbox" checked={value.includeUnknown} onChange={e => onChange({ ...value, includeUnknown: e.target.checked })} /> Include records with details to confirm</label>
        <button type="button" className="btn quiet" onClick={() => onChange({ ...emptyHousingPreferences })}>Clear preferences</button>
      </div>
    </fieldset>
  );
}

export function HousingRecordEvidence({ place, preferences }: { place: HousingPlace; preferences: HousingPreferences }) {
  const { status, checks } = evaluateHousingPreferences(place, preferences);
  if (!checks.length) return null;
  return (
    <section aria-label="Evidence for your preferences" style={{ marginBlock: ".75rem" }}>
      <strong>{status === "match" ? "Selected details documented" : status === "unknown" ? "Details to confirm" : "Different from your selection"}</strong>
      <ul style={{ paddingInlineStart: "1.25rem" }}>
        {checks.map(check => <li key={check.label}><strong>{check.label}. </strong>{check.detail}</li>)}
      </ul>
    </section>
  );
}

export function HousingLocalSources({ zip, places }: { zip: string; places: HousingPlace[] }) {
  const relevant = relevantHousingSource(zip, places);
  const nearby = housingLocalSources.find(source => source.key === relevant);
  return (
    <section className="panel" aria-label="Local housing directories" style={{ marginBlock: "1rem" }}>
      {nearby && <p><strong>{nearby.area}</strong><br /><a href={nearby.href}>{nearby.title}</a>. {nearby.description}</p>}
      <details>
        <summary>{nearby ? "Browse another local housing directory" : "Looking in Austin or southeastern North Carolina?"}</summary>
        {housingLocalSources.filter(source => source.key !== relevant).map(source =>
          <p key={source.key}><strong>{source.area}</strong><br /><a href={source.href}>{source.title}</a>. {source.description}</p>
        )}
      </details>
    </section>
  );
}
