-- Reviewed, bounded maintenance for accounts with no later interactive access.
-- No login, schedule, credential or role membership is provisioned here.
BEGIN;
DO $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='dis_federation_retention_owner') THEN
  CREATE ROLE dis_federation_retention_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='dis_federation_maintenance') THEN
  CREATE ROLE dis_federation_maintenance NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
 END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname IN ('dis_federation_retention_owner','dis_federation_maintenance')
  AND (rolcanlogin OR rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)) THEN
  RAISE EXCEPTION 'RETENTION_ROLE_BOUNDARY_INVALID';
 END IF;
 IF EXISTS(SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.roleid OR r.oid=m.member
  WHERE r.rolname='dis_federation_retention_owner') THEN RAISE EXCEPTION 'RETENTION_OWNER_MEMBERSHIP_DENIED'; END IF;
END $$;

CREATE TABLE dis_federation_retention_runs (
 id uuid PRIMARY KEY,source_revision text NOT NULL CHECK(source_revision ~ '^[a-f0-9]{40}$'),
 executed_by name NOT NULL,executed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 requested_batch integer NOT NULL CHECK(requested_batch BETWEEN 1 AND 500),
 purged_count integer NOT NULL CHECK(purged_count BETWEEN 0 AND 500),
 expired_count integer NOT NULL CHECK(expired_count>=0),
 withdrawn_count integer NOT NULL CHECK(withdrawn_count>=0),
 applied_count integer NOT NULL CHECK(applied_count>=0),
 CHECK(purged_count=expired_count+withdrawn_count+applied_count AND purged_count<=requested_batch)
);
ALTER TABLE dis_federation_retention_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_federation_retention_runs FORCE ROW LEVEL SECURITY;
REVOKE ALL ON dis_federation_retention_runs FROM PUBLIC,dis_app_safe,dis_federation_maintenance;
GRANT SELECT,INSERT ON dis_federation_retention_runs TO dis_federation_retention_owner;
CREATE POLICY dis_federation_retention_audit_read ON dis_federation_retention_runs FOR SELECT TO dis_federation_retention_owner USING(true);
CREATE POLICY dis_federation_retention_audit_add ON dis_federation_retention_runs FOR INSERT TO dis_federation_retention_owner WITH CHECK(executed_by=session_user);
CREATE FUNCTION public.dis_federation_retention_audit_immutable() RETURNS trigger LANGUAGE plpgsql
 SET search_path=pg_catalog,public AS $$ BEGIN RAISE EXCEPTION 'RETENTION_AUDIT_IMMUTABLE'; END $$;
REVOKE ALL ON FUNCTION public.dis_federation_retention_audit_immutable() FROM PUBLIC;
CREATE TRIGGER dis_federation_retention_audit_immutable BEFORE UPDATE OR DELETE ON dis_federation_retention_runs
 FOR EACH ROW EXECUTE FUNCTION public.dis_federation_retention_audit_immutable();
CREATE TRIGGER dis_federation_retention_audit_truncate BEFORE TRUNCATE ON dis_federation_retention_runs
 FOR EACH STATEMENT EXECUTE FUNCTION public.dis_federation_retention_audit_immutable();

-- Only the inaccessible function-owner role can read the columns needed to
-- identify eligible bodies. It cannot read envelopes, signers or receipt rows.
GRANT USAGE ON SCHEMA public TO dis_federation_retention_owner,dis_federation_maintenance;
GRANT SELECT(id,direction,state,payload,payload_retention_until,payload_purge_reason)
 ON dis_federation_transfers TO dis_federation_retention_owner;
GRANT UPDATE(payload,payload_purged_at,payload_purge_reason)
 ON dis_federation_transfers TO dis_federation_retention_owner;
-- The application policy is for application sessions; do not make the
-- maintenance function evaluate or gain access to organization lookup helpers.
ALTER POLICY dis_federation_transfer_owner ON dis_federation_transfers TO dis_app_safe;
CREATE POLICY dis_federation_retention_read ON dis_federation_transfers FOR SELECT TO dis_federation_retention_owner USING(true);
CREATE POLICY dis_federation_retention_update ON dis_federation_transfers FOR UPDATE TO dis_federation_retention_owner
 USING(payload IS NOT NULL AND (state IN ('REVOKED','REJECTED') OR (direction='INBOUND' AND state='APPLIED') OR payload_retention_until<=clock_timestamp()))
 WITH CHECK(payload IS NULL AND payload_purged_at IS NOT NULL AND payload_purge_reason IN ('PERMISSION_WITHDRAWN','APPLIED_PRIVATE_EVIDENCE_RETAINED','RETENTION_EXPIRED'));
