-- Candidate-only additive migration. Does not provision identity, authority or Drive access.
-- An operator separately verifies Terry's identity and authority evidence, then provisions
-- one root per organization. Application administrators have no root-write privilege.
CREATE TABLE dis_contribution_roots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL UNIQUE REFERENCES dis_organizations(id),
 subject_id text NOT NULL, authority_reference text NOT NULL CHECK(length(authority_reference) BETWEEN 12 AND 2000),
 verified_by text NOT NULL CHECK(length(verified_by)>0), verified_at timestamptz NOT NULL,
 expires_at timestamptz, revoked_at timestamptz,
 FOREIGN KEY(organization_id,subject_id) REFERENCES dis_organization_members(organization_id,subject_id)
);
CREATE TABLE dis_contribution_delegations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES dis_organizations(id),
 root_id uuid NOT NULL REFERENCES dis_contribution_roots(id), subject_id text NOT NULL, issued_by text NOT NULL,
 lane text NOT NULL CHECK(lane IN ('evidence','tool','service')),
 named_use text NOT NULL CHECK(named_use IN ('organization_library','public_resource')),
 permissions text[] NOT NULL CHECK(cardinality(permissions)>0 AND permissions <@ ARRAY['approve','release','suspend']::text[]),
 authority_reference text NOT NULL CHECK(length(authority_reference) BETWEEN 12 AND 2000),
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
 revoked_at timestamptz, revoked_by text, revocation_reason text,
 FOREIGN KEY(organization_id,subject_id) REFERENCES dis_organization_members(organization_id,subject_id),
 CHECK(expires_at>created_at)
);
-- These functions inspect the verified authority chain, never the technical admin role.
CREATE FUNCTION dis_contribution_root(p_org uuid,p_subject text) RETURNS uuid
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.id FROM public.dis_contribution_roots r JOIN public.dis_organization_members m
 ON m.organization_id=r.organization_id AND m.subject_id=r.subject_id
 WHERE public.dis_organization_role(p_org) IS NOT NULL AND r.organization_id=p_org AND r.subject_id=p_subject AND m.active AND m.role<>'viewer'
 AND r.verified_at<=clock_timestamp() AND r.revoked_at IS NULL AND (r.expires_at IS NULL OR r.expires_at>clock_timestamp())
$$;
CREATE FUNCTION dis_contribution_authority(p_org uuid,p_subject text,p_lane text,p_use text,p_permission text) RETURNS uuid
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT COALESCE(public.dis_contribution_root(p_org,p_subject),(
 SELECT d.id FROM public.dis_contribution_delegations d JOIN public.dis_contribution_roots r ON r.id=d.root_id
 JOIN public.dis_organization_members m ON m.organization_id=d.organization_id AND m.subject_id=d.subject_id
 WHERE d.organization_id=p_org AND d.subject_id=p_subject AND m.active AND m.role<>'viewer'
 AND d.lane=p_lane AND d.named_use=p_use AND p_permission=ANY(d.permissions)
 AND d.created_at<=clock_timestamp() AND d.expires_at>clock_timestamp() AND d.revoked_at IS NULL
 AND public.dis_contribution_root(p_org,r.subject_id)=d.root_id ORDER BY d.created_at DESC LIMIT 1))
