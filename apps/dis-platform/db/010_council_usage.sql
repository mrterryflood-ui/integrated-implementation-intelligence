-- Private Council/Ask/recheck share the existing twenty-investigation allowance.
-- Preserve retained counters and dates. Never reset usage or run from a request.
BEGIN;
DO $council_usage$
DECLARE retained_policy record;
BEGIN
 IF to_regclass('public.dis_council_usage') IS NULL THEN
  CREATE TABLE public.dis_council_usage (
   subject_id text NOT NULL,
   usage_day date NOT NULL,
   calls integer NOT NULL DEFAULT 0,
   last_called timestamptz NOT NULL DEFAULT now(),
   PRIMARY KEY(subject_id,usage_day)
  );
 END IF;

 -- An existing table may predate tracked migrations. Adopt only the known
 -- four-column contract; do not coerce, replace, or discard retained records.
 IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='public.dis_council_usage'::regclass AND relkind='r' AND NOT relispartition)
 OR (SELECT count(*) FROM pg_attribute WHERE attrelid='public.dis_council_usage'::regclass AND attnum>0 AND NOT attisdropped)<>4
 OR (SELECT count(*) FROM pg_attribute WHERE attrelid='public.dis_council_usage'::regclass AND attnum>0 AND NOT attisdropped AND attidentity='' AND attgenerated='' AND
  ((attname='subject_id' AND atttypid='text'::regtype) OR (attname='usage_day' AND atttypid='date'::regtype) OR
   (attname='calls' AND atttypid='integer'::regtype) OR (attname='last_called' AND atttypid='timestamptz'::regtype)))<>4
 THEN RAISE EXCEPTION 'RETAINED_COUNCIL_USAGE_SCHEMA_REQUIRES_REVIEW'; END IF;

 -- Tightening null/default/check metadata does not manufacture missing usage.
 -- Invalid historical rows make the enclosing migration transaction roll back.
 ALTER TABLE public.dis_council_usage
  ALTER COLUMN subject_id SET NOT NULL,
  ALTER COLUMN usage_day SET NOT NULL,
  ALTER COLUMN calls SET NOT NULL,
  ALTER COLUMN calls SET DEFAULT 0,
  ALTER COLUMN last_called SET NOT NULL,
  ALTER COLUMN last_called SET DEFAULT now();
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.dis_council_usage'::regclass AND contype='p') THEN
  ALTER TABLE public.dis_council_usage ADD PRIMARY KEY(subject_id,usage_day);
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.dis_council_usage'::regclass AND conname='dis_council_usage_subject_valid') THEN
  ALTER TABLE public.dis_council_usage ADD CONSTRAINT dis_council_usage_subject_valid CHECK(length(subject_id) BETWEEN 1 AND 200);
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.dis_council_usage'::regclass AND conname='dis_council_usage_calls_nonnegative') THEN
  ALTER TABLE public.dis_council_usage ADD CONSTRAINT dis_council_usage_calls_nonnegative CHECK(calls>=0);
 END IF;

 -- Preserve compatible policy names while restricting their role. Unknown
 -- predicates are evidence needing review, not permission to broaden access.
 FOR retained_policy IN SELECT policyname,permissive,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename='dis_council_usage' LOOP
  IF retained_policy.permissive<>'PERMISSIVE' OR retained_policy.cmd<>'ALL'
   OR regexp_replace(coalesce(retained_policy.qual,''),'\s|::text|\(|\)','','g')<>'subject_id=current_setting''dis.subject_id'',true'
   OR regexp_replace(coalesce(retained_policy.with_check,''),'\s|::text|\(|\)','','g')<>'subject_id=current_setting''dis.subject_id'',true'
  THEN RAISE EXCEPTION 'RETAINED_COUNCIL_USAGE_POLICY_REQUIRES_REVIEW'; END IF;
  EXECUTE format('ALTER POLICY %I ON public.dis_council_usage TO dis_app_safe',retained_policy.policyname);
 END LOOP;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='dis_council_usage') THEN
  CREATE POLICY dis_council_usage_owner ON public.dis_council_usage FOR ALL TO dis_app_safe
   USING(subject_id=current_setting('dis.subject_id',true))
   WITH CHECK(subject_id=current_setting('dis.subject_id',true));
 END IF;
 ALTER TABLE public.dis_council_usage ENABLE ROW LEVEL SECURITY;
 ALTER TABLE public.dis_council_usage FORCE ROW LEVEL SECURITY;
 REVOKE ALL ON public.dis_council_usage FROM PUBLIC;
 REVOKE ALL ON public.dis_council_usage FROM dis_app_safe;
 GRANT SELECT,INSERT,UPDATE ON public.dis_council_usage TO dis_app_safe;
END
$council_usage$;
COMMIT;
