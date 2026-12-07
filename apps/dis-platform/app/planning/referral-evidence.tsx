/** Source report renderer. A coordination status is neither a planning schema
 * nor evidence of diagnostic validity or participant benefit. */
export default function ReferralEvidence({record}:{record:any}){
 const body=record?.body,report=body?.referralReport;
 if(report?.schemaVersion!=='iss.referral-status.v1')return null;
 return <section aria-label="Received referral evidence"><h4>Referral status reported by the source</h4>
 <p>This report has not been independently verified as a delivered service or improved outcome.</p>
 <dl><dt>Source</dt><dd>{body.federation?.sourceAppId} · {body.federation?.sourceTenantId}</dd><dt>Reported status</dt><dd>{report.status}</dd><dt>Source observation time</dt><dd>{report.observedAt}</dd><dt>Referral identifier</dt><dd>{report.referralId}</dd><dt>Accepted into this private record by</dt><dd>{body.acceptedBy} · {body.acceptedAt}</dd></dl>
 <p>{report.note}</p><details><summary>Trace the exact source and transfer</summary><pre className="org-json">{JSON.stringify({sourceEvidence:report.evidence,custody:body.federation,claimValidation:body.claimValidation},null,2)}</pre></details>
 </section>;
}