$$;
REVOKE ALL ON FUNCTION dis_contribution_root(uuid,text),dis_contribution_authority(uuid,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dis_contribution_root(uuid,text),dis_contribution_authority(uuid,text,text,text,text) TO dis_app_safe;
ALTER TABLE dis_contribution_roots ENABLE ROW LEVEL SECURITY;
CREATE POLICY contribution_root_read ON dis_contribution_roots FOR SELECT USING(dis_organization_role(organization_id) IS NOT NULL);
ALTER TABLE dis_contribution_delegations ENABLE ROW LEVEL SECURITY;
CREATE POLICY contribution_delegation_read ON dis_contribution_delegations FOR SELECT USING(dis_organization_role(organization_id) IS NOT NULL);
CREATE POLICY contribution_delegation_add ON dis_contribution_delegations FOR INSERT WITH CHECK(issued_by=current_setting('dis.subject_id',true) AND root_id=dis_contribution_root(organization_id,issued_by));
CREATE POLICY contribution_delegation_revoke ON dis_contribution_delegations FOR UPDATE USING(dis_contribution_root(organization_id,current_setting('dis.subject_id',true)) IS NOT NULL OR subject_id=current_setting('dis.subject_id',true));
CREATE FUNCTION dis_contribution_delegation_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.created_at<>now() OR NEW.expires_at>now()+interval '366 days' OR NOT EXISTS(SELECT 1 FROM public.dis_organization_members m WHERE m.organization_id=NEW.organization_id AND m.subject_id=NEW.subject_id AND m.active AND m.role<>'viewer')
  THEN RAISE EXCEPTION 'Delegation requires an active member and expiry within one year'; END IF;
 ELSE
  IF (to_jsonb(NEW)-ARRAY['revoked_at','revoked_by','revocation_reason'])<>(to_jsonb(OLD)-ARRAY['revoked_at','revoked_by','revocation_reason']) OR OLD.revoked_at IS NOT NULL
   OR NEW.revoked_at IS DISTINCT FROM now() OR NEW.revoked_by IS DISTINCT FROM current_setting('dis.subject_id',true) OR length(COALESCE(NEW.revocation_reason,''))<5
  THEN RAISE EXCEPTION 'Delegation is immutable except one attributable revocation'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER contribution_delegation_guard BEFORE INSERT OR UPDATE ON dis_contribution_delegations FOR EACH ROW EXECUTE FUNCTION dis_contribution_delegation_guard();

CREATE TABLE dis_contribution_drafts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid NOT NULL REFERENCES dis_organizations(id),author_subject text NOT NULL,
 version integer NOT NULL DEFAULT 1 CHECK(version>0), payload jsonb NOT NULL CHECK(octet_length(payload::text)<=786432),
 digest text NOT NULL DEFAULT '' , created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,organization_id)
);
CREATE TABLE dis_contribution_draft_versions (
 draft_id uuid NOT NULL,organization_id uuid NOT NULL,version integer NOT NULL,payload jsonb NOT NULL,digest text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(draft_id,version),FOREIGN KEY(draft_id,organization_id) REFERENCES dis_contribution_drafts(id,organization_id)
);
CREATE FUNCTION dis_contribution_draft_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' AND NEW.version<>1 THEN RAISE EXCEPTION 'Draft starts at version one'; END IF;
 IF TG_OP='UPDATE' AND (NEW.id<>OLD.id OR NEW.organization_id<>OLD.organization_id OR NEW.author_subject<>OLD.author_subject OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1) THEN RAISE EXCEPTION 'Invalid draft revision'; END IF;
 IF jsonb_typeof(NEW.payload)<>'object' OR COALESCE(NEW.payload->>'lane','') NOT IN ('evidence','tool','service') OR length(COALESCE(NEW.payload->>'title','')) NOT BETWEEN 1 AND 180
 THEN RAISE EXCEPTION 'Invalid contribution payload'; END IF;
 NEW.digest:=encode(sha256(convert_to(NEW.payload::text,'UTF8')),'hex');NEW.updated_at:=now();RETURN NEW;
