-- Additive acceptance history. No owner identity, credential or provider call is created here.
-- Application roles cannot update/delete history or provision decision authority.
CREATE TABLE dis_integration_observations (
 id uuid PRIMARY KEY, organization_id uuid NOT NULL REFERENCES dis_organizations(id),
 provider text NOT NULL CHECK(provider IN ('cms_marketplace','google_drive')),
 observer_subject text NOT NULL, root_id uuid NOT NULL REFERENCES dis_contribution_roots(id),
 environment_id text NOT NULL CHECK(length(environment_id) BETWEEN 1 AND 160),
 deployment_id text NOT NULL CHECK(length(deployment_id) BETWEEN 1 AND 160),
 source_revision text NOT NULL CHECK(source_revision~'^[a-f0-9]{40}$'),
 configuration_sha256 text NOT NULL CHECK(configuration_sha256~'^[a-f0-9]{64}$'),
 protocol text NOT NULL CHECK(protocol='panorama.integration-acceptance.v1'),
 fixture_sha256 text NOT NULL CHECK(fixture_sha256~'^[a-f0-9]{64}$'),
 state text NOT NULL CHECK(state IN ('observed_success','observed_failure')),
 result jsonb NOT NULL CHECK(jsonb_typeof(result)='object' AND octet_length(result::text)<=2048),
 observed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(id,organization_id),FOREIGN KEY(organization_id,observer_subject) REFERENCES dis_organization_members(organization_id,subject_id)
);
CREATE INDEX dis_integration_observation_recent ON dis_integration_observations(organization_id,provider,observed_at DESC,id);
CREATE TABLE dis_integration_acceptances (
 id uuid PRIMARY KEY,organization_id uuid NOT NULL REFERENCES dis_organizations(id),
 observation_id uuid NOT NULL,provider text NOT NULL CHECK(provider IN ('cms_marketplace','google_drive')),
 reviewer_subject text NOT NULL,root_id uuid NOT NULL REFERENCES dis_contribution_roots(id),
 evidence_kind text NOT NULL DEFAULT 'owner_attestation' CHECK(evidence_kind='owner_attestation'),
 evidence_reference text NOT NULL CHECK(evidence_reference~'^docs/assurance/[A-Za-z0-9_./-]+$' AND length(evidence_reference)<=240 AND evidence_reference NOT LIKE '%..%'),
 evidence_sha256 text NOT NULL CHECK(evidence_sha256~'^[a-f0-9]{64}$'),
 checks jsonb NOT NULL CHECK(jsonb_typeof(checks)='array' AND jsonb_array_length(checks)=5),
 created_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL,
 UNIQUE(id,organization_id),FOREIGN KEY(observation_id,organization_id) REFERENCES dis_integration_observations(id,organization_id),
 FOREIGN KEY(organization_id,reviewer_subject) REFERENCES dis_organization_members(organization_id,subject_id)
);
CREATE INDEX dis_integration_acceptance_recent ON dis_integration_acceptances(organization_id,provider,created_at DESC,id);
CREATE TABLE dis_integration_revocations (
 id uuid PRIMARY KEY,organization_id uuid NOT NULL REFERENCES dis_organizations(id),acceptance_id uuid NOT NULL UNIQUE,
 revoked_by text NOT NULL,reason text NOT NULL CHECK(reason IN ('operator_hold','evidence_invalid','permissions_changed','configuration_changed','source_changed')),
 revoked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(acceptance_id,organization_id) REFERENCES dis_integration_acceptances(id,organization_id),
 FOREIGN KEY(organization_id,revoked_by) REFERENCES dis_organization_members(organization_id,subject_id)
);
CREATE FUNCTION dis_integration_observation_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.observed_at<now() OR NEW.observed_at>clock_timestamp() OR NEW.observer_subject IS DISTINCT FROM current_setting('dis.subject_id',true)
  OR NEW.root_id IS DISTINCT FROM public.dis_contribution_root(NEW.organization_id,NEW.observer_subject)
 THEN RAISE EXCEPTION 'Current verified owner and server observation time are required'; END IF;
 IF NEW.result->>'kind' IS DISTINCT FROM 'server_exchange' OR NEW.result->>'data' IS DISTINCT FROM 'synthetic_fixture'
  OR NEW.result-ARRAY['kind','data','code','countyCount','planCount','year','representationMime','bytes','contentSha256']<>'{}'::jsonb
 THEN RAISE EXCEPTION 'Only minimized server exchange evidence is retained'; END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION dis_integration_acceptance_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE observation public.dis_integration_observations;required text[];seen text[];item jsonb;
