"use client";
import { useId, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import "./journey-visual.css";

type Value = { label: string; count: number };
type Props = {
  goal: string;
  steps: string[];
  values?: Value[];
  eligible?: number;
  exportAllowed?: boolean;
};

// Mermaid is a separate language. Keep only plain label text, never markup,
// directives, quotes, control characters or user-defined node identifiers.
export function journeySource(goal: string, steps: string[]) {
  const nodes = [goal, ...steps].map((s, i) => {
    const plain = s
      .normalize("NFKC")
      .replace(/[^\p{L}\p{M}\p{N} .,?!’'-]/gu, " ")
      .replace(/ +/g, " ")
      .trim();
    const prefix = i === 0 ? "Goal" : "Step " + i;
    return "  N" + i + '["' + prefix + " · " + (plain || "Unspecified") + '"]';
  });
  const links = steps.map((_, i) => "  N" + i + " --> N" + (i + 1));
  return ["flowchart TD", ...nodes, ...links, ""].join("\n");
}

export default function JourneyVisual({
  goal,
  steps,
  values = [],
  eligible = 0,
  exportAllowed = true,
}: Props) {
  const id = useId();
  const [target, setTarget] = useState<number | null>(null);
  const [printing, setPrinting] = useState(false);
  const [notice, setNotice] = useState("");
  const valid =
    Number.isSafeInteger(eligible) &&
    eligible > 0 &&
    values.length > 0 &&
    values.every(
      ({ count }) =>
        Number.isSafeInteger(count) && count >= 0 && count <= eligible,
    );
  const threshold = Math.min(eligible, target ?? Math.ceil(eligible / 2));
  const source = journeySource(goal, steps);

  async function copy() {
    if (!exportAllowed) return;
    try {
      await navigator.clipboard.writeText(source);
      setNotice("Journey source copied.");
    } catch {
      setNotice(
        "Clipboard unavailable. Select the text in the source box to copy it manually.",
      );
    }
  }

  function save() {
    if (!exportAllowed) return;
    try {
      const url = URL.createObjectURL(
        new Blob([source], { type: "text/plain;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "Panorama-journey.mmd";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setNotice("Download unavailable. Copy the journey source manually.");
    }
  }

  function printPoster() {
    if (!exportAllowed) return;
    flushSync(() => setPrinting(true));
    try {
      document.body.classList.add("jv-printing");
      window.print();
    } catch {
      setNotice("Printing is unavailable in this browser.");
    } finally {
      document.body.classList.remove("jv-printing");
      setPrinting(false);
    }
  }

  const poster = (
    <div className="jv-poster">
      <p className="jv-kicker">Panorama · planning exercise</p>
      <h3>What we want to achieve</h3>
      <p className="jv-goal">
        <bdi>{goal.trim() || "Goal still open"}</bdi>
      </p>
      <h4>Journey in order</h4>
      {steps.length ? (
        <ol className="jv-flow">
          {steps.map((step, i) => (
            <li key={i}>
              <bdi>{step.trim() || "Unspecified step"}</bdi>
              {i < steps.length - 1 && <span aria-hidden="true">↓</span>}
            </li>
          ))}
        </ol>
      ) : (
        <p>No steps modeled yet.</p>
      )}
      {valid ? (
        <figure>
          <figcaption>
            People reaching the outcome among {eligible} eligible
          </figcaption>
          <p>
            Illustrative target of {threshold} people. Bar length shows the
            modeled count.
          </p>
          {values.map(({ label, count }, i) => (
            <div className="jv-row" key={i}>
              <strong>
                <bdi>{label}</bdi>
              </strong>
              <meter aria-hidden="true" min={0} max={eligible} value={count} />
              <span>
                {count} of {eligible} ·{" "}
                {count === threshold
                  ? "at target"
                  : Math.abs(count - threshold) +
                    (count < threshold ? " below target" : " above target")}
              </span>
            </div>
          ))}
        </figure>
      ) : (
        <p>
          Enter an eligible group and valid outcome counts under Value to
          compare options.
        </p>
      )}
      <p>
        These are assumptions and simulated steps. Confirm actual service and
        benefit separately.
      </p>
    </div>
  );

  return (
    <section
      className="journey-visual"
      aria-label="Journey and outcome comparison"
    >
      {poster}
      {valid && (
        <div>
          <label htmlFor={id}>Explore a minimum outcome target</label>
          <input
            id={id}
            type="range"
            min={0}
            max={eligible}
            step={1}
            value={threshold}
            aria-valuetext={threshold + " of " + eligible + " people"}
            onChange={(e) => setTarget(Number(e.target.value))}
          />
          <p aria-live="polite">
            {values.filter((v) => v.count >= threshold).length} of{" "}
            {values.length} options reach {threshold} people or more. Moving the
            target leaves the estimates unchanged.
          </p>
        </div>
      )}
      <p>
        Review the goal and steps for private information before printing or
        sharing.
      </p>
      {!exportAllowed && <p>Complete the worksheet review to enable export.</p>}
      <button type="button" disabled={!exportAllowed} onClick={printPoster}>
        Print journey poster
      </button>
      <details>
        <summary>Mermaid diagram source</summary>
        <p>
          Only the goal and ordered steps are included. Formatting and special
          symbols are simplified. Check the wording before reuse.
        </p>
        <label>
          Diagram text
          <textarea readOnly rows={7} value={source} />
        </label>
        <button type="button" disabled={!exportAllowed} onClick={copy}>
          Copy diagram source
        </button>
        <button type="button" disabled={!exportAllowed} onClick={save}>
          Download Mermaid file
        </button>
        <p role="status">{notice}</p>
      </details>
      {printing &&
        createPortal(
          <div className="journey-visual jv-print" aria-hidden="true">
            {poster}
          </div>,
          document.body,
        )}
    </section>
  );
}
