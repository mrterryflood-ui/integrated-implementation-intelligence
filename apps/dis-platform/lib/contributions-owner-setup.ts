/** Operator preparation only. This module neither connects to a database nor executes SQL.
 * It is deliberately not exposed through an application route or admin UI.
 * Root identity must be independently matched to Terry's authenticated subject and
 * organization-specific authorization record; names, email guesses and roles are insufficient.
 */
export const CONTRIBUTION_OWNER_SETUP = {
 requiredEvidence:['Exact organization UUID','Terry’s verified authenticated subject ID','Organization-specific authority record reference','Identity/authority verifier and actual verification time','Expiry if the authority is time-bounded'],
 operatorBoundary:'Use the existing approved database operator path, after migration 011 review. Never use or elevate the application role, print credentials, change membership, or infer identity from a display name. No root is provisioned automatically.',
 inspectSql:`SELECT o.id,o.name,m.subject_id,m.display_name,m.role,m.active,r.id AS root_id,r.subject_id AS root_subject,r.authority_reference,r.verified_at,r.expires_at,r.revoked_at
FROM dis_organizations o JOIN dis_organization_members m ON m.organization_id=o.id
LEFT JOIN dis_contribution_roots r ON r.organization_id=o.id WHERE o.id=$1 AND m.subject_id=$2;`,
 provisionSql:`INSERT INTO dis_contribution_roots(organization_id,subject_id,authority_reference,verified_by,verified_at,expires_at)
SELECT m.organization_id,m.subject_id,$3,$4,$5::timestamptz,$6::timestamptz FROM dis_organization_members m
WHERE m.organization_id=$1 AND m.subject_id=$2 AND m.active AND m.role<>'viewer'
AND $5::timestamptz<=now() AND ($6::timestamptz IS NULL OR $6::timestamptz>now())
RETURNING id,organization_id,subject_id,authority_reference,verified_by,verified_at,expires_at;`,
 verification:'Require exactly one returned row. A duplicate root is a conflict requiring investigation, not an automatic replacement. With the ordinary application identity, verify the owner sees the recorded root and can create only scoped, expiring delegations; separately verify a technical administrator cannot provision or change the root.',
 revokeSql:'UPDATE dis_contribution_roots SET revoked_at=now() WHERE organization_id=$1 AND id=$2 AND revoked_at IS NULL RETURNING id,organization_id,revoked_at;',
 recovery:'Root revocation blocks its derived delegations and recorded availability. Preserve the old authority evidence. Correct identity/expiry through the separately authorized operator procedure; never silently bootstrap a replacement through the app.',
 connectedAcceptance:[
  'Verify the real owner subject and active organization membership without sharing identity credentials.',
  'Provision only the reviewed organization-specific root; read back its exact evidence fields.',
  'Create a synthetic author draft. Prove a second member and administrator cannot read it.',
  'Submit one sanitized synthetic snapshot, record a review, approve its exact named use, and record internal distribution.',
  'Revoke a scoped delegate between approval and release; verify release is denied. Test expiry, membership revocation and cross-organization denial.',
  'Configure the read-only service account and designated intake folder; capture a synthetic Google document, then edit it and remove access. Verify changed/inaccessible sources block approval and release.',
  'Restart the approved candidate service and resume the same records; verify immutable snapshots, audit and feedback persist.',
  'Keep these source/fixture/connected observations separate from actual first-time human acceptance and any separately authorized production deployment.'
 ]
} as const;

export const CONTRIBUTION_DRIVE_SETUP = {
 credentialVariables:['DIS_GOOGLE_DRIVE_ORGANIZATION_ID','DIS_GOOGLE_DRIVE_FOLDER_ID','DIS_GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL','DIS_GOOGLE_DRIVE_PRIVATE_KEY'],
 authorization:'Enable the Drive API for the selected service account. The owner separately shares only the designated intake folder with that service account as a reader. Do not enable domain-wide delegation or share unrelated folders. The connector itself never changes permissions.',
 scope:'https://www.googleapis.com/auth/drive.readonly',
 scopeLimit:'Google’s read-only scope applies to files accessible to the service account; it is not a provider-enforced single-folder scope. A dedicated account with only the intake-folder grant plus application checks for direct parent and exact organization limits the boundary. Audit provider permissions during setup.',
 representation:'Text representations are limited to 256 KiB; complete supported binary representations are limited to 20 MiB and retained through the existing owner-private archive. Google Docs use plain text, Sheets XLSX, Slides PDF. Plain text, Markdown, CSV, JSON, PDF, DOCX, XLSX and PPTX originals are supported. Google exports exclude native revision history and representation-specific details.',
 binaryBoundary:'Binary originals remain in private quarantine. Submission, approval, internal distribution and exact-file download require a current clean scan receipt bound to the exact stored bytes and current source. A queue entry or configured connection is not a scan. The scanner must still be deployed and accepted through the protected operator procedure.',
 refresh:'A newly signed one-hour service-account assertion obtains a temporary token for each capture. No static bearer token, token persistence, impersonation, folder enumeration, permission change or automatic synchronization.',
 sourceRecheck:'Metadata is checked before and after full capture. Approval and distribution recheck source version, representation and byte hash. Explicit later checks can put historical distribution on hold; no continuous monitoring is claimed. A 24-hour-old check makes Drive-backed availability stale.',
 keyHandling:'Enter credentials only through the existing protected host secret store at the authorized setup step. Never paste keys in contribution text, URLs, screenshots, test receipts, source files or chat. Presence booleans are configuration evidence only.'
} as const;