END $$;
CREATE FUNCTION dis_contribution_draft_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.dis_contribution_draft_versions(draft_id,organization_id,version,payload,digest) VALUES(NEW.id,NEW.organization_id,NEW.version,NEW.payload,NEW.digest);RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION dis_contribution_draft_history() FROM PUBLIC;
CREATE TRIGGER contribution_draft_guard BEFORE INSERT OR UPDATE ON dis_contribution_drafts FOR EACH ROW EXECUTE FUNCTION dis_contribution_draft_guard();
CREATE TRIGGER contribution_draft_history AFTER INSERT OR UPDATE ON dis_contribution_drafts FOR EACH ROW EXECUTE FUNCTION dis_contribution_draft_history();
ALTER TABLE dis_contribution_drafts ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_contribution_drafts FORCE ROW LEVEL SECURITY;
CREATE POLICY contribution_draft_owner ON dis_contribution_drafts USING(author_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IS NOT NULL) WITH CHECK(author_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor'));
ALTER TABLE dis_contribution_draft_versions ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_contribution_draft_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY contribution_draft_history_read ON dis_contribution_draft_versions FOR SELECT USING(EXISTS(SELECT 1 FROM dis_contribution_drafts d WHERE d.id=draft_id AND d.organization_id=dis_contribution_draft_versions.organization_id));

CREATE TABLE dis_contribution_snapshots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),draft_id uuid NOT NULL,organization_id uuid NOT NULL,author_subject text NOT NULL,
 draft_version integer NOT NULL,payload jsonb NOT NULL,digest text NOT NULL,
 state text NOT NULL DEFAULT 'submitted' CHECK(state IN ('submitted','in_review','changes_requested','declined','withdrawn','approved','released','suspended')),
 state_version integer NOT NULL DEFAULT 1,reason text NOT NULL DEFAULT '',last_actor text NOT NULL,
 submitted_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,organization_id),UNIQUE(draft_id,draft_version),FOREIGN KEY(draft_id,organization_id) REFERENCES dis_contribution_drafts(id,organization_id)
);
CREATE TABLE dis_contribution_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),snapshot_id uuid NOT NULL,organization_id uuid NOT NULL,reviewer_subject text NOT NULL,
 outcome text NOT NULL CHECK(outcome IN ('recommend','changes_requested')),notes text NOT NULL CHECK(length(notes) BETWEEN 10 AND 8000),
 conflict_disclosure text NOT NULL CHECK(length(conflict_disclosure) BETWEEN 4 AND 2000),created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(snapshot_id,organization_id) REFERENCES dis_contribution_snapshots(id,organization_id)
);
CREATE TABLE dis_contribution_approvals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),snapshot_id uuid NOT NULL UNIQUE,organization_id uuid NOT NULL,digest text NOT NULL,
 approver_subject text NOT NULL,authority_id uuid NOT NULL,named_use text NOT NULL,purpose text NOT NULL,
 conditions text NOT NULL CHECK(length(conditions) BETWEEN 10 AND 4000),maintainer_subject text NOT NULL,
 review_due timestamptz NOT NULL,expires_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,organization_id),FOREIGN KEY(snapshot_id,organization_id) REFERENCES dis_contribution_snapshots(id,organization_id),
 FOREIGN KEY(organization_id,maintainer_subject) REFERENCES dis_organization_members(organization_id,subject_id)
);
CREATE TABLE dis_contribution_releases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),approval_id uuid NOT NULL UNIQUE,snapshot_id uuid NOT NULL UNIQUE,organization_id uuid NOT NULL,
 digest text NOT NULL,payload jsonb NOT NULL,released_by text NOT NULL,authority_id uuid NOT NULL,
 destination text NOT NULL CHECK(destination='organization_approved_library'),source_check jsonb NOT NULL DEFAULT '{}',
 created_at timestamptz NOT NULL DEFAULT now(),FOREIGN KEY(approval_id,organization_id) REFERENCES dis_contribution_approvals(id,organization_id),
 FOREIGN KEY(snapshot_id,organization_id) REFERENCES dis_contribution_snapshots(id,organization_id),UNIQUE(id,organization_id)
);
CREATE TABLE dis_contribution_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid NOT NULL,snapshot_id uuid NOT NULL,actor_subject text NOT NULL,
 from_state text,to_state text NOT NULL,reason text NOT NULL,state_version integer NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(snapshot_id,organization_id) REFERENCES dis_contribution_snapshots(id,organization_id)
);
CREATE TABLE dis_contribution_feedback (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid NOT NULL,snapshot_id uuid NOT NULL,author_subject text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('concern','appeal','maintenance','resolution')),message text NOT NULL CHECK(length(message) BETWEEN 5 AND 8000),
 resolves_id uuid,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(id,snapshot_id),
 FOREIGN KEY(snapshot_id,organization_id) REFERENCES dis_contribution_snapshots(id,organization_id),
 FOREIGN KEY(resolves_id,snapshot_id) REFERENCES dis_contribution_feedback(id,snapshot_id),
 CHECK((kind='resolution')=(resolves_id IS NOT NULL))
);
CREATE INDEX contribution_snapshot_page ON dis_contribution_snapshots(organization_id,submitted_at DESC,id);
CREATE TABLE dis_contribution_source_checks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid NOT NULL,snapshot_id uuid NOT NULL,checked_by text NOT NULL,
 state text NOT NULL CHECK(state IN ('current','changed','access_denied','unavailable')),source_version text,sha256 text,
 detail text NOT NULL CHECK(length(detail) BETWEEN 1 AND 2000),created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(snapshot_id,organization_id) REFERENCES dis_contribution_snapshots(id,organization_id)
);

