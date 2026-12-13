-- Additive, private document custody. Applying this migration does not deploy a
-- scanner or certify a file. The application cannot write scanner verdicts.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='dis_document_scanner') THEN
  CREATE ROLE dis_document_scanner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
 END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='dis_document_scanner' AND (rolcanlogin OR rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls))
 OR pg_has_role('dis_app_safe','dis_document_scanner','MEMBER')
 OR EXISTS(SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.member WHERE r.rolname='dis_document_scanner')
 THEN RAISE EXCEPTION 'An existing scanner role is unsafe or inherited by the application; reconcile it before migration'; END IF;
END $$;
CREATE TABLE dis_document_drive_sources (
 upload_id uuid PRIMARY KEY,organization_id uuid NOT NULL,owner_subject text NOT NULL,
 source_url text NOT NULL CHECK(source_url ~ '^https://drive[.]google[.]com/file/d/[A-Za-z0-9_-]{10,200}/view$'),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object' AND octet_length(snapshot::text)<=16384 AND NOT(snapshot?'base64') AND NOT(snapshot?'text')),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(upload_id,organization_id) REFERENCES dis_organization_uploads(id,organization_id)
);
ALTER TABLE dis_document_drive_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_document_drive_sources FORCE ROW LEVEL SECURITY;
CREATE POLICY document_drive_source_read ON dis_document_drive_sources FOR SELECT TO dis_app_safe USING(dis_organization_role(organization_id) IS NOT NULL AND (owner_subject=current_setting('dis.subject_id',true) OR EXISTS(SELECT 1 FROM dis_contribution_snapshots s WHERE s.organization_id=dis_document_drive_sources.organization_id AND s.payload#>>'{document,uploadId}'=dis_document_drive_sources.upload_id::text)));
CREATE POLICY document_drive_source_add ON dis_document_drive_sources FOR INSERT TO dis_app_safe WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor') AND EXISTS(SELECT 1 FROM dis_organization_uploads u WHERE u.id=upload_id AND u.organization_id=dis_document_drive_sources.organization_id AND u.owner_subject=dis_document_drive_sources.owner_subject AND u.expected_bytes::text=dis_document_drive_sources.snapshot->>'bytes' AND u.pathname LIKE 'railway/%') AND snapshot->>'originalUploadId'=upload_id::text AND snapshot->>'sha256' ~ '^[a-f0-9]{64}$');
GRANT SELECT,INSERT ON dis_document_drive_sources TO dis_app_safe;
CREATE TABLE dis_document_scan_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid NOT NULL,upload_id uuid NOT NULL,
 owner_subject text NOT NULL,sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 bytes bigint NOT NULL CHECK(bytes BETWEEN 1 AND 20971520),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','running','completed','failed')),
 created_at timestamptz NOT NULL DEFAULT now(),claimed_at timestamptz,finished_at timestamptz,
 FOREIGN KEY(upload_id,organization_id) REFERENCES dis_organization_uploads(id,organization_id)
);
CREATE UNIQUE INDEX document_scan_one_pending ON dis_document_scan_requests(upload_id) WHERE state IN ('pending','running');
CREATE TABLE dis_document_scan_receipts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),request_id uuid NOT NULL UNIQUE REFERENCES dis_document_scan_requests(id),
 organization_id uuid NOT NULL,upload_id uuid NOT NULL,owner_subject text NOT NULL,
 sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),bytes bigint NOT NULL CHECK(bytes BETWEEN 1 AND 20971520),
 verdict text NOT NULL CHECK(verdict IN ('CLEAN','REJECTED','UNAVAILABLE')),
 engine text NOT NULL CHECK(length(engine) BETWEEN 1 AND 160),signature_version text NOT NULL CHECK(length(signature_version)<=80),
 signature_updated_at timestamptz,scanned_at timestamptz NOT NULL,expires_at timestamptz NOT NULL,
 response_sha256 text NOT NULL CHECK(response_sha256 ~ '^[a-f0-9]{64}$'),
 failure_code text NOT NULL DEFAULT '' CHECK(length(failure_code)<=80),created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(upload_id,organization_id) REFERENCES dis_organization_uploads(id,organization_id),
 CHECK(expires_at>=scanned_at AND expires_at<=scanned_at+interval '24 hours'),
 CHECK(verdict<>'CLEAN' OR (signature_updated_at IS NOT NULL AND signature_version<>'' AND signature_updated_at<=scanned_at+interval '1 minute' AND scanned_at<signature_updated_at+interval '48 hours'))
);
ALTER TABLE dis_document_scan_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_document_scan_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_document_scan_requests FORCE ROW LEVEL SECURITY;
ALTER TABLE dis_document_scan_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY document_scan_request_owner_read ON dis_document_scan_requests FOR SELECT TO dis_app_safe USING(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IS NOT NULL);
CREATE POLICY document_scan_request_owner_add ON dis_document_scan_requests FOR INSERT TO dis_app_safe WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND state='pending' AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor'));
CREATE POLICY document_scan_request_worker ON dis_document_scan_requests TO dis_document_scanner USING(true) WITH CHECK(true);
CREATE POLICY document_scan_receipt_worker ON dis_document_scan_receipts TO dis_document_scanner USING(true) WITH CHECK(true);
CREATE POLICY document_scan_receipt_read ON dis_document_scan_receipts FOR SELECT TO dis_app_safe USING(dis_organization_role(organization_id) IS NOT NULL AND (owner_subject=current_setting('dis.subject_id',true) OR EXISTS(SELECT 1 FROM dis_contribution_snapshots s WHERE s.organization_id=dis_document_scan_receipts.organization_id AND s.payload#>>'{document,uploadId}'=dis_document_scan_receipts.upload_id::text AND s.payload#>>'{document,sha256}'=dis_document_scan_receipts.sha256)));
CREATE POLICY document_scan_upload_worker ON dis_organization_uploads FOR SELECT TO dis_document_scanner USING(true);
CREATE POLICY document_scan_upload_shared_metadata ON dis_organization_uploads FOR SELECT TO dis_app_safe USING(dis_organization_role(organization_id) IS NOT NULL AND EXISTS(SELECT 1 FROM dis_contribution_snapshots s WHERE s.organization_id=dis_organization_uploads.organization_id AND s.payload#>>'{document,uploadId}'=dis_organization_uploads.id::text AND s.payload#>>'{document,sha256}'=dis_organization_uploads.sha256));
GRANT SELECT,INSERT ON dis_document_scan_requests TO dis_app_safe;
GRANT SELECT ON dis_document_scan_receipts TO dis_app_safe;
GRANT SELECT,UPDATE(state,claimed_at,finished_at) ON dis_document_scan_requests TO dis_document_scanner;
GRANT SELECT,INSERT ON dis_document_scan_receipts TO dis_document_scanner;
GRANT SELECT ON dis_organization_uploads TO dis_document_scanner;

CREATE FUNCTION dis_document_scan_request_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE u record;
BEGIN
 SELECT * INTO u FROM public.dis_organization_uploads WHERE id=NEW.upload_id AND organization_id=NEW.organization_id;
 IF u.id IS NULL OR u.status<>'ARCHIVED' OR u.owner_subject<>NEW.owner_subject OR u.sha256 IS DISTINCT FROM NEW.sha256 OR u.actual_bytes IS DISTINCT FROM NEW.bytes OR u.pathname NOT LIKE 'railway/%'
 OR NEW.created_at<>now() OR NEW.claimed_at IS NOT NULL OR NEW.finished_at IS NOT NULL OR NEW.state<>'pending'
 THEN RAISE EXCEPTION 'Scan request must bind the current complete private original'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER document_scan_request_guard BEFORE INSERT ON dis_document_scan_requests FOR EACH ROW EXECUTE FUNCTION dis_document_scan_request_guard();
CREATE FUNCTION dis_document_scan_request_transition() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF (to_jsonb(NEW)-ARRAY['state','claimed_at','finished_at'])<>(to_jsonb(OLD)-ARRAY['state','claimed_at','finished_at'])
 OR NOT ((OLD.state='pending' AND NEW.state='running' AND NEW.claimed_at BETWEEN clock_timestamp()-interval '1 minute' AND clock_timestamp()+interval '1 minute' AND NEW.finished_at IS NULL)
 OR (OLD.state='running' AND NEW.state IN ('completed','failed') AND NEW.claimed_at=OLD.claimed_at AND NEW.finished_at BETWEEN clock_timestamp()-interval '1 minute' AND clock_timestamp()+interval '1 minute'))
 THEN RAISE EXCEPTION 'Scan request permits only an attributable claim and final result; queue a new request to retry'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER document_scan_request_transition BEFORE UPDATE ON dis_document_scan_requests FOR EACH ROW EXECUTE FUNCTION dis_document_scan_request_transition();
CREATE FUNCTION dis_document_scan_receipt_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Scanner receipts are immutable; a new scan supersedes the earlier observation'; END $$;
CREATE TRIGGER document_scan_receipt_immutable BEFORE UPDATE OR DELETE ON dis_document_scan_receipts FOR EACH ROW EXECUTE FUNCTION dis_document_scan_receipt_immutable();
CREATE TRIGGER document_drive_source_immutable BEFORE UPDATE OR DELETE ON dis_document_drive_sources FOR EACH ROW EXECUTE FUNCTION dis_document_scan_receipt_immutable();
CREATE FUNCTION dis_document_scan_receipt_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE u record;r record;
BEGIN
 SELECT * INTO r FROM public.dis_document_scan_requests WHERE id=NEW.request_id FOR UPDATE;
 SELECT * INTO u FROM public.dis_organization_uploads WHERE id=NEW.upload_id AND organization_id=NEW.organization_id;
 IF NOT pg_has_role(current_user,'dis_document_scanner','MEMBER') OR r.id IS NULL OR r.state<>'running' OR u.id IS NULL OR u.status<>'ARCHIVED'
 OR r.upload_id<>NEW.upload_id OR r.organization_id<>NEW.organization_id OR r.owner_subject<>NEW.owner_subject OR u.owner_subject<>NEW.owner_subject
 OR r.sha256<>NEW.sha256 OR u.sha256 IS DISTINCT FROM NEW.sha256 OR r.bytes<>NEW.bytes OR u.actual_bytes IS DISTINCT FROM NEW.bytes
 OR NEW.scanned_at<r.claimed_at OR NEW.scanned_at>clock_timestamp()+interval '1 minute' OR NEW.created_at<>now()
 THEN RAISE EXCEPTION 'Scanner identity and exact current claimed original required'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER document_scan_receipt_guard BEFORE INSERT ON dis_document_scan_receipts FOR EACH ROW EXECUTE FUNCTION dis_document_scan_receipt_guard();

CREATE FUNCTION dis_document_is_current(p_org uuid,p_document jsonb,p_owner text) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT p_document IS NOT NULL AND EXISTS(
 SELECT 1 FROM public.dis_organization_uploads u JOIN LATERAL
 (SELECT * FROM public.dis_document_scan_receipts r WHERE r.upload_id=u.id AND r.organization_id=u.organization_id ORDER BY r.created_at DESC,r.id DESC LIMIT 1) r ON true
 WHERE u.id::text=p_document->>'uploadId' AND u.organization_id=p_org AND u.owner_subject=p_owner AND u.status='ARCHIVED'
 AND u.sha256=p_document->>'sha256' AND u.actual_bytes::text=p_document->>'bytes' AND u.media_type=p_document->>'mediaType' AND u.filename=p_document->>'filename'
 AND u.sha256=r.sha256 AND u.actual_bytes=r.bytes AND r.verdict='CLEAN' AND r.expires_at>clock_timestamp()
 AND EXISTS(SELECT 1 FROM public.dis_organization_members m WHERE m.organization_id=p_org AND m.subject_id=p_owner AND m.active)
 AND r.signature_updated_at+interval '48 hours'>clock_timestamp())
$$;
REVOKE ALL ON FUNCTION dis_document_is_current(uuid,jsonb,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dis_document_is_current(uuid,jsonb,text) TO dis_app_safe;
CREATE FUNCTION dis_contribution_document_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE p jsonb;own text;g record;
BEGIN
 IF TG_TABLE_NAME='dis_contribution_snapshots' THEN p:=NEW.payload;own:=NEW.author_subject;
 ELSE SELECT payload,author_subject INTO p,own FROM public.dis_contribution_snapshots WHERE id=NEW.snapshot_id AND organization_id=NEW.organization_id; END IF;
 IF p?'document' AND NOT public.dis_document_is_current(NEW.organization_id,p->'document',own) THEN RAISE EXCEPTION 'Exact document requires a current clean scanner receipt; unscanned, changed or expired files stay private'; END IF;
 SELECT * INTO g FROM public.dis_document_drive_sources WHERE organization_id=NEW.organization_id AND upload_id::text=p#>>'{document,uploadId}';
 IF g.upload_id IS NOT NULL AND (p#>>'{source,status}' IS DISTINCT FROM 'captured' OR p#>>'{source,url}' IS DISTINCT FROM g.source_url OR p#>'{source,snapshot}' IS DISTINCT FROM g.snapshot) THEN RAISE EXCEPTION 'Retained Drive original must preserve its immutable captured provenance'; END IF;
 IF p#>>'{source,snapshot,originalUploadId}' IS NOT NULL AND (p#>>'{source,snapshot,originalUploadId}' IS DISTINCT FROM p#>>'{document,uploadId}' OR p#>>'{source,snapshot,sha256}' IS DISTINCT FROM p#>>'{document,sha256}') THEN RAISE EXCEPTION 'Drive source and private original custody must match'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER contribution_document_submission BEFORE INSERT ON dis_contribution_snapshots FOR EACH ROW EXECUTE FUNCTION dis_contribution_document_guard();
CREATE TRIGGER contribution_document_approval BEFORE INSERT ON dis_contribution_approvals FOR EACH ROW EXECUTE FUNCTION dis_contribution_document_guard();
CREATE TRIGGER contribution_document_release BEFORE INSERT ON dis_contribution_releases FOR EACH ROW EXECUTE FUNCTION dis_contribution_document_guard();
REVOKE ALL ON FUNCTION dis_document_scan_request_guard(),dis_document_scan_request_transition(),dis_document_scan_receipt_guard(),dis_document_scan_receipt_immutable(),dis_contribution_document_guard() FROM PUBLIC;
