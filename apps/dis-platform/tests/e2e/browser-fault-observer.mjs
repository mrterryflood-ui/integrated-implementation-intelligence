// Test observation only. No page error, rejection or provider request is stopped.
// WebKit can report a handled document-replacement cancellation as a native
// JavaScript-source console diagnostic (microsoft/playwright#43120).
const PUBLIC_ORIGIN = "https://www.dynamicintel.io";
// Public instance identifier observed in the original failing CI request paths.
const PROTECT_INSTANCE = "ins_3LMX7aogSHeaTtYQuRpc3VOo7Yj";
const PROBE_PORTS = new Set(["8443", "18443", "2082", "992"]);

// Observe only public, same-service Next JavaScript assets. Never retain query
// values, request headers, cookies, response bodies, or user navigation data.
/** @param {string} raw @param {string} resourceType @param {string|null} [loopbackOrigin] */
export function publicChunkAsset(raw, resourceType, loopbackOrigin = null) {
  if (resourceType !== "script") return null;
  // Reapply the existing exact loopback rule for standalone callers as well.
  if(loopbackOrigin!==null) {
    try { candidateOrigin(loopbackOrigin); } catch { return null; }
  }
  let url;
  try { url = new URL(raw); } catch { return null; }
  if (url.username || url.password || url.hash ||
      ![PUBLIC_ORIGIN, "https://dynamicintel.io", loopbackOrigin].includes(url.origin) ||
      !/^\/_next\/static\/chunks\/[A-Za-z0-9_./%()[\]-]{1,400}\.js$/.test(url.pathname)) return null;
  return { origin: url.origin, path: url.pathname, queryPresent: Boolean(url.search) };
}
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

function nativeNavigationDiagnostic(engine, error, navigation, documents) {
  if (engine !== "webkit" || !navigation?.completed || !navigation.previousDocumentId ||
      error.mainPage === false || navigation.finalOrigin !== navigation.previousOrigin ||
      navigation.documentId === navigation.previousDocumentId ||
      documents.get(navigation.documentId)?.origin !== navigation.finalOrigin ||
      documents.get(navigation.previousDocumentId)?.origin !== navigation.previousOrigin) return null;
  // Require actual lifecycle observations from the departing main document,
  // not merely a nearby page.goto call or a matching message substring.
  if (!(navigation.started < navigation.beforeUnload && navigation.beforeUnload < error.sequence &&
        error.sequence < navigation.pageHide && navigation.pageHide < navigation.ended)) return null;
  const firstLine = error.stack.split(/\r?\n/, 1)[0];
  const native = /^(XMLHttpRequest|Fetch API) cannot load (https?:\/\/\S+) due to access control checks\.$/.exec(firstLine);
  let url;
  try { url = native && new URL(native[2]); } catch { return null; }
  if (!native || error.name !== `${native[1]} cannot load ${url.protocol.slice(0, -1)}` ||
      firstLine !== `${error.name}:/${error.message}`) return null;
  return { transport: native[1], url: native[2] };
}

function candidateOrigin(raw) {
  if (raw === undefined) return null;
  let url;
  try { url = new URL(raw); } catch { throw new Error("Candidate RSC observation requires an explicit loopback origin"); }
  // This independently reviewed extension applies only to the credential-free
  // local candidate. It must never broaden the production monitor policy.
  if (raw !== url.origin || url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port)
    throw new Error("Candidate RSC observation requires an explicit loopback origin");
  return raw;
}

function reviewedRscUrl(raw, origin) {
  let url;
  try { url = new URL(raw); } catch { return null; }
  if (url.origin !== origin || url.username || url.password || url.hash ||
      !["/", "/marketplace"].includes(url.pathname) ||
      !/^\?_rsc=[A-Za-z0-9_-]{16}$/.test(url.search)) return null;
  return url;
}

