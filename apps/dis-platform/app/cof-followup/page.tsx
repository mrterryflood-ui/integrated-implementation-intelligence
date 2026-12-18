import {COF_FOLLOWUP_WINDOW_DAYS, cofFollowupLine, cofFollowupStratum, type CofFollowupRecord} from "../../lib/cof-followup-stratum";

export const metadata = {title: "Colorectal follow-up completion - what this view can and cannot print"};

// AI-authored, unreviewed by a human. This route is the wiring edge for the
// pilot's primary outcome: completed diagnostic follow-up at 180 days after an
// abnormal screening-indication colorectal test.
//
// The two county rows carry no counts, because this repository holds no county
// extract. They are not estimates, they print no share, and they name the
// missing element instead. The third row is a synthetic fixture included only
// to show that a record which can be observed prints its counts before its
// percent. No number on this page is a pilot estimate and none is a patient
// benefit claim.
const records: CofFollowupRecord[] = [
  {
    measure_identity: "Completed diagnostic follow-up after an abnormal colorectal screening test",
    population: "Adults 45-75 with an index abnormal screening-indication colorectal test",
    geography: "Hinds County, Mississippi (28049)",
    numerator_completed: "",
    denominator_eligible: "",
    exclusions: "",
    period: "",
    anchor: "abnormal screening-indication colorectal test",
    window_days: COF_FOLLOWUP_WINDOW_DAYS,
    completion_definition: "a diagnostic colonoscopy completed and recorded",
    evidence_source: "",
  },
  {
    measure_identity: "Completed diagnostic follow-up after an abnormal colorectal screening test",
    population: "Adults 45-75 with an index abnormal screening-indication colorectal test",
    geography: "Harris County, Texas (48201)",
    numerator_completed: "",
    denominator_eligible: "",
    exclusions: "",
    period: "",
    anchor: "abnormal screening-indication colorectal test",
    window_days: COF_FOLLOWUP_WINDOW_DAYS,
    completion_definition: "a diagnostic colonoscopy completed and recorded",
    evidence_source: "",
  },
  {
    measure_identity: "Completed diagnostic follow-up after an abnormal colorectal screening test",
    population: "SYNTHETIC FIXTURE, no real population",
    geography: "SYNTHETIC FIXTURE, no real geography",
    numerator_completed: "1489",
    denominator_eligible: "2613",
    exclusions: "none",
    period: "SYNTHETIC FIXTURE 2019-2023",
    anchor: "abnormal screening-indication colorectal test",
    window_days: COF_FOLLOWUP_WINDOW_DAYS,
    completion_definition: "a diagnostic colonoscopy completed and recorded",
    evidence_source: "SYNTHETIC FIXTURE - not a pilot estimate",
  },
];

export default function CofFollowupPage() {
  return (
    <main className="cof-page">
      <h1>Colorectal follow-up completion</h1>
      <p>
        AI-authored view, unreviewed by a human. This page organizes operator-supplied records only. It does not
        estimate, adjudicate, verify a source or claim any patient benefit.
      </p>
      <div className="wide-table" tabIndex={0} role="region" aria-label="Record state by geography"><table>
        <thead>
          <tr>
            <th scope="col">Geography</th>
            <th scope="col">Record state</th>
            <th scope="col">Completed follow-up</th>
            <th scope="col">Source supplied</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => {
            const built = cofFollowupStratum(record);
            return (
              <tr key={record.geography}>
                <td>{record.geography}</td>
                <td>{built.refusal ? "Not observed - " + built.refusal.element : "Observed"}</td>
                <td>{cofFollowupLine(record)}</td>
                <td>{record.evidence_source || "none"}</td>
              </tr>
            );
          })}
        </tbody>
      </table></div>
      <p>
        A share is printed only for a record that carries a whole-number completed count, its own eligible
        denominator, an explicit exclusion count, a period, the anchor test, a 180-day window, a completion
        definition and a source locator. Where any of those is absent the page prints no proportion at all.
      </p>
    </main>
  );
}
