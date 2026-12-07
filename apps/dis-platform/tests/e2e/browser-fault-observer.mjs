// Test observation only. No page error, rejection or provider request is stopped.
// WebKit can report a handled document-replacement cancellation as a native
// JavaScript-source console diagnostic (microsoft/playwright#43120).
const PUBLIC_ORIGIN = "https://www.dynamicintel.io";
// Public instance identifier observed in the original failing CI request paths.
const PROTECT_INSTANCE = "ins_3LMX7aogSHeaTtYQuRpc3VOo7Yj";
const PROBE_PORTS = new Set(["8443", "18443", "2082", "992"]);

function reviewedClerkDestination(raw, transport) {
  let url;
  try { url = new URL(raw); } catch { return false; }
  if (url.protocol !== "https:" || url.username || url.password || url.hash) return false;
  if (/^[a-z0-9-]{1,63}\.client\.protect\.clerk\.com$/.test(url.hostname)) {
    if (url.search) return false;
    if (PROBE_PORTS.has(url.port) && url.pathname === `/${PROTECT_INSTANCE}/probe`) return true;
    // The final 06aa257f live ledger also observed a native Fetch cancellation
    // for Clerk's challenge-specific probe. Require its default HTTPS port and
    // bind the path identifier to the exact host label; no other Clerk traffic
    // (or request failure outside the observed replacement lifecycle) qualifies.
    const challenge = /^([a-z0-9-]{1,61})-p\.client\.protect\.clerk\.com$/.exec(url.hostname);
    return transport === "Fetch API" && !url.port && Boolean(challenge) &&
      url.pathname === `/${PROTECT_INSTANCE}/c/${challenge?.[1]}/probe`;
  }
  if (url.origin !== "https://clerk.dynamicintel.io" || url.pathname !== "/v1/client") return false;
  const rules = {
    __clerk_api_version: /^\d{4}-\d{2}-\d{2}$/,
    _clerk_js_version: /^\d+\.\d+\.\d+$/,
    _clerk_retry_attempt: /^[0-9]{1,2}$/,
  };
  const seen = new Set();
  for (const [key, value] of url.searchParams) {
    if (!Object.hasOwn(rules, key) || seen.has(key) || !rules[key].test(value)) return false;
    seen.add(key);
  }
  return seen.has("__clerk_api_version") && seen.has("_clerk_js_version");
}

function isObservedNavigationDiagnostic(engine, error, navigation, documents) {
  if (engine !== "webkit" || !navigation?.completed || !navigation.previousDocumentId ||
      navigation.finalOrigin !== PUBLIC_ORIGIN || navigation.previousOrigin !== PUBLIC_ORIGIN ||
      navigation.documentId === navigation.previousDocumentId ||
      documents.get(navigation.documentId)?.origin !== PUBLIC_ORIGIN ||
      documents.get(navigation.previousDocumentId)?.origin !== PUBLIC_ORIGIN) return false;
  // Require actual lifecycle observations from the departing main document,
  // not merely a nearby page.goto call or a matching message substring.
  if (!(navigation.started < navigation.beforeUnload && navigation.beforeUnload < error.sequence &&
        error.sequence < navigation.pageHide && navigation.pageHide < navigation.ended)) return false;
  const firstLine = error.stack.split(/\r?\n/, 1)[0];
  const native = /^(XMLHttpRequest|Fetch API) cannot load (https:\/\/\S+) due to access control checks\.$/.exec(firstLine);
  if (!native || error.name !== `${native[1]} cannot load https` ||
      firstLine !== `${error.name}:/${error.message}`) return false;
  return reviewedClerkDestination(native[2], native[1]);
}

