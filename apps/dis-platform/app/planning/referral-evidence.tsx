import {validateReferralStatusPayload, type ReferralStatusPayload} from '../../lib/iss-referral-payload';

// Read-only review guidance. Current authorization and record access remain server responsibilities.
const review: Record<ReferralStatusPayload['status'], string> = {
  submitted: 'The sender should check for acknowledgment by the agreed deadline. If nobody replies, review the backup with the person.',
  acknowledged: 'Receipt alone leaves responsibility with the sender. Confirm who accepts the task and by when.',
  accepted: 'Identify the accepting person, expected service date and backup. Confirm that the arrangement still works for the participant.',
  declined: 'Keep the need open. The sender should check the reason and agree on a feasible alternative with the participant.',
  failed: 'Keep the need open. Check what failed before trying again. The sender should confirm a backup and review date.',
  cancelled: 'Check why the request ended. Respect a withdrawal. Do not restart or share the request without permission.',
  participant_confirmed: 'Check what the participant confirmed. An appointment, attendance and a change in their situation are different facts.',
  resolved: 'Check service evidence and the participant’s own account separately. If the need persists, reassess the plan and agree on another check.',
};

function label(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : 'Not recorded';
}

export default function ReferralEvidence({record}:{record:any}) {
  const body = record?.body;
  if (body?.referralReport?.schemaVersion !== 'iss.referral-status.v1') return null;
  // Validate against the retained acceptance instant so replay is deterministic.
  const at = label(body.acceptedAt);
  const result = validateReferralStatusPayload(body.referralReport, {nowMs: Date.parse(at)});
  if (!result.ok || body.claimValidation !== 'SOURCE_REPORTED_NOT_INDEPENDENTLY_VERIFIED') {
    return <section aria-label="Received referral evidence"><h4>Report needs review</h4>
      <p>Check the original report and acceptance record before relying on this status. Keep the outcome unverified.</p>
    </section>;
  }
  const report = result.value;
  return <section aria-label="Received referral evidence" style={{overflowWrap:'anywhere'}}>
    <h4>Referral status reported by the source</h4>
    <p>This report has not been independently verified as a delivered service or improved outcome.</p>
    <dl>
      <dt>Source</dt><dd>{label(body.federation?.sourceAppId)} · {label(body.federation?.sourceTenantId)}</dd>
      <dt>Reported status</dt><dd>{report.status}</dd>
      <dt>Source observation time</dt><dd>{report.observedAt}</dd>
      <dt>Referral identifier</dt><dd>{report.referralId}</dd>
      <dt>Accepted into this private record by</dt><dd>{label(body.acceptedBy)} · {at}</dd>
      <dt>Source note</dt><dd>{label(report.note)}</dd>
    </dl>
    <h5>What still needs checking?</h5>
    <p>Use the current consent and latest record before taking action. {review[report.status]}</p>
    <p>Confirm the responsible person and next review date in the existing workflow. This view sends no message and closes no task.</p>
    <details><summary>Trace the exact source and transfer</summary><pre className="org-json">{JSON.stringify({sourceEvidence:report.evidence,custody:body.federation,claimValidation:body.claimValidation},null,2)}</pre></details>
  </section>;
}
