-- Bounded shared capacity for optional CMS previews. No household inputs,
-- quotes, IP addresses, provider keys or identity tokens are stored here.
CREATE TABLE dis_marketplace_preview_usage (
 period_start timestamptz NOT NULL,
 period_kind text NOT NULL CHECK(period_kind IN ('minute','day')),
 bucket text NOT NULL CHECK(bucket='global' OR bucket ~ '^caller:[a-f0-9]{64}$'),
 calls integer NOT NULL CHECK(calls>=0),
 PRIMARY KEY(period_start,period_kind,bucket)
);
CREATE TABLE dis_marketplace_preview_leases (
 id uuid PRIMARY KEY, expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(expires_at>created_at AND expires_at<=created_at+interval '45 seconds')
);
ALTER TABLE dis_marketplace_preview_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_marketplace_preview_usage FORCE ROW LEVEL SECURITY;
ALTER TABLE dis_marketplace_preview_leases ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_marketplace_preview_leases FORCE ROW LEVEL SECURITY;
CREATE POLICY marketplace_usage_server ON dis_marketplace_preview_usage TO dis_app_safe
 USING(current_setting('dis.subject_id',true)='dis:marketplace:quota:v1')
 WITH CHECK(current_setting('dis.subject_id',true)='dis:marketplace:quota:v1');
CREATE POLICY marketplace_lease_server ON dis_marketplace_preview_leases TO dis_app_safe
 USING(current_setting('dis.subject_id',true)='dis:marketplace:quota:v1')
 WITH CHECK(current_setting('dis.subject_id',true)='dis:marketplace:quota:v1');
GRANT SELECT,INSERT,UPDATE,DELETE ON dis_marketplace_preview_usage TO dis_app_safe;
GRANT SELECT,INSERT,DELETE ON dis_marketplace_preview_leases TO dis_app_safe;
