"use client";

import { useEffect, useRef, useState } from "react";

type Story = { title: string; href: string; date: string; source: string };
type Props = {
  items: Story[];
  checkedAt: string;
  refresh: () => Promise<void>;
  loading: boolean;
};

const storageKey = "panorama.public-news-categories.v1";
const topics = [
  {
    id: "science",
    label: "Research announcements",
    test: /\b(stud(y|ies)|trials?|research(ers?)?|scientists?|findings?|survey)\b/i,
  },
  {
    id: "safety",
    label: "Product safety",
    test: /\b(recall(s|ed)?|alerts?|warn(s|ing)?|safety|remov(es|al)|correction)\b/i,
  },
  {
    id: "access",
    label: "Access and delivery of services",
    test: /\b(access|community|equity|rural|workforce|services|disparities|outreach)\b/i,
  },
  {
    id: "innovation",
    label: "Technology and tools",
    test: /\b(technology|devices?|tools?|digital|artificial intelligence|AI|software|systems?)\b/i,
  },
];
type Review = { story: Story; read: boolean; removed: boolean };
const keyOf = (s: Story) => s.href + "|" + s.date + "|" + s.title;
const reasons = (s: Story, ids: string[]) =>
  topics.filter((t) => ids.includes(t.id) && t.test.test(s.title));
const defaults = { ids: [] as string[], paused: false };

function loadPreference() {
  const value = localStorage.getItem(storageKey);
  if (!value) return defaults;
  const data = JSON.parse(value);
  if (typeof data?.paused !== "boolean" || !Array.isArray(data.ids))
    return defaults;
  return {
    paused: data.paused as boolean,
    ids: topics.filter((t) => data.ids.includes(t.id)).map((t) => t.id),
  };
}

