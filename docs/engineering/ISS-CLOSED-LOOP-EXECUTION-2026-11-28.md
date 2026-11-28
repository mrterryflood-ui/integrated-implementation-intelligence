# ISS Closed-Loop Execution and Release Closure — Owner Directive, 28 November 2026

**Applies to:** Existing and future ISS technical work, DIS/Panorama, BetterScience Lab, specialist products, GitHub PRs, deployment and reliability automations. **Status:** Explicit owner operating directive, not a claim that every platform has already adopted or passed it. Read with IRON-ENG-001 and ISS-EBEAS; preserve stronger applicable identity, scientific, safety, privacy, independent-review and production-release controls.

## Mission

Deliver **working, stable, usable, evidence-backed software**, not a sequence of diagnostic reports, extra unconsumed repositories or unresolved planning gates. The person experiences one understandable service; specialist systems remain independently resilient and use authorized, versioned interfaces. Do not substitute a scaffold or no-AI worksheet for a promised AI-powered or scientific workflow.

## Mandatory action cycle — own the defect through closure

1. **ORIENT / OWN:** Identify intended user, mission, authoritative source, existing owner/repository, deployed revision and domain, the failing real journey, affected people and the exact acceptance criterion. Find existing work before starting new code. No duplicate services.
2. **AUDIT / REPRODUCE:** Inspect actual source, CI job logs, deployment configuration, secrets-by-name, existing tools and production-visible behavior. Reproduce the specific failure using the smallest safe test. Distinguish production, staging, synthetic, configured, inferred and unknown.
3. **ROOT CAUSE / ASSIGN:** Locate the failing boundary and competing explanations. Record root cause, named product and engineering owner, affected data/security, constrained dependencies, severity, reversibility and rollback route. If a check fails before tests execute (e.g., unsupported runner), repair the CI environment rather than reporting the product as defective or pretending it passed.
4. **REPAIR IN PLACE:** Correct the canonical GitHub source and necessary configuration with the smallest sustainable change. Preserve existing customers, identity, datasets, permissions, source meaning, histories, applications and credentials. Prefer service reuse over new scaffolding. Never secretly shorten input or change intended outputs.
5. **PROVE THE CORRECTION:** Add a regression reproducing the original defect, run unit/integration/security plus actual relevant user-browser/API paths and negatives against the exact candidate. Use appropriate supported runtimes. For scientific AI: authorized model/provider invocation, source passage retrieval, citations and correct abstention, reproduction and persistence, not just keys/config or 200s.
6. **INDEPENDENT CHECK / MERGE:** Obtain the applicable independent reviewer and signed evidence, resolve material findings, then merge only exact-head green candidates under repository authority. Review never means creating another permanent placeholder gate.
7. **DEPLOY / WITNESS:** Promote the *same reviewed commit* to existing approved production hosting, preserving domains, volumes, authentication and rollback. Verify live source SHA, endpoint, first-time desktop/mobile experience, authorized user journey, model/AI/provider behavior, documents/data save-reopen-export and denied unauthorized access. A sleeping service, green CI or source merge does not establish production acceptance.
8. **CLOSE / TRACK / ADAPT:** Record what was changed (repo/PR/SHA), test evidence, deployed SHA, user-visible proof, independent reviewer, owner, reversibility and remaining gaps. Close superseded PRs with proof of equivalent code on main; never close incomplete work merely to make a queue zero. Any external blocker receives a specific owner and concrete unresolved criterion and is revisited; avoid repeated progress-only reports.

This is a cycle, not eight independently billable deliverables. Do not respond to a known actionable CI or code defect by producing more documentation instead of a fix. Do not release unsupported claims to users.

## AI and scientific capability continuity

- Audit the **existing** DIS and specialist AI gateway interfaces, provider-specific permissions, model availability, credits/spend controls, identity controls, source access, RAG pipelines, and scientific tools **before** proposing new credentials or vendors. Existing variable *names* are not evidence of usable keys, paid credits or working inference.
- Never copy credentials across apps or expose them to the browser. Prefer authorized centralized or federated service calls with least-privilege credentials, provenance, tenant and consent checks, audited timeouts and safe fallback. Shared intelligence experience does not mean shared raw secrets.
- A local no-AI mode is a useful graceful-degradation *mode*, never a substitute for a promised functioning AI capability. Show what worked and what did not. Do not claim live research from synthetic text, empty databases, unverified citations, or simulated personas.
- Answers across stakeholder roles adapt vocabulary, explanation depth and relevant tools without changing facts or methods. Preserve the same underlying evidence, unknowns, references and source timestamps.

## User-centered acceptance

A first-time visitor should find and understand a real question-to-answer journey without sign-in for basic public exploration. Sign-in is reserved for governed, deeper work. Users select profession, role, experience, discipline, audience, objectives and depth freely. Specialized workflows expose the actual domain-required instruments and processes. Follow Picture + Script consistency, multi-instrument and environmental/atmospheric distinctions, nested denominator correctness, FRASI feasibility and teach-back without compromising scientific rigor.

## Current priority safeguards

- **BetterScience Lab:** Original EC2 production remains authoritative; do not migrate, restart, overwrite or threaten its research projects for a cosmetic release. Science partner demonstration requires authenticated research, source appraisal, saved artifacts and reproducibility.
- **Hazard Aware:** Nationwide software and observation may advance, but all external alerts remain paused until a new explicit owner resume instruction. Never generate an outbound backlog or silently unpause.
- **Vercel:** Do not create new Vercel deployments. Preserve domains/data/auth while verified migrations proceed. Replit is synchronization/publishing only after GitHub-reviewed source; never use paid Replit Agent to fix source.
- **External sending / cost:** No messages, applications, financial commitments, credential purchases or paid AI probes without explicit applicable authority. Use existing non-billable fixtures and authorized read-only inspections first.

## Evidence labels for every checkpoint

Use exact receipts for **diagnosed, fixed in branch, independently reviewed, merged, deployed, browser witnessed, AI/model witnessed, persisted/reopened, end-user accepted**. Never conflate these. A finished workstream has no meaningful unresolved user journey, no unauthorized access and a documented sustainment owner.

**Implementation ownership:** Engineering owner applies fixes and tests; repository release owner controls merge and production; independent reviewer attests exact source; scientific/clinical reviewers assess domain claims; users validate outcomes. Unknown owners are explicit unresolved gaps, not silently assumed approvals.

**Adoption:** Include this contract in each repo's local agent instructions or release process as that repository is touched, with actual test and adoption evidence. Its presence in one canonical repository alone does not prove portfolio-wide technical adoption.
