-- Additive public inference accounting. Apply deliberately with the schema owner;
-- never at application startup. No questions, source text, IPs or identity tokens.
CREATE TABLE dis_public_inquiry_budgets (
 usage_day date NOT NULL, bucket text NOT NULL CHECK(bucket='global' OR bucket='peer' OR bucket ~ '^caller:[a-f0-9]{64}$'),
 calls integer NOT NULL DEFAULT 0 CHECK(calls>=0), output_tokens integer NOT NULL DEFAULT 0 CHECK(output_tokens>=0),
 updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(usage_day,bucket)
);
CREATE TABLE dis_public_inquiry_requests (
 request_id uuid PRIMARY KEY, caller_hash text NOT NULL CHECK(caller_hash ~ '^[a-f0-9]{64}$'),
 request_hash text NOT NULL CHECK(request_hash ~ '^[a-f0-9]{64}$'), usage_day date NOT NULL,
 lane text NOT NULL CHECK(lane IN ('direct','peer')), output_tokens integer NOT NULL CHECK(output_tokens BETWEEN 1 AND 8192),
 state text NOT NULL CHECK(state IN ('RESERVED','DISPATCHED','COMPLETED','RELEASED','UNCONFIRMED')),
 reported_cost_usd numeric CHECK(reported_cost_usd>=0), failure_code text CHECK(length(failure_code)<=100),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dis_public_inquiry_caller_day ON dis_public_inquiry_requests(caller_hash,usage_day);
CREATE TABLE dis_public_inquiry_control (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), hold_reason text CHECK(length(hold_reason)<=100), updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO dis_public_inquiry_control(singleton) VALUES(true);
-- Carry the old shared canary reservation forward conservatively on cutover.
-- Its provider/cost was not recorded, so count it against both global and peer
-- capacity. Deployment must not grant a second paid peer allowance that day.
DO $$
DECLARE old_calls integer; previous_subject text;
BEGIN
 IF to_regclass('public.dis_council_usage') IS NOT NULL THEN
  previous_subject:=current_setting('dis.subject_id',true);
  PERFORM set_config('dis.subject_id','dis:public:single-model',true);
  EXECUTE 'SELECT calls FROM dis_council_usage WHERE subject_id=$1 AND usage_day=CURRENT_DATE'
   INTO old_calls USING 'dis:public:single-model';
  PERFORM set_config('dis.subject_id',coalesce(previous_subject,''),true);
  IF old_calls>0 THEN
   INSERT INTO dis_public_inquiry_budgets(usage_day,bucket,calls,output_tokens)
    VALUES((now() AT TIME ZONE 'UTC')::date,'global',old_calls,old_calls*650),
          ((now() AT TIME ZONE 'UTC')::date,'peer',old_calls,old_calls*650);
  END IF;
 END IF;
END $$;
ALTER TABLE dis_public_inquiry_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_public_inquiry_budgets FORCE ROW LEVEL SECURITY;
ALTER TABLE dis_public_inquiry_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_public_inquiry_requests FORCE ROW LEVEL SECURITY;
ALTER TABLE dis_public_inquiry_control ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_public_inquiry_control FORCE ROW LEVEL SECURITY;
CREATE POLICY dis_public_budget_server ON dis_public_inquiry_budgets
 USING(current_setting('dis.subject_id',true)='dis:public:quota:v1')
 WITH CHECK(current_setting('dis.subject_id',true)='dis:public:quota:v1');
CREATE POLICY dis_public_request_server ON dis_public_inquiry_requests
 USING(current_setting('dis.subject_id',true)='dis:public:quota:v1')
 WITH CHECK(current_setting('dis.subject_id',true)='dis:public:quota:v1');
CREATE POLICY dis_public_control_server ON dis_public_inquiry_control
 USING(current_setting('dis.subject_id',true)='dis:public:quota:v1')
 WITH CHECK(current_setting('dis.subject_id',true)='dis:public:quota:v1');
GRANT SELECT,INSERT,UPDATE ON dis_public_inquiry_budgets,dis_public_inquiry_requests TO dis_app_safe;
GRANT SELECT,UPDATE ON dis_public_inquiry_control TO dis_app_safe;