BEGIN
 IF NEW.created_at<>now() OR NEW.reviewer_subject IS DISTINCT FROM current_setting('dis.subject_id',true)
  OR NEW.root_id IS DISTINCT FROM public.dis_contribution_root(NEW.organization_id,NEW.reviewer_subject)
  OR NEW.expires_at<=now() OR NEW.expires_at>now()+interval '30 days'
 THEN RAISE EXCEPTION 'Current verified owner, current record time and expiry within 30 days are required'; END IF;
 SELECT * INTO observation FROM public.dis_integration_observations WHERE id=NEW.observation_id AND organization_id=NEW.organization_id;
 IF NOT FOUND OR observation.provider<>NEW.provider OR observation.root_id<>NEW.root_id OR observation.state<>'observed_success'
  OR observation.observed_at<now()-interval '24 hours' OR observation.observed_at>now()
 THEN RAISE EXCEPTION 'A successful recent server observation in the same authority scope is required'; END IF;
 IF EXISTS(SELECT 1 FROM public.dis_integration_observations n WHERE n.organization_id=NEW.organization_id AND n.provider=NEW.provider AND n.observed_at>observation.observed_at)
 THEN RAISE EXCEPTION 'Review the latest observed exchange before recording acceptance'; END IF;
 IF EXISTS(SELECT 1 FROM public.dis_integration_revocations r JOIN public.dis_integration_acceptances a ON a.id=r.acceptance_id AND a.organization_id=r.organization_id
 WHERE r.organization_id=NEW.organization_id AND a.provider=NEW.provider AND r.revoked_at>=observation.observed_at)
 THEN RAISE EXCEPTION 'A fresh controlled exchange after the latest withdrawal is required'; END IF;
 required:=CASE NEW.provider WHEN 'cms_marketplace' THEN ARRAY['county_year_and_cost_review','official_route_and_estimate_limits','provider_error_and_rate_limit','timeout_and_recovery','data_minimization_and_no_secret_output']
 ELSE ARRAY['designated_shared_intake_access','outside_folder_and_other_org_denied','source_change_and_access_revocation','timeout_and_recovery','representation_and_custody_limits'] END;
 SELECT array_agg(value->>'id' ORDER BY value->>'id') INTO seen FROM jsonb_array_elements(NEW.checks);
 IF NOT (seen @> required AND required @> seen) OR cardinality(seen)<>5 THEN RAISE EXCEPTION 'Every required case must be recorded exactly once'; END IF;
 FOR item IN SELECT * FROM jsonb_array_elements(NEW.checks) LOOP
  IF jsonb_typeof(item)<>'object' OR item-ARRAY['id','result','executedAt']<>'{}'::jsonb OR item->>'result' IS DISTINCT FROM 'passed'
   OR item->>'executedAt' IS NULL OR (item->>'executedAt')::timestamptz>now() OR (item->>'executedAt')::timestamptz<now()-interval '24 hours'
  THEN RAISE EXCEPTION 'Only actually executed recent passed cases may be attested'; END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE FUNCTION dis_integration_revocation_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.revoked_at<now() OR NEW.revoked_at>clock_timestamp() OR NEW.revoked_by IS DISTINCT FROM current_setting('dis.subject_id',true)
  OR public.dis_contribution_root(NEW.organization_id,NEW.revoked_by) IS NULL
 THEN RAISE EXCEPTION 'Only the current verified owner may revoke acceptance'; END IF;
 -- A waiting transaction cannot backdate a withdrawal ahead of an exchange
 -- completed while it was waiting for the organization lock.
 NEW.revoked_at:=clock_timestamp();
 RETURN NEW;
END $$;
CREATE TRIGGER integration_observation_guard BEFORE INSERT ON dis_integration_observations FOR EACH ROW EXECUTE FUNCTION dis_integration_observation_guard();
CREATE TRIGGER integration_acceptance_guard BEFORE INSERT ON dis_integration_acceptances FOR EACH ROW EXECUTE FUNCTION dis_integration_acceptance_guard();
CREATE TRIGGER integration_revocation_guard BEFORE INSERT ON dis_integration_revocations FOR EACH ROW EXECUTE FUNCTION dis_integration_revocation_guard();
ALTER TABLE dis_integration_observations ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_integration_observations FORCE ROW LEVEL SECURITY;
ALTER TABLE dis_integration_acceptances ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_integration_acceptances FORCE ROW LEVEL SECURITY;
ALTER TABLE dis_integration_revocations ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_integration_revocations FORCE ROW LEVEL SECURITY;
CREATE POLICY integration_observation_owner_read ON dis_integration_observations FOR SELECT USING(dis_contribution_root(organization_id,current_setting('dis.subject_id',true)) IS NOT NULL);
CREATE POLICY integration_observation_owner_add ON dis_integration_observations FOR INSERT WITH CHECK(root_id=dis_contribution_root(organization_id,current_setting('dis.subject_id',true)) AND observer_subject=current_setting('dis.subject_id',true));
CREATE POLICY integration_acceptance_owner_read ON dis_integration_acceptances FOR SELECT USING(dis_contribution_root(organization_id,current_setting('dis.subject_id',true)) IS NOT NULL);
CREATE POLICY integration_acceptance_owner_add ON dis_integration_acceptances FOR INSERT WITH CHECK(root_id=dis_contribution_root(organization_id,current_setting('dis.subject_id',true)) AND reviewer_subject=current_setting('dis.subject_id',true));
CREATE POLICY integration_revocation_owner_read ON dis_integration_revocations FOR SELECT USING(dis_contribution_root(organization_id,current_setting('dis.subject_id',true)) IS NOT NULL);
CREATE POLICY integration_revocation_owner_add ON dis_integration_revocations FOR INSERT WITH CHECK(dis_contribution_root(organization_id,current_setting('dis.subject_id',true)) IS NOT NULL AND revoked_by=current_setting('dis.subject_id',true));
REVOKE ALL ON dis_integration_observations,dis_integration_acceptances,dis_integration_revocations FROM PUBLIC,dis_app_safe;
GRANT SELECT,INSERT ON dis_integration_observations,dis_integration_acceptances,dis_integration_revocations TO dis_app_safe;
REVOKE ALL ON FUNCTION dis_integration_observation_guard(),dis_integration_acceptance_guard(),dis_integration_revocation_guard() FROM PUBLIC;
