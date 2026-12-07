-- Additive workflow authority and scoped federation custody.
-- Apply only as a reviewed migration owner. No request/startup DDL.
BEGIN;
ALTER TABLE dis_organization_authority DROP CONSTRAINT dis_organization_authority_scope_check;
ALTER TABLE dis_organization_authority ADD CONSTRAINT dis_organization_authority_scope_check
 CHECK(scope IN ('governance','approve_plan','verify_outcome'));
-- A technical admin cannot insert their own outcome-review qualification.
-- Existing SELECT-only application privilege on authority is preserved.

CREATE TABLE dis_federation_links (
 id text PRIMARY KEY CHECK(id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$'),
 organization_id uuid NOT NULL REFERENCES dis_organizations(id),owner_subject text NOT NULL,
 sender_app text NOT NULL,sender_tenant text NOT NULL,recipient_app text NOT NULL,recipient_tenant text NOT NULL,
 recipient_subject_ref text NOT NULL,state text NOT NULL CHECK(state IN ('VERIFIED','REVOKED')),
 authority_reference text NOT NULL CHECK(length(authority_reference)>8),verified_by text NOT NULL,
 verified_at timestamptz NOT NULL,expires_at timestamptz NOT NULL,
 FOREIGN KEY(organization_id,owner_subject) REFERENCES dis_organization_members(organization_id,subject_id),
 UNIQUE(id,organization_id,owner_subject)
);
CREATE TABLE dis_federation_grants (
 id uuid PRIMARY KEY,organization_id uuid NOT NULL REFERENCES dis_organizations(id),owner_subject text NOT NULL,
 link_id text NOT NULL REFERENCES dis_federation_links(id),revision integer NOT NULL CHECK(revision>0),
 state text NOT NULL CHECK(state IN ('ACTIVE','REVOKED','EXPIRED')),grant_body jsonb NOT NULL,
 payload_sha256 text NOT NULL CHECK(payload_sha256 ~ '^[a-f0-9]{64}$'),source_record_id uuid NOT NULL,
 source_version integer NOT NULL CHECK(source_version>0),source_digest text NOT NULL CHECK(source_digest ~ '^[a-f0-9]{64}$'),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL,
 FOREIGN KEY(source_record_id,organization_id) REFERENCES dis_organization_records(id,organization_id),
 FOREIGN KEY(link_id,organization_id,owner_subject) REFERENCES dis_federation_links(id,organization_id,owner_subject),
 CHECK(grant_body->>'grantId'=id::text AND (grant_body->>'revision')::int=revision AND grant_body->>'status'=state)
);
CREATE TABLE dis_federation_transfers (
 id uuid PRIMARY KEY,organization_id uuid NOT NULL REFERENCES dis_organizations(id),owner_subject text NOT NULL,
 link_id text NOT NULL REFERENCES dis_federation_links(id),direction text NOT NULL CHECK(direction IN ('INBOUND','OUTBOUND')),
 sender_app text NOT NULL,sender_tenant text NOT NULL,idempotency_key text NOT NULL,
 envelope jsonb NOT NULL,payload jsonb,signature jsonb NOT NULL,consent_check jsonb,
 payload_retention_until timestamptz NOT NULL,payload_purged_at timestamptz,payload_purge_reason text,
 envelope_sha256 text NOT NULL CHECK(envelope_sha256 ~ '^[a-f0-9]{64}$'),
 state text NOT NULL CHECK(state IN ('PREPARED','DISPATCHING','UNCONFIRMED','RECEIVED','ACCEPTED','APPLIED','OUTCOME_REPORTED','OUTCOME_VERIFIED','REJECTED','REVOKED')),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 last_receipt_sha256 text,last_error_code text,dispatch_lease_id uuid,dispatch_lease_until timestamptz,
 UNIQUE(sender_app,sender_tenant,idempotency_key),UNIQUE(id,organization_id,owner_subject),
 FOREIGN KEY(link_id,organization_id,owner_subject) REFERENCES dis_federation_links(id,organization_id,owner_subject),
 CHECK(octet_length(envelope::text)<=32768 AND octet_length(payload::text)<=300000),
 CHECK(envelope->>'transferId'=id::text AND envelope->>'senderAppId'=sender_app AND envelope->>'senderTenantId'=sender_tenant AND envelope->>'idempotencyKey'=idempotency_key)
);
CREATE TABLE dis_federation_receipts (
 id uuid PRIMARY KEY,transfer_id uuid NOT NULL REFERENCES dis_federation_transfers(id),
 organization_id uuid NOT NULL REFERENCES dis_organizations(id),owner_subject text NOT NULL,
 receipt jsonb NOT NULL,signature jsonb NOT NULL,sha256 text NOT NULL UNIQUE CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 created_at timestamptz NOT NULL DEFAULT now(),CHECK(receipt->>'receiptId'=id::text AND receipt->>'transferId'=transfer_id::text),
 UNIQUE(id,organization_id,owner_subject),
 FOREIGN KEY(transfer_id,organization_id,owner_subject) REFERENCES dis_federation_transfers(id,organization_id,owner_subject)
);
CREATE TABLE dis_federation_consent_checks (
 nonce text PRIMARY KEY CHECK(nonce ~ '^[a-f0-9]{64}$'),organization_id uuid NOT NULL REFERENCES dis_organizations(id),
 owner_subject text NOT NULL,request_sha256 text NOT NULL,transfer_id uuid NOT NULL REFERENCES dis_federation_transfers(id),
 result jsonb NOT NULL,signature jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(transfer_id,organization_id,owner_subject) REFERENCES dis_federation_transfers(id,organization_id,owner_subject)
);
CREATE TABLE dis_federation_receipt_deliveries (
 receipt_id uuid PRIMARY KEY REFERENCES dis_federation_receipts(id),organization_id uuid NOT NULL REFERENCES dis_organizations(id),
 owner_subject text NOT NULL,state text NOT NULL DEFAULT 'PENDING' CHECK(state IN ('PENDING','IN_FLIGHT','DELIVERED','UNCONFIRMED')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),lease_id uuid,lease_until timestamptz,
 next_attempt_at timestamptz NOT NULL DEFAULT now(),delivered_at timestamptz,last_error_code text,
 FOREIGN KEY(receipt_id,organization_id,owner_subject) REFERENCES dis_federation_receipts(id,organization_id,owner_subject)
);
CREATE INDEX dis_federation_transfer_owner ON dis_federation_transfers(organization_id,owner_subject,created_at DESC,id);
CREATE INDEX dis_federation_receipt_transfer ON dis_federation_receipts(transfer_id,created_at,id);
ALTER TABLE dis_federation_links ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_federation_links FORCE ROW LEVEL SECURITY;
ALTER TABLE dis_federation_grants ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_federation_grants FORCE ROW LEVEL SECURITY;
ALTER TABLE dis_federation_transfers ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_federation_transfers FORCE ROW LEVEL SECURITY;
ALTER TABLE dis_federation_receipts ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_federation_receipts FORCE ROW LEVEL SECURITY;
ALTER TABLE dis_federation_consent_checks ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_federation_consent_checks FORCE ROW LEVEL SECURITY;
ALTER TABLE dis_federation_receipt_deliveries ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_federation_receipt_deliveries FORCE ROW LEVEL SECURITY;
-- Peer context is set only by a server after exact registered-key verification.
CREATE POLICY dis_federation_link_read ON dis_federation_links FOR SELECT USING(
 (owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IS NOT NULL)
 OR (sender_app=current_setting('dis.federation.peer_app',true) AND sender_tenant=current_setting('dis.federation.peer_tenant',true))
 OR (recipient_app=current_setting('dis.federation.peer_app',true) AND recipient_tenant=current_setting('dis.federation.peer_tenant',true)));
CREATE POLICY dis_federation_grant_owner ON dis_federation_grants USING(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IS NOT NULL) WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor'));
CREATE POLICY dis_federation_transfer_owner ON dis_federation_transfers USING(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IS NOT NULL) WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor'));
CREATE POLICY dis_federation_receipt_read ON dis_federation_receipts FOR SELECT USING(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IS NOT NULL);
CREATE POLICY dis_federation_receipt_add ON dis_federation_receipts FOR INSERT WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND EXISTS(SELECT 1 FROM dis_federation_transfers t WHERE t.id=transfer_id AND t.organization_id=dis_federation_receipts.organization_id AND t.owner_subject=dis_federation_receipts.owner_subject));
CREATE POLICY dis_federation_check_owner ON dis_federation_consent_checks USING(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IS NOT NULL) WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND EXISTS(SELECT 1 FROM dis_federation_transfers t WHERE t.id=transfer_id AND t.organization_id=dis_federation_consent_checks.organization_id AND t.owner_subject=dis_federation_consent_checks.owner_subject));
CREATE POLICY dis_federation_delivery_owner ON dis_federation_receipt_deliveries USING(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IS NOT NULL) WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND EXISTS(SELECT 1 FROM dis_federation_receipts r WHERE r.id=receipt_id AND r.organization_id=dis_federation_receipt_deliveries.organization_id AND r.owner_subject=dis_federation_receipt_deliveries.owner_subject));
REVOKE ALL ON dis_federation_links,dis_federation_grants,dis_federation_transfers,dis_federation_receipts,dis_federation_consent_checks,dis_federation_receipt_deliveries FROM PUBLIC;
GRANT SELECT ON dis_federation_links TO dis_app_safe;
GRANT SELECT,INSERT,UPDATE ON dis_federation_grants,dis_federation_transfers TO dis_app_safe;
GRANT SELECT,INSERT ON dis_federation_receipts,dis_federation_consent_checks TO dis_app_safe;
GRANT SELECT,INSERT,UPDATE ON dis_federation_receipt_deliveries TO dis_app_safe;
-- Row locks require UPDATE privileges in PostgreSQL. Keep the application from
-- modifying identity links; expose only this owner-scoped lock operation.
CREATE FUNCTION public.dis_federation_lock_link(p_id text,p_org uuid,p_owner text)
 RETURNS SETOF public.dis_federation_links LANGUAGE sql VOLATILE SECURITY DEFINER
 SET search_path=pg_catalog,public AS $$
 SELECT l.* FROM public.dis_federation_links l
 WHERE l.id=p_id AND l.organization_id=p_org AND l.owner_subject=p_owner
 AND l.owner_subject=current_setting('dis.subject_id',true)
 AND public.dis_organization_role(l.organization_id) IS NOT NULL FOR SHARE OF l
$$;
REVOKE ALL ON FUNCTION public.dis_federation_lock_link(text,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dis_federation_lock_link(text,uuid,text) TO dis_app_safe;
COMMIT;