CREATE FUNCTION dis_contribution_snapshot_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE actor text:=current_setting('dis.subject_id',true);d record;
BEGIN
 IF TG_OP='INSERT' THEN
  SELECT * INTO d FROM public.dis_contribution_drafts WHERE id=NEW.draft_id AND organization_id=NEW.organization_id;
  IF d.id IS NULL OR d.author_subject<>actor OR NEW.author_subject<>actor OR NEW.payload<>d.payload OR NEW.digest<>d.digest OR NEW.draft_version<>d.version OR NEW.state<>'submitted' OR NEW.state_version<>1
  THEN RAISE EXCEPTION 'Submission must be the exact current author draft'; END IF;
  IF COALESCE(NEW.payload->>'classification','') NOT IN ('organization','public_candidate') OR NEW.payload->>'rightsConfirmed' IS DISTINCT FROM 'true'
   OR COALESCE(NEW.payload->>'namedUse','') NOT IN ('organization_library','public_resource')
   OR (NEW.payload->>'namedUse'='public_resource' AND NEW.payload->>'classification' IS DISTINCT FROM 'public_candidate')
   OR length(COALESCE(NEW.payload->>'content',''))<10 OR length(COALESCE(NEW.payload->>'purpose',''))<5
  THEN RAISE EXCEPTION 'Shareable content, rights confirmation and named use are required'; END IF;
  IF NEW.payload#>'{source,snapshot,base64}' IS NOT NULL THEN RAISE EXCEPTION 'Unscanned binary source remains private; use a link and reviewed text'; END IF;
 ELSE
  IF (to_jsonb(NEW)-ARRAY['state','state_version','reason','last_actor','updated_at'])<>(to_jsonb(OLD)-ARRAY['state','state_version','reason','last_actor','updated_at'])
   OR NEW.state_version<>OLD.state_version+1 OR NEW.last_actor<>actor OR NEW.state=OLD.state OR length(NEW.reason)<5
  THEN RAISE EXCEPTION 'Snapshot bytes are immutable; transition requires current version and reason'; END IF;
  IF NEW.state='withdrawn' THEN
   IF actor<>OLD.author_subject OR OLD.state='withdrawn' THEN RAISE EXCEPTION 'Only the author may withdraw'; END IF;
  ELSIF NEW.state='suspended' THEN
   IF OLD.state NOT IN ('approved','released') OR NOT (actor=OLD.author_subject OR public.dis_contribution_authority(OLD.organization_id,actor,OLD.payload->>'lane',OLD.payload->>'namedUse','suspend') IS NOT NULL OR EXISTS(SELECT 1 FROM public.dis_contribution_approvals a WHERE a.snapshot_id=OLD.id AND a.maintainer_subject=actor)) THEN RAISE EXCEPTION 'Suspension authority required'; END IF;
  ELSIF NEW.state IN ('in_review','changes_requested') THEN
   IF OLD.state NOT IN ('submitted','in_review','changes_requested') OR NOT EXISTS(SELECT 1 FROM public.dis_contribution_reviews r WHERE r.snapshot_id=OLD.id AND r.reviewer_subject=actor AND r.created_at=now() AND ((NEW.state='in_review' AND r.outcome='recommend') OR (NEW.state='changes_requested' AND r.outcome='changes_requested'))) THEN RAISE EXCEPTION 'A current attributable review is required'; END IF;
  ELSIF NEW.state='declined' THEN
   IF OLD.state NOT IN ('submitted','in_review','changes_requested') OR public.dis_contribution_authority(OLD.organization_id,actor,OLD.payload->>'lane',OLD.payload->>'namedUse','approve') IS NULL THEN RAISE EXCEPTION 'Decision authority required'; END IF;
  ELSIF NEW.state='approved' THEN
   IF OLD.state<>'in_review' OR NOT EXISTS(SELECT 1 FROM public.dis_contribution_approvals a WHERE a.snapshot_id=OLD.id AND a.approver_subject=actor AND a.created_at=now()) THEN RAISE EXCEPTION 'Exact approval required'; END IF;
  ELSIF NEW.state='released' THEN
   IF OLD.state<>'approved' OR NOT EXISTS(SELECT 1 FROM public.dis_contribution_releases r WHERE r.snapshot_id=OLD.id AND r.released_by=actor AND r.created_at=now()) THEN RAISE EXCEPTION 'Exact release required'; END IF;
  ELSE RAISE EXCEPTION 'Invalid workflow transition'; END IF;
 END IF;
 NEW.updated_at:=now();RETURN NEW;
