# Panorama and Wraparound — credential setup and acceptance runbook

Prepared December 7, 2026 (America/Chicago). Candidate source: `feat/governed-collaboration-coverage-20261208`, based on `6437983595cbcd5ce6ed03877ffabeda0d8fb005`. This is the concrete operator packet for setup after source review. It is not a record of production activation.

## 1. What is ready before credentials

The implemented product has a common homepage, public coverage preparation, official state/year and assistance routes, governed contribution orientation, a connection center and illustrated with/without-platform journeys. In an authorized private environment it also has owner-private family checklists, private contribution drafts, review, scoped approval, internal release, history, conflict recovery and maintenance controls. Credential-free tests use synthetic identities and real restricted-role SQL; they do not establish a live Clerk, database, Google or CMS connection.

Terry enters credentials in the existing approved host’s protected server settings at the setup step. Keys never belong in the homepage, browser code, a contribution, an exported report, Git, ordinary logs or a chat message. No new deployment, external enrollment or message is performed by this runbook. Use an already authorized candidate environment for connected acceptance; production release is a later recorded decision.

## 2. Exact new configuration

| Setting | Purpose | Who supplies it | How to verify without disclosing it |
| --- | --- | --- | --- |
| `CMS_MARKETPLACE_API_KEY` | Authorized CMS plan-preview requests | Terry, after CMS grants access | Presence boolean followed by a controlled actual request; never echo its value |
| `DIS_GOOGLE_DRIVE_ORGANIZATION_ID` | Bind intake to one exact platform workspace | Verified owner/operator | Compare selected organization UUID with the recorded configuration |
| `DIS_GOOGLE_DRIVE_FOLDER_ID` | Designated intake folder, direct children only | Terry/Drive owner | Verify the folder and a sanitized test file in Google; do not broaden sharing |
| `DIS_GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL` | Dedicated read-only service identity | Google project owner | Verify account identity and only the intended folder grant |
| `DIS_GOOGLE_DRIVE_PRIVATE_KEY` | Server-side RSA signing for short-lived OAuth tokens | Google project owner; Terry enters securely | Validate key type/size without printing material, then prove a controlled read |

The platform’s existing identity, approved PostgreSQL and canonical-origin configuration remain prerequisites for private work. Verify the actual Clerk deployment, `DIS_DATABASE_URL`, restricted application role and `DIS_PUBLIC_ORIGIN` using the existing operator procedure; do not replace working configuration or infer readiness from environment-variable presence. The existing code rejects retired Neon database hosts. No private Google account connection is inherited from ChatGPT.

## 3. CMS setup