function isObservedRscDiagnostic(native, error, navigation, documents, domFaults, network, origin, networkReady) {
  if (!origin || !networkReady || native.transport !== "Fetch API" || navigation.previousOrigin !== origin) return false;
  const url = reviewedRscUrl(native.url, origin);
  if (!url || domFaults.some(fault => fault.documentId === navigation.previousDocumentId)) return false;
  // The observed native stack originates in Next's shipped chunk, not an
  // arbitrary error with a matching message. A genuine native-shaped throw is
  // still fatal through the independent document error/rejection observer.
  const frame = error.stack.split(/\r?\n/)[1]?.trim() ?? "";
  const chunk = /^at [A-Za-z_$][\w$]* \((https?:\/\/[^\s)]+\/_next\/static\/chunks\/[A-Za-z0-9_-]{8,64}\.js):[1-9]\d*:[1-9]\d*\)$/.exec(frame);
  let chunkOrigin;
  try { chunkOrigin = chunk && new URL(chunk[1]).origin; } catch { return false; }
  if (chunkOrigin !== origin) return false;
  const document = documents.get(navigation.previousDocumentId);
  const observed = network.filter(event => event.mainPage && event.sequence > document.sequence);
  function requestStartedAt(event) {
    if (!Number.isInteger(event.id) || event.id < 1) return null;
    // WebKit initially reports zero, then supplies the same request's timing
    // at response/finish. Keep all raw records and resolve only one consistent
    // positive timestamp; missing or contradictory evidence stays unknown.
    const times = new Set(observed.filter(record => record.id === event.id && record.url === event.url &&
      Number.isFinite(record.requestStartedAt) && record.requestStartedAt > 0).map(record => record.requestStartedAt));
    return times.size === 1 ? [...times][0] : null;
  }
  // Refusal before network ingress is part of this narrowly observed engine
  // condition. Recompute from the complete ledger, including evidence delivered
  // after the error or navigation. Only a witnessed later-document request
  // beginning beyond the entire pagehide millisecond is distinguishable from
  // a late old-document event. Date.now has integer precision; same-millisecond,
  // missing, contradictory, or departing-document evidence must fail closed.
  if (observed.some(event => event.url === native.url &&
      (event.documentId === navigation.previousDocumentId || !documents.has(event.documentId) ||
       documents.get(event.documentId).sequence <= navigation.pageHide ||
       requestStartedAt(event) === null || !Number.isFinite(navigation.pageHideAt) ||
       requestStartedAt(event) < Math.ceil(navigation.pageHideAt) + 1))) return false;
  return observed.some(request => request.kind === "request" && request.method === "GET" && request.prefetch === "1" &&
    request.sequence < error.sequence &&
    reviewedRscUrl(request.url, origin)?.pathname === url.pathname &&
    observed.some(event => event.id === request.id && event.sequence < error.sequence && event.kind === "response" && event.status === 200) &&
    observed.some(event => event.id === request.id && event.sequence < error.sequence && event.kind === "requestfinished"));
}