CREATE INDEX dis_federation_retention_pending ON dis_federation_transfers(payload_retention_until,id) WHERE payload IS NOT NULL;

CREATE FUNCTION public.dis_purge_federation_payloads(p_run_id uuid,p_batch integer,p_source_revision text)
 RETURNS TABLE(run_id uuid,executed_at timestamptz,purged_count integer,expired_count integer,withdrawn_count integer,applied_count integer,replayed boolean)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public SET row_security=on SET lock_timeout='1s' AS $$
DECLARE prior public.dis_federation_retention_runs%ROWTYPE;counts record;
BEGIN
 IF p_run_id IS NULL OR p_batch IS NULL OR p_batch<1 OR p_batch>500 OR p_source_revision IS NULL OR p_source_revision !~ '^[a-f0-9]{40}$'
 THEN RAISE EXCEPTION 'RETENTION_REQUEST_INVALID'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_run_id::text,925));
 SELECT * INTO prior FROM public.dis_federation_retention_runs WHERE id=p_run_id;
 IF FOUND THEN
  IF prior.executed_by<>session_user OR prior.requested_batch<>p_batch OR prior.source_revision<>p_source_revision
  THEN RAISE EXCEPTION 'RETENTION_RUN_CONFLICT'; END IF;
  RETURN QUERY SELECT prior.id,prior.executed_at,prior.purged_count,prior.expired_count,prior.withdrawn_count,prior.applied_count,true;
  RETURN;
 END IF;
 WITH selected AS (
  SELECT t.id FROM public.dis_federation_transfers t
  WHERE t.payload IS NOT NULL AND (t.state IN ('REVOKED','REJECTED') OR (t.direction='INBOUND' AND t.state='APPLIED') OR t.payload_retention_until<=clock_timestamp())
  ORDER BY t.payload_retention_until,t.id LIMIT p_batch FOR UPDATE SKIP LOCKED
 ),changed AS (
  UPDATE public.dis_federation_transfers t SET payload=NULL,payload_purged_at=clock_timestamp(),
   payload_purge_reason=CASE WHEN t.state IN ('REVOKED','REJECTED') THEN 'PERMISSION_WITHDRAWN'
    WHEN t.direction='INBOUND' AND t.state='APPLIED' THEN 'APPLIED_PRIVATE_EVIDENCE_RETAINED' ELSE 'RETENTION_EXPIRED' END
  FROM selected s WHERE t.id=s.id RETURNING t.payload_purge_reason
 ) SELECT count(*)::integer AS total,count(*) FILTER(WHERE payload_purge_reason='RETENTION_EXPIRED')::integer AS expired,
   count(*) FILTER(WHERE payload_purge_reason='PERMISSION_WITHDRAWN')::integer AS withdrawn,
   count(*) FILTER(WHERE payload_purge_reason='APPLIED_PRIVATE_EVIDENCE_RETAINED')::integer AS applied INTO counts FROM changed;
 INSERT INTO public.dis_federation_retention_runs(id,source_revision,executed_by,requested_batch,purged_count,expired_count,withdrawn_count,applied_count)
 VALUES(p_run_id,p_source_revision,session_user,p_batch,counts.total,counts.expired,counts.withdrawn,counts.applied) RETURNING * INTO prior;
 RETURN QUERY SELECT prior.id,prior.executed_at,prior.purged_count,prior.expired_count,prior.withdrawn_count,prior.applied_count,false;
END $$;
-- Ownership transfer requires CREATE at assignment; remove it immediately.
GRANT CREATE ON SCHEMA public TO dis_federation_retention_owner;
ALTER FUNCTION public.dis_purge_federation_payloads(uuid,integer,text) OWNER TO dis_federation_retention_owner;
REVOKE CREATE ON SCHEMA public FROM dis_federation_retention_owner;
REVOKE ALL ON FUNCTION public.dis_purge_federation_payloads(uuid,integer,text) FROM PUBLIC,dis_app_safe;
GRANT EXECUTE ON FUNCTION public.dis_purge_federation_payloads(uuid,integer,text) TO dis_federation_maintenance;
COMMIT;