export function createBrowserFaultLedger({ engine }) {
  const documents = new Map(), navigations = [], pageErrors = [], domFaults = [], events = [], instrumentationFailures = [];
  let sequence = 0, currentDocument, activeNavigation;
  const next = () => ++sequence;
  function observeDocument(event, mainFrame = true) {
    const record = { ...event, mainFrame, sequence: next() };
    events.push(record);
    if (event.kind === "error" || event.kind === "unhandledrejection") domFaults.push(record);
    if (!mainFrame) return;
    if (event.kind === "document") {
      if (typeof event.documentId !== "string" || !event.documentId || typeof event.origin !== "string") {
        instrumentationFailures.push("Main-document observation is malformed"); return;
      }
      documents.set(event.documentId, record); currentDocument = record;
    }
    if (activeNavigation && event.documentId === activeNavigation.previousDocumentId) {
      if (event.kind === "beforeunload") activeNavigation.beforeUnload ??= record.sequence;
      if (event.kind === "pagehide") activeNavigation.pageHide ??= record.sequence;
    }
  }
  function observePageError(error) {
    pageErrors.push({ name: String(error.name ?? ""), message: String(error.message ?? ""),
      stack: String(error.stack ?? ""), sequence: next(), navigationId: activeNavigation?.id ?? null });
  }
  function beginNavigation(url) {
    if (activeNavigation) throw new Error("Overlapping navigation cannot be classified");
    activeNavigation = { id: navigations.length + 1, url, started: next(), previousDocumentId: currentDocument?.documentId ?? null,
      previousOrigin: currentDocument?.origin ?? null, beforeUnload: null, pageHide: null, completed: false };
    navigations.push(activeNavigation); return activeNavigation.id;
  }
  function endNavigation(id, result) {
    if (!activeNavigation || activeNavigation.id !== id) throw new Error("Navigation observation does not match its start");
    const nav = activeNavigation;
    Object.assign(nav, { ...result, ended: next() });
    nav.completed = Boolean(result.status >= 200 && result.status < 400 && result.documentId && documents.has(result.documentId));
    if (result.status >= 200 && result.status < 400 && !nav.completed) instrumentationFailures.push("Destination lacks an installed main-document observer");
    activeNavigation = null;
  }
  function report() {
    const observed = pageErrors.map(error => ({ ...error, classification:
      isObservedNavigationDiagnostic(engine, error, navigations.find(nav => nav.id === error.navigationId), documents)
        ? "WEBKIT_NAVIGATION_LOADER_DIAGNOSTIC" : "UNRECOGNIZED_PAGE_ERROR" }));
    const failures = [...instrumentationFailures];
    if (!documents.size) failures.push("No main-document error observer was witnessed");
    if (activeNavigation) failures.push("A navigation observation has not completed");
    return { schemaVersion: 1, engine, documents: [...documents.values()], navigations: structuredClone(navigations),
      events: structuredClone(events), pageErrors: observed, domFaults: structuredClone(domFaults), instrumentationFailures: failures,
      fatalErrors: [...failures.map(message => ({ kind: "INSTRUMENTATION_FAILURE", message })),
        ...domFaults.map(error => ({ ...error, eventKind: error.kind, kind: "DOM_FAULT" })),
        ...observed.filter(error => error.classification === "UNRECOGNIZED_PAGE_ERROR")],
      diagnosticCount: observed.filter(error => error.classification === "WEBKIT_NAVIGATION_LOADER_DIAGNOSTIC").length };
  }
  return { observeDocument, observePageError, beginNavigation, endNavigation, report };
}

// Await the end of page activity before freezing the one report that is both
// retained and judged. A failed close cannot establish a complete boundary.
export async function finalizeBrowserFaultObservation(context, faults) {
  let closeFailure;
  try { await context.close(); } catch (error) {
    closeFailure = { kind: "OBSERVATION_CLOSE_FAILURE", name: String(error?.name ?? ""),
      message: String(error?.message ?? error), stack: String(error?.stack ?? "") };
  }
  const report = faults.report();
  if (closeFailure) {
    report.instrumentationFailures.push("Browser context did not close successfully");
    report.fatalErrors.push(closeFailure);
  }
  return report;
}

export async function installBrowserFaultObserver(context, page, { engine }) {
  const ledger = createBrowserFaultLedger({ engine });
  await context.exposeBinding("__disRecordBrowserFault", ({ frame }, event) => ledger.observeDocument(event, frame === page.mainFrame()));
  await context.addInitScript(() => {
    const documentId = `${performance.timeOrigin}:${Math.random().toString(36).slice(2)}`;
    Object.defineProperty(window, "__disBrowserFaultObservation", { value: Object.freeze({ documentId }), configurable: false });
    function record(kind, extra = {}) {
      // A closing context can reject this observation-only binding. The catch
      // belongs to the observer; application events keep their normal behavior.
      try { void window.__disRecordBrowserFault({ kind, documentId, origin: location.origin, ...extra }).catch(() => {}); } catch {}
    }
    record("document");
    addEventListener("beforeunload", () => record("beforeunload"));
    addEventListener("pagehide", () => record("pagehide"));
    addEventListener("error", event => record("error", { message: event.message ?? "", filename: event.filename ?? "",
      line: event.lineno ?? null, column: event.colno ?? null, stack: event.error?.stack ?? "" }));
    addEventListener("unhandledrejection", event => record("unhandledrejection", {
      message: String(event.reason?.message ?? event.reason ?? ""), stack: event.reason?.stack ?? "" }));
  });
  page.on("pageerror", ledger.observePageError);
  return { report: ledger.report, async navigate(url, options) {
    const id = ledger.beginNavigation(url);
    let result = {};
    try {
      const response = await page.goto(url, options);
      const observation = await page.evaluate(() => ({ documentId: window.__disBrowserFaultObservation?.documentId, finalOrigin: location.origin }));
      result = { ...observation, status: response?.status() ?? 0 }; return response;
    } finally { ledger.endNavigation(id, result); }
  } };
}
