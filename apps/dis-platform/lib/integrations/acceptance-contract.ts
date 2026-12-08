/** Browser-safe acceptance vocabulary. A recorded review is not independent certification. */
export const INTEGRATION_PROVIDERS=['cms_marketplace','google_drive'] as const;
export type IntegrationProvider=typeof INTEGRATION_PROVIDERS[number];
export const INTEGRATION_ACCEPTANCE_VERSION='panorama.integration-acceptance.v1';
export const INTEGRATION_CHECKS={
 cms_marketplace:[
  ['county_year_and_cost_review','Review the returned year, county, plan and cost fields against CMS. Missing values remain unknown.'],
  ['official_route_and_estimate_limits','Verify state routing and that estimates cannot be confused with enrollment or an eligibility determination.'],
  ['provider_error_and_rate_limit','Execute invalid-key, provider-error and capacity-limit cases; verify the official alternative remains usable.'],
  ['timeout_and_recovery','Execute a timeout or interrupted response, then recover without a fabricated quote or duplicate action.'],
  ['data_minimization_and_no_secret_output','Inspect the actual request, logs and saved record: no real household data or credentials enter this acceptance receipt.']
 ],
 google_drive:[
  ['designated_shared_intake_access','Verify the dedicated service account has only the intended shared intake access and that members may see its contents.'],
  ['outside_folder_and_other_org_denied','Execute outside-folder, shortcut and wrong-organization cases; confirm capture is denied.'],
  ['source_change_and_access_revocation','Change the synthetic file and remove its access; confirm stale or inaccessible sources cannot be approved or released.'],
  ['timeout_and_recovery','Interrupt a synthetic capture, then recover with no partial or duplicate snapshot.'],
  ['representation_and_custody_limits','Inspect the captured representation and file-size boundary. Verify binary sharing requires its separate clean-scan custody evidence.']
 ]
} as const;
export type AcceptanceBinding={environmentId:string;deploymentId:string;sourceRevision:string;configurationSha256:string;protocol:string};
export type IntegrationObservation={id:string;provider:IntegrationProvider;state:'observed_success'|'observed_failure';observed_at:string;result:Record<string,unknown>;binding:AcceptanceBinding};
export type IntegrationReview={id:string;observation_id:string;provider:IntegrationProvider;created_at:string;expires_at:string;evidence_reference:string;evidence_sha256:string;checks:{id:string;result:'passed';executedAt:string}[];evidence_kind:'owner_attestation';revoked_at:string|null};
export type IntegrationStatus={provider:IntegrationProvider;configured:boolean;bindingReady:boolean;liveVerified:boolean;state:'SETUP_REQUIRED'|'DEPLOYMENT_IDENTITY_REQUIRED'|'NOT_OBSERVED'|'EXCHANGE_FAILED'|'REVIEW_REQUIRED'|'RECORDED_ACCEPTANCE'|'STALE'|'REVOKED';notice:string;binding:AcceptanceBinding|null;observation:IntegrationObservation|null;review:IntegrationReview|null};
export type IntegrationAcceptanceWorkspace={canRecord:boolean;statuses:IntegrationStatus[];notice:string};
