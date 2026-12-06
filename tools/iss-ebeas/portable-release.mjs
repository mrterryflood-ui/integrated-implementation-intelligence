// ISS portable private-release protocol. No runtime GitHub token or paid
// attestation service. Deploy from an independently pinned, operator-owned
// copy of this file; never execute an untrusted synced checkout to verify itself.
import { createHash, createPublicKey, verify } from "node:crypto";
import { constants, openSync, fstatSync, closeSync, readSync, readFileSync, realpathSync,
  lstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve, dirname, relative, isAbsolute } from "node:path";
import { tmpdir } from "node:os";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

export const FORMAT = "ISS-PORTABLE-PRIVATE-RELEASE-V1";
const ROLE_NAMES = ["builder", "reviewer", "owner"];
const SHA = /^[a-f0-9]{40}$/;
const HASH = /^[a-f0-9]{64}$/;
const DAY = 86400000;
const PRODUCTS = Object.freeze({
  "mrterryflood-ui/finlitspark": {
    platform: "iss-finlitspark", artifact: "frontend.zip", max: 100000000,
    support: { "activate.mjs": "scripts/portable-release-host.mjs",
      "check-auth-backend.mjs": "scripts/check-auth-backend.mjs",
      "production-backend.mjs": "scripts/production-backend.mjs",
      "static-archive.py": "scripts/static-archive.py" }
  },
  "mrterryflood-ui/tradespark-pro": {
    platform: "iss-tradespark-pro", artifact: "runtime.zip", max: 48000000,
    support: { "activate.mjs": "scripts/portable-release-host.mjs",
      "archive.py": "scripts/replit/archive.py" }
  }
});
const REQUIRED_GATES = ["G0-INVOCATION", "G1-MANIFEST", "G2-RISK-PROFILE",
  "G3-SOURCE-SCOPE", "G4-TRACEABILITY", "G4-VALIDATION-INPUTS",
  "G5-RUNTIME-ARTIFACTS", "G6-REVISION", "G7-EXECUTED-EVIDENCE", "G8-IRON-ACCEPTANCE"];
export const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
function demand(ok, message) { if (!ok) throw new Error(message); }
function obj(x) { return x !== null && typeof x === "object" && !Array.isArray(x); }
function keys(x, names) {
  return obj(x) && Object.keys(x).length === names.length && names.every(k => Object.hasOwn(x,k));
}
function parse(bytes) {
  try { return JSON.parse(bytes.toString("utf8")); }
  catch { throw new Error("INVALID_PORTABLE_JSON"); }
}
function sorted(v) {
  if (Array.isArray(v)) return v.map(sorted);
  if (obj(v)) return Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])]));
  return v;
}
const canonical = x => JSON.stringify(sorted(x));
function principal(x) {
  return typeof x === "string" && x.length <= 160 && !/[\p{Cc}\p{Cf}]/u.test(x)
    ? x.normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ") : "";
}
function time(s) {
  demand(typeof s === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(s),
    "INVALID_PORTABLE_TIME");
  const ms = Date.parse(s);
  demand(Number.isFinite(ms) && new Date(ms).toISOString() ===
    (s.includes(".") ? s : s.replace("Z", ".000Z")), "INVALID_PORTABLE_TIME"); return ms;
}
function product(repository) {
  demand(Object.hasOwn(PRODUCTS, repository), "UNSUPPORTED_PORTABLE_REPOSITORY");
  return PRODUCTS[repository];
}
function packetNames(p) { return [p.artifact, "evidence-receipt.json", ...Object.keys(p.support)]; }