/** @param {{ engine: string, candidateRscOrigin?: string }} options */
export function createBrowserFaultLedger({ engine, candidateRscOrigin }) {
  const rscOrigin = candidateOrigin(candidateRscOrigin);
  const documents = new Map(), navigations = [], pageErrors = [], domFaults = [], events = [], network = [], assetNetwork = [], instrumentationFailures = [];
  let networkReady = false, assetReady = false;
  let sequence = 0, currentDocument, activeNavigation;
  const next = () => ++sequence;
  function observeDocument(event, mainFrame = true) {
    const record = { ...event, mainFrame, sequence: next(), at: new Date().toISOString() };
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
      if (event.kind === "pagehide") {
        activeNavigation.pageHide ??= record.sequence;
        activeNavigation.pageHideAt ??= Number.isFinite(record.browserAt) ? record.browserAt : Date.parse(record.at);
      }
    }
  }
  function observePageError(error, mainPage = true) {
    pageErrors.push({ name: String(error.name ?? ""), message: String(error.message ?? ""),
      stack: String(error.stack ?? ""), sequence: next(), at: new Date().toISOString(), mainPage,
      navigationId: mainPage ? activeNavigation?.id ?? null : null });
  }
  function observeNetwork(event, mainPage = true) {
    network.push({ ...event, mainPage, documentId: currentDocument?.documentId ?? null, sequence: next(), at: new Date().toISOString() });
  }
  function observeAsset(event, mainPage = true) {
    if(assetNetwork.length>=8192) {
      if(!instrumentationFailures.includes("Public chunk observation exceeded its finite event budget"))
        instrumentationFailures.push("Public chunk observation exceeded its finite event budget");
      return;
    }
    assetNetwork.push({ ...event, mainPage, documentId: currentDocument?.documentId ?? null,
      sequence: next(), at: new Date().toISOString() });
  }
  function beginNavigation(url, kind = "navigate") {
    if (activeNavigation) throw new Error("Overlapping navigation cannot be classified");
    activeNavigation = { id: navigations.length + 1, url, kind, started: next(), at: new Date().toISOString(), previousDocumentId: currentDocument?.documentId ?? null,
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
    const observed = pageErrors.map(error => {
      const navigation = navigations.find(nav => nav.id === error.navigationId);
      const native = nativeNavigationDiagnostic(engine, error, navigation, documents);
      let classification = "UNRECOGNIZED_PAGE_ERROR";
      if (native && navigation.previousOrigin === PUBLIC_ORIGIN && reviewedClerkDestination(native.url, native.transport))
        classification = "WEBKIT_NAVIGATION_LOADER_DIAGNOSTIC";
      else if (native && isObservedRscDiagnostic(native, error, navigation, documents, domFaults, network, rscOrigin, networkReady))
        classification = "WEBKIT_CANDIDATE_RSC_REPLACEMENT_DIAGNOSTIC";
      return { ...error, classification };
    });
    const failures = [...instrumentationFailures];
    if (!documents.size) failures.push("No main-document error observer was witnessed");
    if (activeNavigation) failures.push("A navigation observation has not completed");
    if (rscOrigin && !networkReady) failures.push("Candidate RSC network observation was not installed");
    return { schemaVersion: 2, engine, candidateRscOrigin: rscOrigin, networkObservationReady: networkReady,
      documents: [...documents.values()], navigations: structuredClone(navigations), network: structuredClone(network), assetObservationReady: assetReady, assetNetwork: structuredClone(assetNetwork),
      events: structuredClone(events), pageErrors: observed, domFaults: structuredClone(domFaults), instrumentationFailures: failures,
      fatalErrors: [...failures.map(message => ({ kind: "INSTRUMENTATION_FAILURE", message })),
        ...domFaults.map(error => ({ ...error, eventKind: error.kind, kind: "DOM_FAULT" })),
        ...observed.filter(error => error.classification === "UNRECOGNIZED_PAGE_ERROR")],
      diagnosticCount: observed.filter(error => error.classification !== "UNRECOGNIZED_PAGE_ERROR").length };
  }
  return { observeDocument, observePageError, observeNetwork, observeAsset, markAssetObservationReady() { assetReady = true; }, markNetworkObservationReady() { networkReady = true; }, beginNavigation, endNavigation, report };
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

export async function installBrowserFaultObserver(context, page, { engine, candidateRscOrigin }) {
  const ledger = createBrowserFaultLedger({ engine, candidateRscOrigin });
  await context.exposeBinding("__disRecordBrowserFault", ({ frame }, event) => ledger.observeDocument(event, frame === page.mainFrame()));
  await context.addInitScript(() => {
    const documentId = `${performance.timeOrigin}:${Math.random().toString(36).slice(2)}`;
    Object.defineProperty(window, "__disBrowserFaultObservation", { value: Object.freeze({ documentId }), configurable: false });
    function record(kind, extra = {}) {
      // A closing context can reject this observation-only binding. The catch
      // belongs to the observer; application events keep their normal behavior.
      try { void window.__disRecordBrowserFault({ kind, documentId, origin: location.origin, browserAt: Date.now(), ...extra }).catch(() => {}); } catch {}
    }
    record("document");
    addEventListener("beforeunload", () => record("beforeunload"));
    addEventListener("pagehide", () => record("pagehide"));
    addEventListener("error", event => record("error", { message: event.message ?? "", filename: event.filename ?? "",
      line: event.lineno ?? null, column: event.colno ?? null, stack: event.error?.stack ?? "" }));
    addEventListener("unhandledrejection", event => record("unhandledrejection", {
      message: String(event.reason?.message ?? event.reason ?? ""), stack: event.reason?.stack ?? "" }));
  });
  page.on("pageerror", error => ledger.observePageError(error));
  context.on("page", opened => { if (opened !== page) opened.on("pageerror", error => ledger.observePageError(error, false)); });
  // The previous live monitor collected network evidence only for candidate
  // RSC navigation. Record public chunk requests in either production engine
  // without changing page behavior or the diagnostic classification rules.
  {
    let nextAssetId=0;
    const assetIds=new WeakMap(), asset=request=>publicChunkAsset(request.url(),request.resourceType(),candidateRscOrigin??null);
    const mainFrame=request=>{try{return request.frame()===page.mainFrame();}catch{return false;}};
    context.on("request",request=>{
      const target=asset(request);if(!target)return;
      const id=++nextAssetId;assetIds.set(request,id);
      ledger.observeAsset({kind:"request",id,...target,method:request.method()},mainFrame(request));
    });
    context.on("response",response=>{
      const request=response.request(),target=asset(request);if(!target)return;
      // Only bounded public cache/asset metadata; no general header logging.
      const headers=response.headers(), cache={};
      for(const key of ["age","cache-control","content-type","etag","last-modified","date","x-nextjs-cache"])
        if(typeof headers[key]==="string") cache[key]=headers[key].slice(0,250);
      ledger.observeAsset({kind:"response",id:assetIds.get(request)??null,...target,status:response.status(),
        cache,fromServiceWorker:response.fromServiceWorker()},mainFrame(request));
    });
    for(const kind of ["requestfinished","requestfailed"])context.on(kind,request=>{
      const target=asset(request);if(!target)return;
      ledger.observeAsset({kind,id:assetIds.get(request)??null,...target,
        ...(kind==="requestfailed"?{failure:(()=>{const code=String(request.failure()?.errorText??"");return /^(?:net::ERR_[A-Z_]+|NS_ERROR_[A-Z_]+|[Ll]oad cancelled|[Rr]equest cancelled|[Cc]ancelled|[Cc]anceled|[Ff]ailed)$/.test(code)?code:"BROWSER_TRANSPORT_FAILURE";})()}:{})},mainFrame(request));
    });
    ledger.markAssetObservationReady();
  }
  if (candidateRscOrigin) {
    let requestId = 0;
    const ids = new WeakMap();
    const relevant = request => reviewedRscUrl(request.url(), candidateRscOrigin);
    context.on("request", request => {
      if (!relevant(request)) return;
      const id = ++requestId; ids.set(request, id);
      ledger.observeNetwork({ kind: "request", id, url: request.url(), method: request.method(),
        resourceType: request.resourceType(), requestStartedAt: request.timing().startTime,
        prefetch: request.headers()["next-router-prefetch"] ?? null }, request.frame() === page.mainFrame());
    });
    context.on("response", response => {
      const request = response.request();
      if (relevant(request)) ledger.observeNetwork({ kind: "response", id: ids.get(request), url: request.url(), status: response.status(),
        requestStartedAt: request.timing().startTime }, request.frame() === page.mainFrame());
    });
    for (const kind of ["requestfinished", "requestfailed"]) context.on(kind, request => {
      if (relevant(request)) ledger.observeNetwork({ kind, id: ids.get(request), url: request.url(),
        requestStartedAt: request.timing().startTime,
        ...(kind === "requestfailed" ? { failure: request.failure()?.errorText ?? null } : {}) }, request.frame() === page.mainFrame());
    });
    ledger.markNetworkObservationReady();
  }
  async function navigation(kind, url, options) {
    const id = ledger.beginNavigation(url, kind);
    let result = {};
    try {
      const response = kind === "reload" ? await page.reload(options) : await page.goto(url, options);
      const observation = await page.evaluate(() => ({ documentId: window.__disBrowserFaultObservation?.documentId, finalOrigin: location.origin }));
      result = { ...observation, status: response?.status() ?? 0 }; return response;
    } finally { ledger.endNavigation(id, result); }
  }
  return { report: ledger.report, navigate: (url, options) => navigation("navigate", url, options),
    reload: options => navigation("reload", page.url(), options) };
}