export default function EvidenceWatch({
  items,
  checkedAt,
  refresh,
  loading,
}: Props) {
  const [saved, setSaved] = useState(defaults);
  const [draft, setDraft] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [tasks, setTasks] = useState<Review[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [createTasks, setCreateTasks] = useState(false);
  const opened = useRef(false);
  const savedAny = saved.ids.length > 0;
  const active = savedAny && !saved.paused;
  const matches = items.filter((s) => reasons(s, saved.ids).length > 0);
  const changed =
    [...draft].sort().join(",") !== [...saved.ids].sort().join(",");

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    try {
      const found = loadPreference();
      setSaved(found);
      setDraft(found.ids);
      if (found.ids.length && !found.paused && !loading && !checkedAt)
        void refresh();
    } catch {
      setError(
        "Could not read preferences. Check updates manually or clear this site’s storage.",
      );
    }
    setReady(true);
  }, [refresh, checkedAt, loading]);

  function record(text: string) {
    const line = new Date().toLocaleTimeString() + " · " + text;
    setHistory((old) => [line, ...old].slice(0, 40));
  }
  function save(next: typeof defaults) {
    try {
      if (next.ids.length)
        localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
      setError("");
    } catch {
      setError(
        "The change could not be saved. To remove old preferences, clear this site’s storage in your browser.",
      );
      return;
    }
    setSaved(next);
    setDraft(next.ids);
    setCreateTasks(false);
    if (!next.ids.length) {
      setTasks([]);
      setHistory([]);
    } else if (next.paused) record("Watch paused");
    else {
      record(
        "Watch enabled for " +
          topics
            .filter((t) => next.ids.includes(t.id))
            .map((t) => t.label)
            .join(", "),
      );
      if (!loading && !checkedAt) void refresh();
    }
  }

  useEffect(() => {
    if (!active || !createTasks || !checkedAt) return;
    const fresh = items.filter(
      (s) =>
        reasons(s, saved.ids).length &&
        !tasks.some((t) => keyOf(t.story) === keyOf(s)),
    );
    if (!fresh.length) return;
    // Use a functional update so an interrupted render cannot duplicate tasks.
    setTasks((previous) => [
      ...fresh
        .filter((s) => !previous.some((t) => keyOf(t.story) === keyOf(s)))
        .map((story) => ({ story, read: false, removed: false })),
      ...previous,
    ]);
    record(
      "Added " +
        fresh.length +
        " review task(s) from the update checked at " +
        checkedAt,
    );
  }, [active, checkedAt, createTasks, items, saved.ids, tasks]);

  function change(
    task: Review,
    update: Partial<Pick<Review, "read" | "removed">>,
    action: string,
  ) {
    setTasks((list) => list.map((t) => (t === task ? { ...t, ...update } : t)));
    record(action + " · " + task.story.title);
  }

  return (
    <details>
      <summary>
        {active
          ? "Watching public topics"
          : savedAny
            ? "Public topic watch paused"
            : "Search only · optional topic watch"}
        {active && checkedAt
          ? " · " + matches.length + " matching headlines"
          : ""}
        {tasks.length > 0 &&
          " · " +
            tasks.filter((t) => !t.removed && !t.read).length +
            " unread tasks"}
      </summary>
      <p>
        Search works without a watch. Saving enables a check when you open
        Sources &amp; updates. Use Check recent updates to refresh. No
        background monitoring, notifications or messages.
      </p>
      <p>
        Only category choices and pause status are saved in this browser. Other
        people using this browser could see them. Your questions and notes are
        never saved by this watch. No topic is sent to publishers.
      </p>
      <p>
        Matches use English headline keywords in the available NIH and FDA
        releases. A missing match cannot rule out an update. Review the source
        before acting.
      </p>
      {topics.map((t) => (
        <label key={t.id}>
          <input
            type="checkbox"
            disabled={!ready}
            checked={draft.includes(t.id)}
            onChange={(e) =>
              setDraft(
                e.target.checked
                  ? [...draft, t.id]
                  : draft.filter((id) => id !== t.id),
              )
            }
          />{" "}
          {t.label}
        </label>
      ))}
      <button
        type="button"
        disabled={!ready || !draft.length || !changed}
        onClick={() => save({ ids: draft, paused: false })}
      >
        Save on this device and watch
      </button>
      {savedAny && (
        <button
          type="button"
          onClick={() => save({ ...saved, paused: !saved.paused })}
        >
          {saved.paused ? "Resume saved watch" : "Pause watch"}
        </button>
      )}
      {(savedAny || error) && (
        <button type="button" onClick={() => save(defaults)}>
          Forget watch and clear tasks
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {changed && (
        <p>
          Unsaved choices have no effect. Select at least one category to save.
          Use Forget to clear all.
        </p>
      )}
      <p role="status">
        {active
          ? "Watching " +
            topics
              .filter((t) => saved.ids.includes(t.id))
              .map((t) => t.label)
              .join(", ")
          : savedAny
            ? "Paused. You can still search and check manually."
            : "Search only. No watch is active."}
      </p>
      {active && (
        <>
          {checkedAt && (
            <p>
              {matches.length} matches from the check at {checkedAt}.
            </p>
          )}
          {matches.map((s) => (
            <p key={keyOf(s)}>
              <a href={s.href} target="_blank" rel="noopener noreferrer">
                {s.title}
              </a>
              {" · "}
              {s.source} · {s.date} ·{" "}
              {reasons(s, saved.ids)
                .map((t) => t.label)
                .join(", ")}
            </p>
          ))}
          <label>
            <input
              type="checkbox"
              checked={createTasks}
              onChange={(e) => {
                setCreateTasks(e.target.checked);
                record(
                  e.target.checked
                    ? "Task creation enabled"
                    : "Task creation stopped",
                );
              }}
            />{" "}
            Create local review tasks for current matches and refreshes while
            this panel is open
          </label>
        </>
      )}
      <p>
        Tasks and the last 40 changes stay in memory until you close Sources
        &amp; updates. Pausing or changing topics stops new tasks and keeps
        existing ones. Marking a headline read only records your review here.
      </p>
      {tasks.map((t) => (
        <div key={keyOf(t.story)}>
          <strong>{t.removed ? "Removed" : t.read ? "Read" : "Unread"}</strong>
          {" · "}
          <a href={t.story.href} target="_blank" rel="noopener noreferrer">
            {t.story.title}
          </a>
          {" · "}
          {t.story.source} · {t.story.date}
          <div>
            {!t.removed && (
              <button
                type="button"
                onClick={() =>
                  change(
                    t,
                    { read: !t.read },
                    t.read ? "Marked unread" : "Marked read",
                  )
                }
              >
                {t.read ? "Mark unread" : "Mark read"}
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                change(
                  t,
                  { removed: !t.removed },
                  t.removed ? "Restored" : "Removed",
                )
              }
            >
              {t.removed ? "Undo removal" : "Remove task"}
            </button>
          </div>
        </div>
      ))}
      {!!history.length && (
        <details>
          <summary>Review history</summary>
          <ol>
            {history.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
        </details>
      )}
    </details>
  );
}
