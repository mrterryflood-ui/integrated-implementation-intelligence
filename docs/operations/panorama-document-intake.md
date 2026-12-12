# Panorama complete-document intake and scanning

**Source implementation; provider and operator acceptance remain separate.** The candidate adds complete ordinary-document custody, a scan queue, a separately privileged scanner worker and exact-file review/download. No ClamAV daemon, signatures, scanner login, schedule or production acceptance was created by this source change. A queued file cannot pass as clean.

## People and operating scope

The contributor chooses a complete original, prepares the accompanying review explanation, confirms rights and explicitly submits an exact version. The operator maintains the private archive and scanner. Terry or a current scoped delegate retains approval and internal distribution authority. A scanner verdict grants neither authority nor scientific validation.

Existing original storage remains owner-private and limited to 100 MiB. The new shared document-review path accepts a single complete file of at most 20 MiB: PDF, DOCX, XLSX, PPTX, TXT, Markdown, CSV or JSON. Its smaller bound controls scanning and complete-byte verification; it does not increase storage quotas. Existing trusted-production-upload allowlisting remains enforced. Macros, encrypted content, excessive recursion and any scan failure require a replacement or a separately reviewed process; do not waive the result in the application.

Drive uses the existing organization-bound service account and directly shared intake folder. Text representations remain limited to 256 KiB. Complete supported binary representations may be up to 20 MiB, subject also to the provider's own export limits. Google Docs remain plain-text exports; Sheets export XLSX and Slides export PDF. Capture preserves representation limitations. This is the intake service's access, not each human's personal Drive ACL.

## End-to-end custody

1. Native originals use the existing reservation → restricted upload → complete size/hash receipt → private archive. Drive binaries use that same path. Binary bytes never enter the contribution JSON or HTML.
2. Drive provenance is committed with its original reservation before object storage. A draft race cannot remove the original file's provenance or turn its future attachment into an unverified native source. A partial or uncertain upload retains its existing recoverable reservation; it is not silently retried or deleted.
3. The contributor attaches an author-owned archived original. A scan request binds organization, owner, original ID, complete size and SHA-256. There can be only one pending/running request per original.
4. The separately scoped worker claims one request, reads the private stored file and verifies its complete bytes. It sends those bytes through ClamAV INSTREAM; no path from a user becomes a scanner or shell command.
5. A receipt records engine/signature identity, signature time, scan time, exact bytes/hash, result and expiry. The latest receipt controls. Failure is `UNAVAILABLE`, distinct from `REJECTED`; neither is clean. Receipts cannot be edited or deleted by the app or worker.
6. Submission, approval and release require a current clean receipt for the exact original and its author. Database guards preserve Drive provenance. The human still reviews the contents, methods, rights and limits.
7. Downloads verify current membership, exact version, scan status, withdrawal/suspension, and release authority/maintenance where applicable. A Drive original also receives a fresh Drive permission/version/hash check. Stored bytes are completely verified before any response body is returned; authorization is checked again before response. Files download as attachments, without inline active content.

The existing owner-only original-download endpoint retains its separate archive contract. Shared metadata does not make a reviewer an original owner: the owner filter remains mandatory and is tested at the registered endpoint. An owner's archived original is not thereby an approved or scanned contribution.

## Scanner deployment contract

Use an already authorized operator host with enough measured capacity for its ClamAV version and signature database. The web app's present CPU/memory allocation is not evidence that it can safely cohost a scanner. Begin with one worker process, observe memory/CPU and completion time, and retain queues when capacity is unavailable. Do not create a paid service merely to satisfy this document.

ClamAV's TCP protocol is unauthenticated. This implementation accepts only `127.0.0.1` or `::1`; public names, private LAN addresses and Railway internal hostnames are rejected. Run the worker beside a privately supervised daemon, protect that host and keep the daemon socket off public networks. The app never connects to the daemon. The official [scanning documentation](https://docs.clamav.net/manual/Usage/Scanning.html) describes this transport limitation; [protocol documentation](https://docs.clamav.net/manual/Usage/ClamdProtocol.html) specifies INSTREAM framing and response termination.

Review the installed engine's configuration against the current [official configuration reference](https://docs.clamav.net/manual/Usage/Configuration.html) and [maintained example](https://github.com/Cisco-Talos/clamav/blob/main/etc/clamd.conf.sample). The following is the proposed bounded-document profile, not evidence it has been activated:

