-- Additive owner-private continuation in the existing DIS database.
-- Apply explicitly with the existing database migration authority, never from a request.
BEGIN;
CREATE TABLE dis_ecosystem_runs (
 id uuid PRIMARY KEY,
 owner_subject text NOT NULL CHECK(length(owner_subject) BETWEEN 1 AND 200),
 request_key uuid NOT NULL,
 input_digest text NOT NULL CHECK(input_digest ~ '^[a-f0-9]{64}$'),
 version integer NOT NULL DEFAULT 1 CHECK(version > 0),
 body jsonb NOT NULL CHECK(octet_length(body::text) <= 8388608),
 lease_token uuid,
 lease_until timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner_subject,request_key),
 CHECK((lease_token IS NULL) = (lease_until IS NULL))
);
CREATE INDEX dis_ecosystem_owner_recent ON dis_ecosystem_runs(owner_subject,updated_at DESC,id);
ALTER TABLE dis_ecosystem_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_ecosystem_runs FORCE ROW LEVEL SECURITY;
CREATE POLICY dis_ecosystem_owner ON dis_ecosystem_runs
 USING(owner_subject=current_setting('dis.subject_id',true))
 WITH CHECK(owner_subject=current_setting('dis.subject_id',true));
GRANT SELECT,INSERT,UPDATE ON dis_ecosystem_runs TO dis_app_safe;
COMMIT;
