"use client";
import NextStep from "./next-step";
import { useLayoutEffect, useRef, useState } from "react";
import {
  PANORAMA_STAKEHOLDERS,
  COUNCIL_JOURNEYS,
  type CouncilStakeholderId,
} from "../lib/council-stakeholder-journeys";
import {
  decisionPrompt,
  followupWarning,
  actions,
  advance,
  alternatives,
  barriers,
  compare,
  interactions,
  rehearsal,
  selectSupport,
  settings,
  storyGoal,
  suggest,
  type Barrier,
  type Setting,
  type Stage,
} from "../lib/panorama-impact";
import {
  reviewOutcomeEquity,
  SYNTHETIC_EQUITY_EXERCISE,
} from "../lib/outcome-equity-assurance";
import { useOptionalPanoramaSession } from "./panorama-session";
import JourneyVisual from "./journey-visual";
import "./panorama-impact.css";

const steps = ["Goal", "People", "Barriers", "Options", "Value", "Review"];
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});
const managerCases = {
  austin: {
    mission: "Help Austin families use work and childcare opportunities on the same day.",
    why: "The bus can run on time and still leave Maya 15 minutes late for pickup. A missed shift can cost her wages.",
    response: "A navigator checks the whole trip and cost with Maya. If her employer cannot move the shift, the navigator calls Maya before the next shift and alerts the service lead if the backup fails.",
    gain: "Maya protects working hours. Austin can investigate recurring service gaps without identifying families. Track fees and staff time separately from City savings.",
    decision: "Invite one resident advisor and a City service lead to rehearse the missed pickup. Identify a return call that can replace a duplicate intake.",
    budget: "A City program owner could price coordination against a schedule or capacity change. No funds requested for this rehearsal.",
    unit: "working the shift and making pickup on the designated day",
  },
  learning: {
    mission: "Help Frost and its community partners learn whether financial education changes decisions in time.",
    why: "Payroll comes five days before Elena’s customer pays. A missed coaching call leaves less time to act.",
    response: "With permission, the coach calls again. Elena uses her forecast and requests earlier payment. The customer declines. By day 90 the coach verifies forecast use with Elena. Payroll remains unresolved. The full $500,000 proposal averages $5,000 per seat across 100 seats. The fictional comparison cannot justify that budget.",
    gain: "The owner gets another chance to act. The sponsor sees verified skill use and unresolved needs in approved group totals, without account balances.",
    decision: "Ask the seminar lead and a coach to rehearse one missed call and define acceptable evidence of action by day 90.",
    budget: "Frost could consider a 12-month, $500,000 program after design review. This illustration tests only the extra support. It cannot establish a return on the full proposal.",
    unit: "using a skill within 90 days",
  },
  care: {
    mission: "Help a practice translate a research finding into follow-up a parent can complete.",
    why: "Danielle’s ride arrives when her visit starts. A later slot leaves her without a way home.",
    response: "Her Health helps Danielle prepare. Ask the existing scheduling team to check both trips, confirm who calls back and ask Danielle what is still hard. If either trip fails, the navigator alerts the practice before its deadline. The practice owns clinical decisions and confirms attendance in its record. No chart exchange occurs here.",
    gain: "The patient repeats less history if the handoff works. Test whether the practice gains timely follow-up without another inbox. Track staff minutes and understanding.",
    decision: "Ask Dartmouth mentors for introductions to a patient advisor, a practice lead and a budget owner. Rehearse one missed visit using fictional data.",
    budget: "A practice quality team could price a pilot after workflow and privacy review. No participating site, clinical integration or funding is assumed.",
    unit: "completing follow-up within the practice window",
  },
};
const illustrations = {
  austin: { people: "100", costs: [100,200,300,400], counts: [40,60,70,90], unit: "15",
    note: "Each person counts once for working the planned shift and making pickup on one designated day. Track the 30-day pattern separately." },
  learning: { people: "25", costs: [1000,2000,3000,4000], counts: [5,10,15,20], unit: "250",
    note: "Separate hypothetical groups of 25 owners. A verified action can leave payroll unresolved. These costs are independent of the proposed pilot budget." },
  care: { people: "100", costs: [2000,2500,3000,3500], counts: [60,70,75,85], unit: "120",
    note: "One episode per person. The practice sets the window. The assumed value per additional follow-up is not an observed saving." },
};
const blank = () => alternatives.map(() => ({ cost: "", count: "" }));
const labels = {
  goal: "Whose goal is at stake and what should change?",
  asset: "What already works and must stay?",
  usual: "What happens today?",
  staff: "What could staff improve using current tools?",
  added: "What would Panorama add?",
  measure: "What counts as success, for whom and by when?",
};
const keys = Object.keys(labels) as (keyof typeof labels)[];
const fromSetting = (
  id: Setting,
  story: string,
): Record<keyof typeof labels, string> & {
  label: string;
  source: string;
  evidence: string;
  decision: string;
  tool: string;
  link: string;
} => ({
  ...settings[id],
  goal: id === "story" ? storyGoal(story) : settings[id].goal,
});
type Props = {
  role: CouncilStakeholderId;
  others?: CouncilStakeholderId[];
  story?: string;
  austin?: boolean;
  priorities?: string[];
  tract?: string;
};
const equity = reviewOutcomeEquity(SYNTHETIC_EQUITY_EXERCISE);
export default function PanoramaImpact({
  role,
  others = [],
  story = "marcus",
  austin = false,
  priorities = [],
  tract,
}: Props) {
  const session = useOptionalPanoramaSession();
  const [reset, resetKey] = useState(0),
    [started, start] = useState(false);
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open) start(true);
      }}
      lang="en"
      className="pi"
      id="compare-support"
    >
      <summary>Compare options for one goal</summary>
      {started && (
        <ImpactPlan
          key={reset}
          role={role}
          others={others}
          story={story}
          austin={austin}
          priorities={priorities}
          tract={tract}
          question={session?.question || ""}
          clear={() => resetKey(reset + 1)}
        />
      )}
    </details>
  );
}
function ImpactPlan({
  role,
  others = [],
  story = "marcus",
  austin,
  priorities = [],
  tract,
  question,
  clear,
}: Props & { question: string; clear: () => void }) {
  const [step, setStep] = useState(0),
    heading = useRef<HTMLHeadingElement>(null);
  const [setting, setSetting] = useState<Setting>(austin ? "austin" : "story");
  const [house, setHouse] = useState(story);
  const [plan, setPlan] = useState(() => fromSetting(setting, story));
  const [roles, setRoles] = useState<CouncilStakeholderId[]>(() =>
    Array.from(new Set([role, ...others])),
  );
  const [lead, setLead] = useState(role);
  const [risks, setRisks] = useState<Barrier[]>([...settings[setting].risks]);
  const [owner, setOwner] = useState(""),
    [due, setDue] = useState(""),
    [history, setHistory] = useState<Stage[]>(["start"]);
  const [evidence, setEvidence] = useState(""),
    [experience, setExperience] = useState(""),
    [concern, setConcern] = useState("");
  const [rows, setRows] = useState(blank),
    [eligible, setEligible] = useState(""),
    [value, setValue] = useState(""),
    [basis, setBasis] = useState("");
  const [notice, setNotice] = useState(""),
    [reviewed, setReviewed] = useState("");
  const setConsent = (yes: boolean) => setReviewed(yes ? JSON.stringify([lines, manager]) : "");
  const [source, setSource] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [choice, setChoice] = useState<Setting>(setting),
    [selectedStory, chooseStory] = useState(story);
  const [notes, setNotes] = useState("");
  // Focus the new heading at commit. A deferred frame can steal focus
  // from someone who has already moved to the first field.
  const previousStep = useRef(step);
  useLayoutEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    heading.current?.focus();
  }, [step]);
  const jump = (i: number) => {
    setStep(i);
    setNotice("");
    setConsent(false);
    if (i === step) heading.current?.focus();
  };
  function change(id: Setting, s: string, q = "") {
    const p = fromSetting(id, s);
    setSetting(id);
    setHouse(s);
    setChoice(id);
    chooseStory(s);
    setAnswers({});
    setPlan({ ...p, goal: q || p.goal });
    setRisks(q ? suggest(q).risks : [...settings[id].risks]);
    setHistory(["start"]);
    setDue("");
    setOwner("");
    setRows(blank());
    setEligible("");
    setValue("");
    setBasis("");
    setExperience("");
    setEvidence("");
    setConcern("");
    setSource("");
    setNotes("");
    setConsent(false);
    setNotice("New example loaded. Review each assumption.");
    setConfirm(false);
  }
  const status = history[history.length - 1];
  const linked = interactions(risks);
  const illustration =
    (setting === "austin" || setting === "learning" || setting === "care") &&
    keys.every(k => plan[k] === settings[setting][k]) ? illustrations[setting] : null;
  const summary = compare(rows, eligible, value);
  const costLines = summary?.map(
    (x) =>
      "Compared with " +
      x.against.toLowerCase() +
      ", Panorama plus staff changes the modeled outcome count by " +
      x.extra +
      " (" +
      x.points.toFixed(1) +
      " percentage points). Incremental cost " +
      usd.format(x.cost) +
      ". " +
      (x.per === null
        ? "No additional outcomes."
        : "Cost per additional outcome " + usd.format(x.per) + ".") +
      (x.net === null
        ? " No monetary benefit entered."
        : " Net value " + usd.format(x.net) + ".") +
      (x.roi === null
        ? " ROI unavailable."
        : " ROI " + x.roi.toFixed(1) + "%."),
  ) ?? [
    "Comparison unavailable. Supply a positive eligible count and four nonnegative costs and whole outcome counts within that population. Leave monetary benefit blank if unknown.",
  ];
  const active = selectSupport(lead);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  function invalidate() {
    setHistory(["start"]);
    setAnswers({});
    setOwner("");
    setDue("");
    setRows(blank());
    setValue("");
    setEligible("");
    setBasis("");
    setNotes("");
    setNotice("Changed goal or outcome. Recheck assumptions, people, barriers and costs. Previous responses and rehearsal cleared.");
  }
  const connection =
    setting === "austin" && austin
      ? [...priorities, tract ? "Tract context only · " + tract : ""]
          .filter(Boolean)
          .join(" · ")
      : "";
  const guidance =
    plan.goal.trim() && plan.goal !== fromSetting(setting, house).goal
      ? suggest(plan.goal)
      : null;
  const restricted = guidance && guidance.route.safety !== "routine";
  const contextChanged =
    !roles.includes(role) || others.some((r) => !roles.includes(r));
  const warning = followupWarning(owner, due);
  const audience = illustration && (setting === "austin" || setting === "learning" || setting === "care")
    ? managerCases[setting] : null;
  const increment = summary?.[1];
  const manager = [
    "Panorama is web software for testing a handoff before buying a new service. One plan records the goal, proposed callback and fallback. This fictional exercise sends no requests.",
    ...(audience ? [audience.mission, audience.why, audience.response, audience.gain, audience.decision, audience.budget] :
      [plan.goal, plan.added, plan.decision, "Name a budget owner and verify the cost of continuing the current process."]),
    "Rehearsal only. No funding, delivery or endorsement is confirmed.",
    "Proposed lead: " + (owner.trim() || "unassigned") + ". Review: " + (due || "unscheduled") + ".",
    "Rehearsal · " + history.map((k) => actions[k]).join(" → "),
    rehearsal[status].text,
    "Outcome definition · " + (plan.measure.trim() || "Agree on a measure before using these figures."),
    "Illustration only. Compare the same staff with and without Panorama.",
    ...(increment ? [
      "Of " + eligible + " people per option, " + rows[1].count + " with staff alone and " + rows[2].count + " with Panorama meet the goal" +
      (audience ? " of " + audience.unit : "") + ".",
      "Change in cost: " + usd.format(increment.cost) + ". " +
      (increment.extra <= 0 ? "No extra successes. Investigate before expanding." :
       increment.cost > 0 && increment.per !== null ? "Break-even value per additional success: " + usd.format(increment.per) + "." :
       "No added cost in this model. Verify workload and service quality."),
      increment.net === null ? "No monetary return estimated." : "Modeled net value: " + usd.format(increment.net) +
        " at " + usd.format(Number(value)) + " per outcome." + (increment.roi === null ? "" : " Incremental ROI " + increment.roi.toFixed(1) + "%."),
      basis || "Value and cost assumptions still need independent verification.",
    ] : ["No complete cost comparison yet. Use Value to test a gain, a loss and an unknown value."]),
    "The local failure rate is unknown. Before a pilot, have finance and frontline staff set cost and time limits. Stop if either is exceeded or access worsens. Keep staff alone if equally effective and cheaper.",
    notes.trim() || "Before scaling, agree on an outcome, a workload limit and a second site that can repeat the test.",
  ];
  const lines = [
    "PANORAMA • DECISION WORKSHEET",
    "Planning assumptions and fictional events only. No referral sent, permission granted, award, clinical action or measured effect.",
    plan.label,
    connection,
    ...keys.map((k) => labels[k] + " " + (plan[k] || "Open question")),
    "Reported experience to check · " + (experience || "Unknown"),
    "Source to verify · " +
      ((source || "Unknown") + " • Context only · " + (plan.source || "None")),
    "Local evidence and limits · " + (evidence || "Unknown"),
    "Perspectives",
    ...roles.map((id) => {
      const { role: r, detail: d } = selectSupport(id);
      return [r.label, decisionPrompt(setting, id, house), answers[id] || "Role and action unconfirmed", r.authority, r.contribution, d.measure].join(" — ");
    }),
    "Possible chains, not predictions",
    ...risks.map((k) => barriers[k].join(" → ")),
    ...linked,
    "Other dependency · " + (concern || "Unknown"),
    warning,
    "Proposed owner · " +
      (owner.trim() || "Unassigned") +
      " • Review by " +
      (due || "Unscheduled"),
    "Rehearsal · " + history.map((k) => actions[k]).join(" → "),
    rehearsal[status].text,
    "Model only · eligible " +
      (eligible || "unknown") +
      " • value per outcome in USD " +
      (value || "unknown") +
      " • assumptions " +
      (basis || "unknown"),
    ...rows.map(
      (r, i) =>
        alternatives[i] +
        " · USD " +
        (r.cost || "unknown") +
        " · outcomes " +
        (r.count || "unknown"),
    ),
    ...costLines,
    "Decision to discuss · " + plan.decision,
    "Next test and stopping rule · " + (notes || "Unspecified"),
    "Review access, subgroup effects, staff burden and sustainability before expansion.",
  ];
  const consent = reviewed === JSON.stringify([lines, manager]);
  function download(short = false) {
    if (!consent || restricted) return;
    const url = URL.createObjectURL(
      new Blob([(short ? manager : lines).join("\n\n")], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = short ? "Panorama-manager.txt" : "Panorama-decision.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  const field = (label: string, v: string, set: (s: string) => void) => (
    <label key={label}>
      {label}
      <textarea
        rows={2}
        maxLength={2400}
        value={v}
        onChange={(e) => {
          set(e.target.value);
          setConsent(false);
        }}
      />
    </label>
  );
  return (
    <div className="pi-body">
      <p>
        Use a fictional or public example. Leave out names, private records and
        contact details. Changes stay in this page until you reset, reload or
        leave. Nothing is submitted.
      </p>
      <div
        className="pi-nav"
        role="group"
        aria-label="Decision worksheet steps"
      >
        {steps.map((s, i) => (
          <button
            type="button"
            key={s}
            aria-current={step === i ? "step" : undefined}
            disabled={Boolean(restricted) && i !== 0}
            onClick={() => jump(i)}
          >
            {i + 1}. {s}
          </button>
        ))}
      </div>
      <h2 tabIndex={-1} ref={heading}>
        {
          [
            "What should change?",
            "Who needs to act?",
            "What else could change?",
            "What happens when help falls through?",
            "What difference could this make?",
            "What can colleagues verify?",
          ][step]
        }
      </h2>
      {setting === "austin" && plan.goal === settings.austin.goal && (step === 0 || step === 3) && (
        <figure className="pi-journey-photo">
          <img
            src={step === 0 ? "/austin/media/family" : "/austin/media/coordination"}
            alt={step === 0
              ? "A mother and daughter prepare for the day at their kitchen table."
              : "A neighborhood navigator reviews a plan with a mother and daughter."}
            width={1200}
            height={675}
            loading="lazy"
          />
          <figcaption>
            Fictional illustration · {step === 0
              ? "Maya needs a plan that works for both her shift and Lucy’s pickup."
              : "Who will check back with Maya if the first arrangement falls through?"}
          </figcaption>
        </figure>
      )}
      {step > 0 && (
        <p className="pi-goal">
          {plan.goal || "No goal entered yet. Return to Goal."}
        </p>
      )}
      {connection && (
        <p>
          {connection} · Geographic context cannot establish individual need.
        </p>
      )}
      {contextChanged && (
        <p>
          The worksheet keeps its original selection.{" "}
          <button
            type="button"
            onClick={() => {
              setLead(role);
              setRoles(Array.from(new Set([role, ...others, ...roles])));
              setNotice(
                "Perspective added. Change the household under Goal if needed.",
              );
            }}
          >
            Include current perspective
          </button>
        </p>
      )}
      <p role="status">{notice}</p>
      {step === 0 && (
        <>
          {story !== house && !austin && (
            <p>
              The household above has changed. To keep your work, leave this
              worksheet as it is, or select the new household and reload the
              example.
            </p>
          )}
          <div className="pi-grid">
            <label>
              Choose a starting point
              <select
                value={choice}
                onChange={(e) => setChoice(e.target.value as Setting)}
              >
                {(Object.keys(settings) as Setting[]).map((k) => (
                  <option key={k} value={k}>
                    {settings[k].label}
                  </option>
                ))}
              </select>
            </label>
            {choice === "story" && (
              <label>
                Fictional household
                <select
                  value={selectedStory}
                  onChange={(e) => chooseStory(e.target.value)}
                >
                  {COUNCIL_JOURNEYS.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p>Loading a different example replaces this worksheet’s entries.</p>
          <button type="button" onClick={() => change(choice, selectedStory)}>
            Load selected example
          </button>
          {question.trim() && (
            <button
              type="button"
              onClick={() => change("custom", story, question)}
            >
              Replace with my public question
            </button>
          )}
          <h3>{plan.label}</h3>
          <p>Editing the goal clears role responses, owner, rehearsal and cost estimates.</p>
          {field(labels.goal, plan.goal, (v) => { invalidate(); setPlan({ ...plan, goal: v }); })}
          {restricted ? (
            <p role="alert">
              {guidance.route.message} Use the public help path for immediate
              concerns. This worksheet cannot provide care.
            </p>
          ) : (
            <>
              {guidance && (
                <div>
                  {guidance.route.need?<NextStep key={plan.goal} need={guidance.route.need}/>:<p>{guidance.route.reason}</p>}
                  <button
                    type="button"
                    onClick={() => {
                      setRisks(
                        Array.from(new Set([...risks, ...guidance.risks])),
                      );
                      setNotice(
                        guidance.risks.length
                          ? "Suggested barriers added for review."
                          : "No specific pattern found. Choose barriers manually.",
                      );
                    }}
                  >
                    Suggest barriers from my goal
                  </button>
                </div>
              )}
              {field(labels.asset, plan.asset, (v) =>
                setPlan({ ...plan, asset: v }),
              )}
              {field(
                "What does the person actually experience? Mark assumptions.",
                experience,
                setExperience,
              )}
              <p>{plan.decision}</p>
              {plan.source && (
                <a href={plan.source} target="_blank" rel="noreferrer">
                  {plan.evidence} (new tab)
                </a>
              )}
              {field("Local source, date and scope", source, setSource)}
              {field(
                "What does the evidence support? What is still unknown?",
                evidence,
                setEvidence,
              )}
            </>
          )}
        </>
      )}
      {step === 1 && (
        <>
          <label>
            View the same goal as
            <select
              value={lead}
              onChange={(e) => {
                const v = e.target.value as CouncilStakeholderId;
                setLead(v);
                setRoles(Array.from(new Set([...roles, v])));
              }}
            >
              {PANORAMA_STAKEHOLDERS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <p aria-live="polite">
            {decisionPrompt(setting, lead, house)}
          </p>
          <p>Include this role only if relevant and wanted. You can record why a role should stay out.</p>
          {field("What does this person or team need, what can they do, and how will they know it helped?", answers[lead] || "", (v) => setAnswers({ ...answers, [lead]: v }))}
          <p>{active.role.contribution}</p>
          <p>
            <strong>Decision boundary</strong> — {active.role.authority}
          </p>
          <p>
            <strong>Existing systems</strong> — {active.role.systems}
          </p>
          <p>
            <strong>Check progress</strong> — {active.detail.measure}
          </p>
          <h3>People in this comparison</h3>
          {roles.map((id) => {
            const r = selectSupport(id).role;
            return (
              <p key={id}>
                <strong>{r.label}</strong> — {r.usefulOutput}{" "}
                {id !== lead && (
                  <button
                    type="button"
                    onClick={() => {
                      setRoles(roles.filter((v) => v !== id));
                      setAnswers({ ...answers, [id]: "" });
                    }}
                  >
                    Remove {r.label}
                  </button>
                )}
              </p>
            );
          })}
          <p>
            These are perspectives, not permissions. No information is sent to
            these tools. Links open in a new tab.
          </p>
          <ul>
            {active.tools.map((c) => (
              <li key={c.id}>
                <a href={c.href} target="_blank" rel="noreferrer">
                  {c.title}
                </a>{" "}
                · {c.status === "pending" ? "Sign-in required" : c.status} ·{" "}
                {c.blurb}
              </li>
            ))}
          </ul>
          <a href={plan.tool} target="_blank" rel="noreferrer">
            {plan.link} (new tab)
          </a>
        </>
      )}
      {step === 2 && (
        <>
          <fieldset>
            <legend>Select overlapping barriers to investigate</legend>
            {(Object.keys(barriers) as Barrier[]).map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={risks.includes(k)}
                  onChange={() =>
                    setRisks(
                      risks.includes(k)
                        ? risks.filter((r) => r !== k)
                        : [...risks, k],
                    )
                  }
                />{" "}
                {barriers[k][0]}
              </label>
            ))}
          </fieldset>
          <p role="status">
            {risks.length} selected · {linked.length} possible interactions.
            These are hypotheses.
          </p>
          {linked.map((x) => (
            <p className="pi-goal" key={x}>
              {x}
            </p>
          ))}
          {risks.map((k) => {
            const [name, first, second, third, watch, act] = barriers[k];
            return (
              <article key={k}>
                <h3>{name}</h3>
                <ol>
                  {[first, second, third].map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ol>
                <p>
                  <strong>Watch for</strong> — {watch}
                </p>
                <p>{act}</p>
              </article>
            );
          })}
          {field(
            "Other cause, downstream effect, warning sign and response",
            concern,
            setConcern,
          )}
        </>
      )}
      {step === 3 && (
        <>
          {(["usual", "staff", "added"] as const).map((k) =>
            field(labels[k], plan[k], (v) => setPlan({ ...plan, [k]: v })),
          )}
          <div className="pi-grid">
            <label>
              Proposed responsible role
              <input
                value={owner}
                maxLength={100}
                onChange={(e) => setOwner(e.target.value)}
              />
            </label>
            <label>
              Review date (no automatic reminder)
              <input
                type="date"
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </label>
          </div>
          <div role="status">
            {warning && <p className="pi-goal"><strong>{warning}</strong></p>}
          </div>
          {audience && (
            <figure style={{margin:"1rem 0"}}>
              <img src={setting === "care" ? "/panorama/decisions/care.svg" : setting === "learning" ? "/panorama/decisions/learning.svg" : "/panorama/decisions/austin.svg"} alt={audience.why + " " + audience.response}
                style={{display:"block",width:"100%",maxWidth:"29rem",height:"auto",margin:"auto"}} />
              <figcaption>One possible path. {audience.response}</figcaption>
            </figure>
          )}
          <h3>Rehearse a handoff</h3>
          <p>Fictional sequence. No partner is contacted or monitored.</p>
          <p>{history.map((k) => actions[k]).join(" → ")}</p>
          <p className="pi-goal" role="status">
            {rehearsal[status].text}
          </p>
          {rehearsal[status].next.map((v) => (
            <button
              type="button"
              key={v}
              onClick={() => setHistory((h) => advance(h, v))}
            >
              {actions[v]}
            </button>
          ))}
          <button type="button" onClick={() => setHistory(["start"])}>
            Restart rehearsal
          </button>
        </>
      )}
      {step === 4 && (
        <>
          <p>Changing the outcome clears the cost comparison.</p>
          {field(labels.measure, plan.measure, (v) => {
            setRows(blank());
            setValue("");
            setEligible("");
            setBasis("");
            setPlan({ ...plan, measure: v });
          })}
          <p>
            Use the same eligible group, time window and outcome for every row.
            Count at most one outcome per person. Include setup, staff, support
            and technology costs. Empty means unknown.
          </p>
          {illustration && (
            <div>
              <p>Fictional comparison. {illustration.note} Compare the same staff with and without Panorama.</p>
              <button type="button"
                disabled={Boolean(eligible || value || basis || rows.some(r => r.count || r.cost))}
                onClick={() => {
                  setEligible(illustration.people);
                  setRows(illustration.costs.map((cost, i) => ({
                    cost: String(cost), count: String(illustration.counts[i]),
                  })));
                  setValue(illustration.unit);
                  setBasis("Fictional inputs only. " + illustration.note);
                  setConsent(false);
                }}>Load fictional costs and outcomes</button>
              <p>Use an empty comparison to load the example. Change the assumed value or clear it to see what the numbers support.</p>
            </div>
          )}
          <label>
            Eligible people
            <input
              inputMode="numeric"
              value={eligible}
              onChange={(e) => setEligible(e.target.value)}
            />
          </label>
          {rows.map((r, i) => (
            <fieldset key={i}>
              <legend>{alternatives[i]}</legend>
              <div className="pi-grid">
                {(["cost", "count"] as const).map((k) => (
                  <label key={k}>
                    {k === "cost"
                      ? "Total cost (USD)"
                      : "People achieving outcome"}
                    <input
                      inputMode={k === "cost" ? "decimal" : "numeric"}
                      value={r[k]}
                      onChange={(e) =>
                        setRows(
                          rows.map((v, j) =>
                            i === j ? { ...v, [k]: e.target.value } : v,
                          ),
                        )
                      }
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <label>
            Optional monetary value per additional outcome (USD)
            <input
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
          {field(
            "Assumptions, including who realizes the benefit and why",
            basis,
            setBasis,
          )}
          <h3>Model only · no measured return</h3>
          {costLines.map((l) => (
            <p key={l}>{l}</p>
          ))}
          <p>
            Net value equals added outcomes times unit value less incremental
            cost. ROI uses positive incremental cost as denominator. Exclude
            double counting. Time freed is not necessarily cash saved.
          </p>
          <details>
            <summary>Could the average hide harm?</summary>
            <p>
              Synthetic groups of 100 start at 50% each. One reaches 80% and one
              falls to 40%. Overall change is {equity.overallChange} percentage
              points. {equity.issues[0]}
            </p>
          </details>
          <a
            href="/research-program/evidence-action"
            target="_blank"
            rel="noreferrer"
          >
            Check comparison design with the research tools (new tab)
          </a>
        </>
      )}
      {step === 5 && (
        <>
          <section aria-label="Manager briefing">
            <h3>What should we do differently?</h3>
            {manager.map((line,i) => <p key={i}>{line}</p>)}
            <p>Could a colleague explain the benefit, cost and reason to stop without you?</p>
          </section>
          {warning && <p className="pi-goal"><strong>{warning}</strong></p>}
          {field(
            "What will you test, when will you stop and who can challenge the result?",
            notes,
            setNotes,
          )}
          <p>
            Check the exact text before downloading. Remove sensitive or
            identifying material. No file is shared automatically.
          </p>
          <h3>Full worksheet</h3>
          <div className="pi-record">
            {lines.filter(Boolean).map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </div>
          <label>
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />{" "}
            I reviewed this text for local download.
          </label>
          <button type="button" disabled={!consent} onClick={() => download()}>
            Download decision worksheet
          </button>
          <button type="button" disabled={!consent || Boolean(restricted)} onClick={() => download(true)}>
            Download manager brief
          </button>
          <JourneyVisual
            goal={plan.goal}
            steps={history.map((k) => actions[k])}
            values={summary
              ? rows.map((r, i) => ({ label: alternatives[i], count: Number(r.count) }))
              : []}
            eligible={Number(eligible)}
            exportAllowed={consent && !restricted}
          />
        </>
      )}
      <div className="pi-controls">
        {step > 0 && (
          <button type="button" onClick={() => jump(step - 1)}>
            Previous step
          </button>
        )}
        {step < 5 && (
          <button
            type="button"
            className="pi-next"
            disabled={Boolean(restricted)}
            onClick={() => jump(step + 1)}
          >
            Continue to {steps[step + 1]}
          </button>
        )}
        <button type="button" onClick={() => setConfirm(!confirm)}>
          Reset worksheet
        </button>
        {confirm && (
          <button type="button" onClick={clear}>
            Discard worksheet entries
          </button>
        )}
      </div>
    </div>
  );
}