```text
TCPAddr 127.0.0.1
TCPSocket 3310
MaxThreads 1
MaxQueue 2
StreamMaxLength 20M
MaxFileSize 20M
MaxScanSize 100M
MaxRecursion 10
MaxFiles 1000
MaxScanTime 45000
ScanArchive yes
ScanPDF yes
ScanOLE2 yes
ScanHTML yes
HeuristicAlerts yes
AlertEncrypted yes
AlertOLE2Macros yes
AlertExceedsMax yes
```

Set `TZ=UTC` on the daemon process as well as the worker. The version response's date has no zone; the application interprets it under that explicit deployment contract. Keep signature updates active through the operator's supported FreshClam installation. The adapter rejects unknown/malformed version information, signatures older than 48 hours, changed engine/definitions during a scan, multiple result records, errors and timeouts. A clean receipt is valid for at most 24 hours and never beyond 48 hours after its recorded signature timestamp. These durations are application policy, not ClamAV efficacy claims. Expiry blocks shared use until a fresh scan; it does not erase the archive.

Before setting the configuration-accepted marker, the operator must inspect the actual daemon startup/configuration, record the installed supported engine, confirm UTC, and prove the proposed bounded profile with harmless representative files, encrypted/macro/container-limit negatives and the official antivirus test fixture under approved conditions. A clean result does not establish exhaustive inspection of every possible format or absence of all malicious content.

## Restricted database identity and command

Migration014 creates `dis_document_scanner` as a nonlogin, noninheriting, nonsuperuser, non-bypass role. It can read originals needed for scanning, claim/finalize requests and append receipts. It cannot modify contribution decisions, original files, member roles or owner/delegation authority. The app cannot assume this role or write receipts. An existing unsafe role causes migration failure rather than a silent permission reset.

Before the complete migration/catalog receipt is pinned, the database operator prepares the strict scanner role and an approved separate login permitted to `SET ROLE dis_document_scanner`, without app membership, broad inherited grants, `CREATEROLE`, superuser or RLS bypass. If the scanner remains unconfigured, migration014 may create the empty nonlogin role; adding a worker login/grant later requires a reviewed catalog migration and refreshed receipt. Incoming worker grants are part of the schema fingerprint; the scanner role itself may not be a member of another role. Use the existing secure credential-management procedure; do not paste a password into source, command history or this document. `DIS_DOCUMENT_SCAN_DATABASE_URL` belongs only on that operator worker. It is not a web-app variable or Terry's CMS/Drive key.

The worker needs the already approved private Railway object-store configuration for its exact archive and the following nonsecret settings:

```text
DIS_CLAMAV_HOST=127.0.0.1
DIS_CLAMAV_PORT=3310
DIS_CLAMAV_TIMEZONE=UTC
DIS_CLAMAV_CONFIG_ACCEPTED=bounded-documents-v1
```

Run from `apps/dis-platform` with the separately provisioned credential supplied through the operator environment:

```sh
node --import tsx scripts/document-scan-worker.ts --once
```

The packaged runtime command is:

```sh
node build/document-scan-worker.mjs --once
```

Each command processes at most one queued original and returns only request/receipt identifiers and result codes. There is no automatic scheduling. The next operator invocation marks an abandoned running request older than five minutes as failed; the contributor may queue a fresh request. No retry overwrites a receipt. Monitor pending age and failure codes through the private operator database, and tell the contributor when the service is unavailable. Do not promise a turnaround before workload has been observed.

## Acceptance and maintenance

The local test suite covers the real SQL/RLS model, registered legacy owner-download denial, complete-byte corruption, app/scanner role separation, immutable receipts, expiry, rejected/unavailable scans, membership/withdrawal and Drive provenance. A loopback TCP fixture validates framing, exact bytes and a misleading first-OK/second-finding response. These are synthetic scanner responses, not an actual ClamAV engine or live storage/Drive acceptance.

After provider/identity/database prerequisites are connected, witness a contributor upload/capture, pending state, real scanner result, exact-version submission, reviewer download, owner decision and adverse/revocation cases. Record actual engine/configuration, source revision, deployment, receipt IDs and first-time participant observations separately. Refresh signatures; repeat affected acceptance after engine/configuration/storage/permission changes. Revoke the worker login or stop the daemon to contain a scanner problem; missing fresh evidence keeps document sharing closed while text/link contributions remain usable. Preserve originals, provenance and receipts for investigation. Roll back application source through the reviewed release path without deleting additive custody tables.