END $$;
CREATE TRIGGER contribution_snapshot_guard BEFORE INSERT OR UPDATE ON dis_contribution_snapshots FOR EACH ROW EXECUTE FUNCTION dis_contribution_snapshot_guard();
CREATE FUNCTION dis_contribution_event_keep() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.dis_contribution_events(organization_id,snapshot_id,actor_subject,from_state,to_state,reason,state_version)
 VALUES(NEW.organization_id,NEW.id,NEW.last_actor,CASE WHEN TG_OP='INSERT' THEN NULL ELSE OLD.state END,NEW.state,NEW.reason,NEW.state_version);RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION dis_contribution_event_keep() FROM PUBLIC;
CREATE TRIGGER contribution_event_keep AFTER INSERT OR UPDATE ON dis_contribution_snapshots FOR EACH ROW EXECUTE FUNCTION dis_contribution_event_keep();

CREATE FUNCTION dis_contribution_approval_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE s record;authority uuid;
BEGIN
 SELECT * INTO s FROM public.dis_contribution_snapshots WHERE id=NEW.snapshot_id AND organization_id=NEW.organization_id FOR UPDATE;
 authority:=public.dis_contribution_authority(NEW.organization_id,NEW.approver_subject,s.payload->>'lane',s.payload->>'namedUse','approve');
 IF s.id IS NULL OR s.state<>'in_review' OR s.digest<>NEW.digest OR authority IS NULL OR authority<>NEW.authority_id OR NEW.named_use IS DISTINCT FROM s.payload->>'namedUse' OR NEW.purpose IS DISTINCT FROM s.payload->>'purpose' OR NEW.approver_subject<>current_setting('dis.subject_id',true)
  OR NEW.created_at<>now() OR NEW.expires_at<=clock_timestamp() OR NEW.expires_at>clock_timestamp()+interval '366 days' OR NEW.review_due<=clock_timestamp() OR NEW.review_due>NEW.expires_at
  OR NOT EXISTS(SELECT 1 FROM public.dis_organization_members m WHERE m.organization_id=NEW.organization_id AND m.subject_id=NEW.maintainer_subject AND m.active AND m.role<>'viewer')
  OR NOT EXISTS(SELECT 1 FROM public.dis_contribution_reviews r WHERE r.snapshot_id=s.id AND r.outcome='recommend')
 THEN RAISE EXCEPTION 'Current scoped approval, exact reviewed snapshot, active maintainer and bounded dates required'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER contribution_approval_guard BEFORE INSERT ON dis_contribution_approvals FOR EACH ROW EXECUTE FUNCTION dis_contribution_approval_guard();
CREATE FUNCTION dis_contribution_release_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE s record;a record;authority uuid;
BEGIN
 SELECT * INTO s FROM public.dis_contribution_snapshots WHERE id=NEW.snapshot_id AND organization_id=NEW.organization_id FOR UPDATE;
 SELECT * INTO a FROM public.dis_contribution_approvals WHERE id=NEW.approval_id AND organization_id=NEW.organization_id;
 authority:=public.dis_contribution_authority(NEW.organization_id,NEW.released_by,s.payload->>'lane',s.payload->>'namedUse','release');
 IF s.id IS NULL OR a.id IS NULL OR s.state<>'approved' OR a.snapshot_id<>s.id OR a.digest<>s.digest OR NEW.digest<>s.digest OR NEW.payload<>s.payload
  OR authority IS NULL OR authority<>NEW.authority_id OR NEW.released_by<>current_setting('dis.subject_id',true) OR NEW.created_at<>now()
  OR public.dis_contribution_authority(NEW.organization_id,a.approver_subject,s.payload->>'lane',s.payload->>'namedUse','approve') IS DISTINCT FROM a.authority_id
  OR a.expires_at<=clock_timestamp() OR a.review_due<=clock_timestamp() OR NOT EXISTS(SELECT 1 FROM public.dis_organization_members m WHERE m.organization_id=NEW.organization_id AND m.subject_id=a.maintainer_subject AND m.active AND m.role<>'viewer')
 THEN RAISE EXCEPTION 'Release requires current exact approval, current issuer and release authority, and maintenance'; END IF;
 IF s.payload#>>'{source,status}'='captured' AND (NEW.source_check->>'state' IS DISTINCT FROM 'current' OR NEW.source_check->>'sha256' IS DISTINCT FROM s.payload#>>'{source,snapshot,sha256}' OR NEW.source_check->>'version' IS DISTINCT FROM s.payload#>>'{source,snapshot,version}') THEN RAISE EXCEPTION 'Drive source must be rechecked for this release'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER contribution_release_guard BEFORE INSERT ON dis_contribution_releases FOR EACH ROW EXECUTE FUNCTION dis_contribution_release_guard();