Request an authorized key through [CMS Marketplace API](https://developer.cms.gov/marketplace-api). CMS documents a 60-day key lifecycle with replacement keys sent automatically; the operator must update the protected server value when the issued key changes. Configuration can remain present even when a key has expired or been rejected, so the connection center deliberately separates configured from verified.

The adapter uses the documented API host and explicit coverage year, asks for ZIP-to-county resolution when needed, and retains multiple counties instead of assuming the first. It checks supported years before requesting bounded plan results. State-based exchanges and unverified years retain their official route. Plan previews expose returned cost dimensions and source links. Missing values are unknown; they are not free coverage.

An optional financial-help scenario sends ephemeral household information only with the person’s explicit choice and supported household assumptions. It uses the provider’s returned estimates; it does not invent local subsidy calculations. Requests and quotes are excluded from the saved private checklist. The public API route also limits request size and concurrent work. Provider quota, authorized usage limits and monitoring must be checked at activation; process-local concurrency is not a cross-instance rate-limit guarantee.

### Controlled CMS acceptance

1. Confirm the key was issued for the intended use and the current provider specification still matches the adapter.
2. Use a sanitized test scenario with no real identifiers. Verify supported year, a ZIP spanning multiple counties, explicit county selection and a known federal-platform state.
3. Compare returned plan identifiers, year, monthly premium and individual/family/network cost terms against the exact official plan documentation. Check zero, missing, ineligible and partial-result handling.
4. Exercise the optional supported financial-help scenario. Verify that income, ages and quote data are absent from saved checklist records, client storage, URLs, exports and routine logs.
5. Confirm Connecticut follows its official state marketplace for 2027 and another unverified coverage year does not inherit 2027 routing.
6. Check revoked/expired key, provider rejection, rate limit, slow body, malformed response and provider outage. Each should preserve the user’s preparation and offer an official route without a substitute quote.
7. Record the actual provider test time, candidate revision, test scenario classification, observed response and independent comparison. No key or sensitive household body belongs in the receipt.

Passing these checks supports a bounded preview capability. It does not authorize the platform to perform direct enrollment, determine eligibility, bind a policy or assure access to a clinician. Qualified assisters, the official exchange and the insurer keep their respective responsibilities.

## 4. Google Drive setup

Use a dedicated service account for a shared organization intake folder whose contents are authorized for the organization’s contributing members. An active contributor who knows a direct-child file ID can request its capture through that service identity. The adapter does not verify that person’s own Google Drive ACL; confidential or personal intake requires a separately authorized per-user/file workflow that is not implemented here. Enable the Drive API, obtain the account email and RSA private key, and let Terry enter the required settings. The folder owner shares only the designated folder with that service identity as a reader. Do not enable domain-wide delegation or impersonation. Do not use an account that already has broad unrelated Drive access.

Google’s `drive.readonly` scope is a read-only API scope, not a provider-enforced one-folder scope. The dedicated account’s actual sharing grants plus the application’s exact organization and direct-parent checks establish the intended boundary. Audit both. The connector does not list the folder, invite contributors, alter permissions, write files, publish material or synchronize in the background. Contributors supply the link to the specific item they intend to review.

Each capture obtains a temporary token using a freshly signed service-account assertion, then checks metadata before and after a complete download/export. It preserves file ID, version, modified/capture times, representation, byte count and content hash. A changed source during capture fails visibly. The limit is256 KiB for the complete supported representation; no silent truncation is retained.

Google Docs export as plain text. Layout, figures, comments, attachments and native revision history are not preserved, and the limitation travels with the capture. Sheets export as XLSX and Slides as PDF. Binary captures stay author-private and cannot be submitted or downloaded from the review UI until the existing approved scanning/custody path is connected. A contributor can use a source link and clearly identified review text meanwhile. An approval of that text does not approve unreviewed original contents.

### Controlled Drive acceptance

1. Confirm the selected service identity has only the intended folder grant and is bound to the intended platform organization.
2. Capture a sanitized Google document directly in that folder. Compare its exported text, provider version, representation notice and hash with the intended source.
3. Try an unrelated folder, nested file, shortcut, unsupported type, oversized file, wrong organization and a file without download access. Verify no shared snapshot appears.
4. Edit the test source during capture and after submission. Verify a partial/changed capture is rejected and an older approval cannot attach to a new version.
5. Remove the provider’s file/folder grant and rotate the signing key using the provider’s authorized process. Verify capture fails safely and the last accepted snapshot remains historical evidence, not current availability.
6. Capture a complete supported binary into the private archive. Verify service and SQL deny submission and downloads while its scan is missing, failed, rejected or expired. Through the separately operated scanner, record a current clean receipt for its exact hash and bytes; verify permitted submission and exact-file download, then source-change, expiry and revocation denials. A file hash, queue entry or archive is not a scan receipt. Use [the document intake operator procedure](panorama-document-intake.md).
7. Approve and release an exact sanitized text snapshot, recheck it, then withdraw access or authority. Verify the current availability label reflects the hold. Source monitoring is explicit; there is no automatic continuous watch. A Drive check older than 24 hours makes availability stale.

## 5. Owner and delegate setup

The owner record is separate from the technical workspace administrator. Use `scripts/contribution-owner.ts` plan/apply/verify and the evidence contract in `apps/dis-platform/lib/contributions-owner-setup.ts` through the approved database operator path. A protected request file, its reviewed digest and the declared exact source revision are required. The tool does not authenticate identity evidence or sign its receipt. An application administrator cannot bootstrap themselves as owner.

Before provisioning, independently verify the exact organization UUID, Terry’s authenticated subject ID, active membership, authority evidence reference, verifier and verification time, and any expiry. A display name or email guess is insufficient. Inspect the existing row first. Parameterized provisioning must return exactly one row; an existing conflicting root requires investigation, not automatic replacement. No such production row has been created by this implementation.

After setup, Terry can issue a bounded delegation for an evidence, tool or service lane, a named use, permitted actions and an expiry. Confirm root revocation invalidates derived grants; expired/deactivated delegates cannot approve or release; and ordinary admins cannot create or alter the root. Approval requires a reviewed exact snapshot, stated conditions, an active maintainer and review/expiry dates. Distribution is a separate action. Public-resource intent does not publish an artifact to the internet.

## 6. Database migration and recovery

Migrations 011–016 are additive. The existing execution-schema runner now uses an eleven-file, SHA-256-pinned bundle (006–016), preserves reviewed historical prefixes, checks restricted-role privileges and fingerprints policies, functions, columns, constraints, roles and triggers. The operating additions cover connection evidence, document quarantine/scanning, household helper records and shared preview capacity. The migration does not run automatically when the app starts.

In the reviewed source checkout, run `node --import tsx scripts/execution-schema.ts plan` from `apps/dis-platform`. It reports the proposed bundle without contacting a database. An authorized operator reviews that digest and the exact source revision, takes/validates the appropriate backup and restore procedure, and only then uses the existing migration command with the reviewed digest and operator connection. The application role cannot apply the migration or write owner authority.

After an authorized apply, run the existing read-only verify command through the restricted application role. Require `schemaReady`, `privateCouncilQuotaReady`, `contributionSchemaReady`, `familyCoverageSchemaReady`, `integrationAcceptanceSchemaReady`, `documentScanSchemaReady`, `coverageHandoffSchemaReady` and `marketplaceCapacitySchemaReady` together. The pre-deploy check rejects older bundles for this release. A schema receipt is separate from actual owner provisioning, scanner deployment and provider verification.

Test an old reviewed 010 installation upgrade in isolation, retain existing control data and receipt, restart, read back both new workflows, and deny cross-user/tenant access. The rollback test should prove transaction atomicity when a statement fails. A production rollback or restore plan must be rehearsed in the approved environment; destructive down-migrations and deletion of user data are not an automatic recovery strategy.

## 7. Human rehearsal and measurable release

Use the full MAP–GAP report and its participant protocol. Begin with sanitized examples. Recruit actual first-time participants; synthetic personas and automated Chromium checks are not human acceptance. Ask families to explain estimate versus official eligibility, confirm that their preparation survives the transition, and distinguish planned help from accepted service. Ask contributors and delegates to explain exactly what was submitted, approved and distributed. Include access barriers, contrary feedback and failed attempts.

Record each gate separately: source implemented; unit/contract/native checks; independent review; source merge; deployment; live identity/database; credentialed Google/CMS exchange; first-time user/partner acceptance; observed benefit and sustainment. The repository requires HoundDog plus Cursor Bugbot or a concrete owner-approved equivalent for source merge. An internal agent review is not silently substituted for that named gate. Live seeded-trial and participant requirements remain open until actually performed.

## 8. Receipt fields

A receipt should record candidate commit, dependency lock identity, tested file hashes, date/time, environment, synthetic versus live classification, test commands/results, provider source/version, actor/authority evidence reference, limitations, correction owner and retest result. Keep secrets and private application bodies out. A failed attempt remains part of the record; a later pass identifies what changed and what was rerun.

The platform can already tell a complete story about preparation, review, responsibility and recovery. Claims about improved coverage, cost, access or health wait for the defined field evaluation. If a receiver has no capacity, record and own that gap rather than marking the pathway successful.

## References

- CMS. *Marketplace API*: https://developer.cms.gov/marketplace-api
- CMS. *API specification*: https://developer.cms.gov/marketplace-api/api-spec
- CMS. *States by Marketplace Type for Plan Year 2027*: https://www.cms.gov/marketplace/in-person-assisters/training-webinars/training/marketplaces-map
- Google. *Using OAuth 2.0 for Server to Server Applications*: https://developers.google.com/identity/protocols/oauth2/service-account
- Google. *Download and export files*: https://developers.google.com/workspace/drive/api/guides/manage-downloads
- W3C WAI. *Involving Users in Evaluating Web Accessibility*: https://www.w3.org/WAI/test-evaluate/involving-users/