// Limit allocation, reject linked/special files, and return the exact immutable
// byte snapshot that was checked. Never execute or extract from the input path.
export function readBounded(file, max) {
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const st = fstatSync(fd);
    demand(st.isFile() && st.size > 0 && st.size <= max && st.nlink === 1, "INVALID_PORTABLE_FILE");
    const bytes = Buffer.alloc(st.size); let offset = 0;
    while (offset < bytes.length) {
      const n = readSync(fd, bytes, offset, bytes.length-offset, offset);
      demand(n > 0, "PORTABLE_FILE_CHANGED"); offset += n;
    }
    const end = fstatSync(fd);
    demand(end.size === st.size && end.mtimeMs === st.mtimeMs && end.ctimeMs === st.ctimeMs,
      "PORTABLE_FILE_CHANGED");
    return bytes;
  } finally { closeSync(fd); }
}
function readPacket(directory, name, max) {
  return readBounded(join(directory, name), max);
}
function receipt(bytes, { revision, platform, sourceDigest, validationDigest, evidenceSha256 }) {
  const r = parse(bytes);
  demand(r.stage === "evidence" && r.status === "PASS" &&
    r.releaseReadiness === "PROVENANCE_PENDING" && r.revision === revision &&
    r.revisionSource === "git" && r.platformId === platform &&
    r.signature === "UNSIGNED_LOCAL_RECEIPT" && r.deployment === "NOT_ESTABLISHED" &&
    r.storeApproval === "NOT_ESTABLISHED", "EXACT_EXECUTED_EVIDENCE_GATE_REQUIRED");
  demand(Array.isArray(r.checks) && r.checks.length === REQUIRED_GATES.length &&
    new Set(r.checks.map(c => c.id)).size === REQUIRED_GATES.length &&
    REQUIRED_GATES.every(id => r.checks.some(c => c.id === id && c.status === "PASSED")),
    "INCOMPLETE_EVIDENCE_GATE");
  const check = id => r.checks.find(c => c.id === id)?.detail;
  demand(HASH.test(evidenceSha256 ?? "") &&
    check("G7-EXECUTED-EVIDENCE")?.evidenceSha256 === evidenceSha256 &&
    check("G3-SOURCE-SCOPE")?.sourceDigest === sourceDigest &&
    check("G4-VALIDATION-INPUTS")?.validationDigest === validationDigest &&
    check("G6-REVISION")?.revision === revision && check("G6-REVISION")?.source === "git" &&
    check("G8-IRON-ACCEPTANCE")?.receiptConsistency === "PASSED", "EVIDENCE_GATE_BINDING_MISMATCH");
  const {sha256Attestation, ...payload} = r;
  demand(HASH.test(sha256Attestation ?? "") && sha256(canonical(payload)) === sha256Attestation,
    "EVIDENCE_GATE_RECEIPT_HASH_MISMATCH");
  return r;
}
function policy(policyBytes, policySha, repository, projectSha) {
  demand(Buffer.isBuffer(policyBytes) && policyBytes.length <= 64000 && HASH.test(policySha ?? "") &&
    sha256(policyBytes) === policySha, "OPERATOR_PINNED_TRUST_POLICY_REQUIRED");
  const p = parse(policyBytes);
  demand(keys(p,["format","repository","projectIdSha256","roles"]) &&
    p.format === FORMAT && p.repository === repository &&
    HASH.test(projectSha ?? "") && p.projectIdSha256 === projectSha &&
    keys(p.roles, ROLE_NAMES), "WRONG_PORTABLE_TRUST_SCOPE");
  const roles = {};
  for (const role of ROLE_NAMES) {
    const x = p.roles[role];
    demand(keys(x,["principal","publicKeyPem"]) && principal(x.principal) &&
      typeof x.publicKeyPem === "string" && /^-----BEGIN PUBLIC KEY-----\r?\n/.test(x.publicKeyPem) &&
      x.publicKeyPem.length <= 2048, "INVALID_PORTABLE_SIGNER");
    const key = createPublicKey(x.publicKeyPem);
    demand(key.asymmetricKeyType === "ed25519", "ED25519_RELEASE_KEY_REQUIRED");
    roles[role] = { principal:principal(x.principal), key,
      fingerprint:sha256(key.export({type:"spki",format:"der"})) };
  }
  // December 4 owner amendment: an owner may be the human reviewer and final
  // approver. Preserve builder separation and all three role-bound signatures;
  // sharing a key across two different claimed principals remains prohibited.
  demand(["reviewer","owner"].every(r=>roles[r].principal!==roles.builder.principal &&
    roles[r].fingerprint!==roles.builder.fingerprint) &&
    (roles.reviewer.principal===roles.owner.principal ||
      roles.reviewer.fingerprint!==roles.owner.fingerprint), "INDEPENDENT_SIGNERS_REQUIRED");
  return roles;
}
export function verifyPortablePacket({directory, policyBytes, policySha256, manifestSha256,
  repository, revision, projectIdSha256, now=Date.now()}) {
  const p = product(repository);
  demand(SHA.test(revision ?? "") && HASH.test(manifestSha256 ?? "") &&
    Number.isFinite(now), "EXACT_OWNER_PINNED_RELEASE_REQUIRED");
  const dir = resolve(directory);
  demand(lstatSync(dir).isDirectory() && realpathSync(dir) === dir, "PRIVATE_PACKET_DIRECTORY_REQUIRED");
  const roles = policy(policyBytes, policySha256, repository, projectIdSha256);
  const raw = readPacket(dir,"manifest.json",64000);
  demand(sha256(raw) === manifestSha256, "OWNER_RELEASE_PIN_MISMATCH");
  const m = parse(raw);
  demand(keys(m,["format","repository","revision","projectIdSha256","policySha256","issuedAt",
    "expiresAt","buildRecipe","sourceDigest","validationDigest","evidenceSha256","roles","files"]) &&
    m.format === FORMAT && m.repository === repository && m.revision === revision &&
    m.projectIdSha256 === projectIdSha256 && m.policySha256 === policySha256 &&
    m.buildRecipe === "ISS-LOCAL-LOCKED-BUILD-V1" && HASH.test(m.sourceDigest??"") &&
    HASH.test(m.validationDigest??"") && HASH.test(m.evidenceSha256??"") &&
    keys(m.roles,ROLE_NAMES) && ROLE_NAMES.every(r=>principal(m.roles[r])===roles[r].principal),
    "PORTABLE_MANIFEST_SCOPE_MISMATCH");
  const start = time(m.issuedAt), end = time(m.expiresAt);
  demand(start <= now + 60000 && end > now && end > start && end-start <= 366*DAY,
    "PORTABLE_APPROVAL_EXPIRED_OR_INVALID");
  // The independently administered policy, not an included key, is the trust root.
  for (const role of ROLE_NAMES) {
    const signature = readPacket(dir,role+".sig",64);
    demand(signature.length===64 && verify(null,raw,roles[role].key,signature),
      "PORTABLE_SIGNATURE_INVALID_"+role.toUpperCase());
  }
  const names = packetNames(p);
  demand(keys(m.files,names), "UNEXPECTED_PORTABLE_PAYLOAD");
  const data = new Map();
  for (const name of names) {
    const row = m.files[name], max = name===p.artifact ? p.max : 4000000;
    demand(keys(row,["bytes","sha256"]) && Number.isSafeInteger(row.bytes) &&
      row.bytes>0 && row.bytes<=max && HASH.test(row.sha256??""), "INVALID_PAYLOAD_DESCRIPTOR");
    const b = readPacket(dir,name,max);
    demand(b.length === row.bytes && sha256(b) === row.sha256, "SIGNED_PAYLOAD_MISMATCH");
    data.set(name,b);
  }
  const r = receipt(data.get("evidence-receipt.json"), {
    revision, platform:p.platform, sourceDigest:m.sourceDigest, validationDigest:m.validationDigest,
    evidenceSha256:m.evidenceSha256
  });
  demand(time(r.timestamp) <= start+60000 && time(r.timestamp) >= start-DAY,
    "EVIDENCE_GATE_NOT_FRESH_AT_SIGNING");
  return {manifest:m, data};
}
function requirePrivateOutside(root, path) {
  const full = resolve(path), rel = relative(root,full);
  demand(rel.startsWith(".."+"/") || rel===".." || isAbsolute(rel),
    "PRIVATE_BUILD_INPUT_OR_OUTPUT_MUST_BE_OUTSIDE_CHECKOUT");
  return full;
}
function buildEnv() {
  const env = { CI:"true" };
  for (const k of ["PATH","HOME","TMPDIR","LANG","LC_ALL","VITE_PRO_URL"]) {
    if (process.env[k]) env[k] = process.env[k];
  }
  // Never inherit GitHub, Convex, broker, database, billing or email credentials.
  return env;
}
function exactCheckout(root, revision, env, initial=false) {
  const git = args => execFileSync("git",args,{cwd:root,env,encoding:"utf8",timeout:30000}).trim();
  demand(realpathSync(git(["rev-parse","--show-toplevel"]))===root &&
    git(["rev-parse","HEAD"])===revision, "EXACT_REVIEWED_CHECKOUT_REQUIRED");
  execFileSync("git",["-c","core.fsmonitor=false","diff","--no-ext-diff","--quiet","HEAD","--"],
    {cwd:root,env,timeout:30000});
  if(initial) demand(git(["status","--porcelain","--untracked-files=all"])==="" &&
    git(["clean","-ndx"])==="", "USE_FRESH_DISPOSABLE_CHECKOUT");
}
function runBuild(command,args,root,env) {
  execFileSync(command,args,{cwd:root,env,stdio:"inherit",timeout:900000});
}
// Run on an isolated, independently reviewed workstation checkout, with NO
// production secrets. The unsigned packet is deliberately not a release.
export function buildUnsignedPacket({repository,revision,policyBytes,policySha256,
  evidenceArchive,outputDirectory,expiresAt,root=process.cwd()}) {
  const p=product(repository), env=buildEnv(); root=realpathSync(root);
  demand(SHA.test(revision??"") && process.env.VERCEL!=="1", "EXACT_BUILD_REVISION_REQUIRED");
  const parsedPolicy=parse(policyBytes), projectIdSha256=parsedPolicy.projectIdSha256;
  const roles=policy(policyBytes,policySha256,repository,projectIdSha256);
  const evidencePath=requirePrivateOutside(root,evidenceArchive);
  const out=requirePrivateOutside(root,outputDirectory);
  demand(realpathSync(dirname(out))===dirname(out), "PRIVATE_OUTPUT_PARENT_REQUIRED");
  exactCheckout(root,revision,env,true);
  const sourceManifest=parse(readBounded(join(root,"iss-manifest.json"),100000));
  demand(sourceManifest.platform.repository===repository && sourceManifest.platform.id===p.platform,
    "WRONG_PRODUCT_CHECKOUT");
  const scratch=mkdtempSync(join(tmpdir(),"iss-portable-build-"));
  try {
    // Privacy review before import; only existing audited importer reads the archive.
    const archive=join(scratch,"evidence.zip");
    writeFileSync(archive,readBounded(evidencePath,100000000),{mode:0o600,flag:"wx"});
    runBuild("python3",["scripts/review-collection-privacy.py",archive,revision],root,env);
    runBuild("python3",["scripts/iss-ebeas-import-evidence.py",scratch],root,env);
    runBuild("npm",["ci","--prefix","tools/iss-ebeas","--ignore-scripts","--no-audit","--no-fund"],root,env);
    runBuild(process.execPath,["tools/iss-ebeas/mirror-integrity.mjs"],root,env);
    if(repository.endsWith("/finlitspark")) {
      demand(execFileSync("pnpm",["--version"],{cwd:root,env,encoding:"utf8"}).trim()==="12.8.1",
        "LOCKED_PNPM_VERSION_REQUIRED");
      runBuild("pnpm",["install","--frozen-lockfile","--ignore-scripts"],root,env);
      runBuild("pnpm",["audit","--audit-level","high"],root,env);
      runBuild("pnpm",["test"],root,env);
      // Import the pinned existing source constant; no backend deploy credential.
      const origin=execFileSync(process.execPath,["--input-type=module","-e",
        "import {FINLIT_PRODUCTION_BACKEND} from './scripts/production-backend.mjs';process.stdout.write(FINLIT_PRODUCTION_BACKEND)"],
        {cwd:root,env,encoding:"utf8"}).trim();
      runBuild(process.execPath,["scripts/build-replit.mjs"],root,{...env,FINLIT_BUILD_TARGET:"production",VITE_CONVEX_URL:origin});
      runBuild("python3",["scripts/static-archive.py","pack","dist",join(scratch,p.artifact),revision],root,env);
    } else {
      runBuild("npm",["ci","--ignore-scripts","--no-fund"],root,env);
      runBuild("npm",["audit","--audit-level","high"],root,env);
      runBuild("npm",["test"],root,env);
      runBuild("npm",["run","build"],root,env);
      runBuild("python3",["scripts/replit/archive.py","pack",".",join(scratch,p.artifact),revision],root,env);
    }
    exactCheckout(root,revision,env);
    // This must execute G1-G8 on the exact source and actual collected evidence.
    runBuild(process.execPath,["tools/iss-ebeas/gate.mjs","--stage","evidence"],root,env);
    const evidenceBytes=readBounded(join(root,"audit","ebeas-evidence.json"),2000000);
    const e=parse(evidenceBytes);
    demand(e.repository===repository && e.revision===revision &&
      principal(e.builder)===roles.builder.principal && principal(e.approval?.approvedBy)===roles.reviewer.principal &&
      HASH.test(e.sourceDigest??"") && HASH.test(e.validationDigest??""), "EVIDENCE_SIGNER_OR_REVISION_MISMATCH");
    const receiptBytes=readBounded(join(root,"audit","attestation.json"),4000000);
    // Bind the post-run bytes to the exact snapshot G7 validated, not merely
    // to a filename or a later digest asserted by the portable builder.
    receipt(receiptBytes,{revision,platform:p.platform,sourceDigest:e.sourceDigest,
      validationDigest:e.validationDigest,evidenceSha256:sha256(evidenceBytes)});
    const start=Date.now(), end=time(expiresAt);
    demand(end>start && end-start<=366*DAY,"PORTABLE_APPROVAL_EXPIRY_REQUIRED");
    const files = new Map([[p.artifact,readBounded(join(scratch,p.artifact),p.max)],["evidence-receipt.json",receiptBytes]]);
    for (const [name,source] of Object.entries(p.support)) {
      // Require the exact tracked helper; do not package an untracked replacement.
      execFileSync("git",["ls-files","--error-unmatch","--",source],{cwd:root,env,stdio:"ignore"});
      files.set(name,readBounded(join(root,source),4000000));
    }
    exactCheckout(root,revision,env);
    const m={format:FORMAT,repository,revision,projectIdSha256,policySha256,
      issuedAt:new Date(start).toISOString(),expiresAt,buildRecipe:"ISS-LOCAL-LOCKED-BUILD-V1",
      sourceDigest:e.sourceDigest,validationDigest:e.validationDigest,evidenceSha256:sha256(evidenceBytes),
      roles:Object.fromEntries(ROLE_NAMES.map(r=>[r,roles[r].principal])),
      files:Object.fromEntries([...files].map(([name,bytes])=>[name,{bytes:bytes.length,sha256:sha256(bytes)}]))};
    mkdirSync(out,{mode:0o700}); // refuse replacement/reuse
    for (const [name,bytes] of files) writeFileSync(join(out,name),bytes,{mode:0o600,flag:"wx"});
    const manifest=Buffer.from(JSON.stringify(m,null,2)+"\n");
    writeFileSync(join(out,"manifest.json"),manifest,{mode:0o600,flag:"wx"});
    return {revision,manifestSha256:sha256(manifest),status:"UNSIGNED_REVIEW_REQUIRED"};
  } finally { rmSync(scratch,{recursive:true,force:true}); }
}
function hostInput(repository) {
  demand(process.env.VERCEL!=="1" && typeof process.env.REPL_ID==="string" && process.env.REPL_ID.length>0,
    "EXISTING_REPLIT_HOST_REQUIRED");
  return {repository,directory:process.env.ISS_PORTABLE_PACKET_DIR,
    policyBytes:Buffer.from(process.env.ISS_PORTABLE_POLICY_JSON??"","utf8"),
    policySha256:process.env.ISS_PORTABLE_POLICY_SHA256,
    manifestSha256:process.env.ISS_PORTABLE_MANIFEST_SHA256,
    revision:process.env.ISS_RELEASE_SHA,projectIdSha256:sha256(process.env.REPL_ID)};
}
export async function runPortableHost(action,repository) {
  demand(["verify","prepare","start"].includes(action),"INVALID_PORTABLE_HOST_ACTION");
  const {manifest,data}=verifyPortablePacket(hostInput(repository));
  if(action==="verify") { console.log(JSON.stringify({revision:manifest.revision,repository,
    status:"PORTABLE_SIGNATURES_AND_PAYLOAD_VERIFIED",deployment:"NOT_ESTABLISHED"}));return; }
  // No unverified code or archive extraction before the trusted signature check.
  const root=realpathSync(process.cwd()), temp=mkdtempSync(join(tmpdir(),"iss-portable-host-"));
  try {
    for(const [name,bytes] of data) writeFileSync(join(temp,name),bytes,{mode:0o600,flag:"wx"});
    const env={...process.env};
    for(const key of ["GH_TOKEN","GITHUB_TOKEN","NODE_OPTIONS","NODE_PATH","CONVEX_DEPLOY_KEY","DATABASE_URL","PGPASSWORD",
      "ISS_PORTABLE_POLICY_JSON","ISS_PORTABLE_POLICY_SHA256","ISS_PORTABLE_MANIFEST_SHA256","ISS_PORTABLE_PACKET_DIR"])
      delete env[key];
    const child=spawn(process.execPath,[join(temp,"activate.mjs"),action,root,manifest.revision],{cwd:temp,env,stdio:"inherit"});
    const forward=signal=>child.kill(signal), term=()=>forward("SIGTERM"), interrupt=()=>forward("SIGINT");
    process.once("SIGTERM",term);process.once("SIGINT",interrupt);
    try { await new Promise((ok,fail)=>{child.once("error",fail);child.once("exit",(code)=>code===0?ok():fail(new Error("VERIFIED_ACTIVATION_FAILED")));}); }
    finally {process.removeListener("SIGTERM",term);process.removeListener("SIGINT",interrupt);}
  } finally {rmSync(temp,{recursive:true,force:true});}
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try {
    const [action,repository,evidenceArchive,outputDirectory]=process.argv.slice(2);
    if(action==="build") {
      demand(process.argv.length===6,"USAGE_BUILD_REPOSITORY_EVIDENCE_ZIP_OUTPUT");
      console.log(JSON.stringify(buildUnsignedPacket({repository,revision:process.env.ISS_RELEASE_SHA,
        policyBytes:Buffer.from(process.env.ISS_PORTABLE_POLICY_JSON??"","utf8"),
        policySha256:process.env.ISS_PORTABLE_POLICY_SHA256,evidenceArchive,outputDirectory,
        expiresAt:process.env.ISS_PORTABLE_EXPIRES_AT})));
    } else {
      demand(process.argv.length===4,"USAGE_VERIFY_PREPARE_START_REPOSITORY");
      await runPortableHost(action,repository);
    }
  } catch(error) {
    const message=error?.message;
    // Do not echo arbitrary exception details or command output containing secrets.
    console.error(/^[A-Z0-9_]+$/.test(message??"")?message:"PORTABLE_RELEASE_BLOCKED");
    process.exitCode=1;
  }
}