ALTER TABLE dis_contribution_snapshots ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_contribution_snapshots FORCE ROW LEVEL SECURITY;
CREATE POLICY contribution_snapshot_read ON dis_contribution_snapshots FOR SELECT USING(dis_organization_role(organization_id) IS NOT NULL);
CREATE POLICY contribution_snapshot_add ON dis_contribution_snapshots FOR INSERT WITH CHECK(author_subject=current_setting('dis.subject_id',true) AND last_actor=author_subject AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor'));
CREATE POLICY contribution_snapshot_change ON dis_contribution_snapshots FOR UPDATE USING(dis_organization_role(organization_id) IN ('admin','facilitator','contributor')) WITH CHECK(last_actor=current_setting('dis.subject_id',true));
ALTER TABLE dis_contribution_reviews ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_contribution_reviews FORCE ROW LEVEL SECURITY;
CREATE POLICY contribution_review_read ON dis_contribution_reviews FOR SELECT USING(dis_organization_role(organization_id) IS NOT NULL);
CREATE POLICY contribution_review_add ON dis_contribution_reviews FOR INSERT WITH CHECK(reviewer_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor') AND EXISTS(SELECT 1 FROM dis_contribution_snapshots s WHERE s.id=snapshot_id AND s.organization_id=dis_contribution_reviews.organization_id AND s.state IN ('submitted','in_review','changes_requested')));
ALTER TABLE dis_contribution_approvals ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_contribution_approvals FORCE ROW LEVEL SECURITY;
CREATE POLICY contribution_approval_read ON dis_contribution_approvals FOR SELECT USING(dis_organization_role(organization_id) IS NOT NULL);
CREATE POLICY contribution_approval_add ON dis_contribution_approvals FOR INSERT WITH CHECK(approver_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor'));
ALTER TABLE dis_contribution_releases ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_contribution_releases FORCE ROW LEVEL SECURITY;
CREATE POLICY contribution_release_read ON dis_contribution_releases FOR SELECT USING(dis_organization_role(organization_id) IS NOT NULL);
CREATE POLICY contribution_release_add ON dis_contribution_releases FOR INSERT WITH CHECK(released_by=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor'));
ALTER TABLE dis_contribution_events ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_contribution_events FORCE ROW LEVEL SECURITY;
CREATE POLICY contribution_event_read ON dis_contribution_events FOR SELECT USING(dis_organization_role(organization_id) IS NOT NULL);
ALTER TABLE dis_contribution_feedback ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_contribution_feedback FORCE ROW LEVEL SECURITY;
CREATE POLICY contribution_feedback_read ON dis_contribution_feedback FOR SELECT USING(dis_organization_role(organization_id) IS NOT NULL);
CREATE POLICY contribution_feedback_add ON dis_contribution_feedback FOR INSERT WITH CHECK(author_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IS NOT NULL AND (kind<>'resolution' OR dis_contribution_root(organization_id,author_subject) IS NOT NULL OR EXISTS(SELECT 1 FROM dis_contribution_approvals a WHERE a.snapshot_id=dis_contribution_feedback.snapshot_id AND a.maintainer_subject=author_subject)));
ALTER TABLE dis_contribution_source_checks ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_contribution_source_checks FORCE ROW LEVEL SECURITY;
CREATE POLICY contribution_source_read ON dis_contribution_source_checks FOR SELECT USING(dis_organization_role(organization_id) IS NOT NULL);
CREATE POLICY contribution_source_add ON dis_contribution_source_checks FOR INSERT WITH CHECK(checked_by=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor') AND created_at=now());

GRANT SELECT ON dis_contribution_roots,dis_contribution_draft_versions,dis_contribution_events TO dis_app_safe;
GRANT SELECT,INSERT ON dis_contribution_delegations,dis_contribution_reviews,dis_contribution_approvals,dis_contribution_releases,dis_contribution_feedback,dis_contribution_source_checks TO dis_app_safe;
GRANT UPDATE(revoked_at,revoked_by,revocation_reason) ON dis_contribution_delegations TO dis_app_safe;
GRANT SELECT,INSERT ON dis_contribution_drafts,dis_contribution_snapshots TO dis_app_safe;
GRANT UPDATE(payload,version) ON dis_contribution_drafts TO dis_app_safe;
GRANT UPDATE(state,state_version,reason,last_actor) ON dis_contribution_snapshots TO dis_app_safe;
