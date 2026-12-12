-- Additive, owner-private coverage checklists. No application, quote, clinical,
-- income, applicant identity or enrollment payload belongs in these tables.
CREATE FUNCTION dis_family_coverage_valid(p jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE item jsonb; step jsonb; k text;
BEGIN
 IF p IS NULL OR jsonb_path_exists(p,'$.** ? (@ == null)') THEN RETURN false; END IF;
 IF jsonb_typeof(p)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(p))<>8 OR NOT p ?& ARRAY['schemaVersion','state','year','priorities','paths','barriers','steps','reviewDate'] THEN RETURN false; END IF;
 IF p->>'schemaVersion'<>'panorama.coverage-plan.v1' OR p->>'state'<>ALL(ARRAY['AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY']) THEN RETURN false; END IF;
 IF jsonb_typeof(p->'year')<>'number' OR p->>'year' !~ '^\d{4}$' OR (p->>'year')::integer NOT BETWEEN 2014 AND 2100 THEN RETURN false; END IF;
 IF jsonb_typeof(p->'priorities')<>'array' OR jsonb_array_length(p->'priorities')>8 OR jsonb_typeof(p->'barriers')<>'array' OR jsonb_array_length(p->'barriers')>7 OR jsonb_typeof(p->'paths')<>'array' OR jsonb_array_length(p->'paths')>12 THEN RETURN false; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p->'priorities') LOOP IF jsonb_typeof(item)<>'string' OR item#>>'{}'<>ALL(ARRAY['monthly-cost','total-cost','current-care','prescriptions','children','language','appointments','continuity']) THEN RETURN false; END IF; END LOOP;
 FOR item IN SELECT value FROM jsonb_array_elements(p->'barriers') LOOP IF jsonb_typeof(item)<>'string' OR item#>>'{}'<>ALL(ARRAY['cost','transport','scheduling','language','internet','capacity','unclear']) THEN RETURN false; END IF; END LOOP;
 FOR item IN SELECT value FROM jsonb_array_elements(p->'paths') LOOP
  IF jsonb_typeof(item)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(item))<>2 OR NOT item ?& ARRAY['group','pathway'] OR item->>'group'<>ALL(ARRAY['adults','children','older-adults','other']) OR item->>'pathway'<>ALL(ARRAY['marketplace','medicaid-chip','employer','medicare','veteran','unsure']) THEN RETURN false; END IF;
 END LOOP;
 IF jsonb_typeof(p->'steps')<>'object' OR (SELECT count(*) FROM jsonb_object_keys(p->'steps'))<>7 OR NOT (p->'steps') ?& ARRAY['route','help','application','decision','selection','activation','access'] THEN RETURN false; END IF;
 FOR k,step IN SELECT key,value FROM jsonb_each(p->'steps') LOOP
  IF jsonb_typeof(step)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(step))<>5 OR NOT step ?& ARRAY['state','responsibleRole','dueDate','eventDate','evidenceKind'] THEN RETURN false; END IF;
  IF step->>'state'<>ALL(ARRAY['pending','reported','confirmation-recorded']) OR step->>'responsibleRole'<>ALL(ARRAY['self','assister','broker','care-team','unassigned']) OR step->>'evidenceKind'<>ALL(ARRAY['none','self-report','partner-contact','official-notice','insurer-contact','care-experience']) THEN RETURN false; END IF;
  IF jsonb_typeof(step->'dueDate')<>'string' OR jsonb_typeof(step->'eventDate')<>'string' OR step->>'dueDate' !~ '^(|\d{4}-\d{2}-\d{2})$' OR step->>'eventDate' !~ '^(|\d{4}-\d{2}-\d{2})$' THEN RETURN false; END IF;
  IF step->>'state'='pending' AND (step->>'eventDate'<>'' OR step->>'evidenceKind'<>'none') THEN RETURN false; END IF;
  IF step->>'state'<>'pending' AND (step->>'eventDate'='' OR step->>'evidenceKind'='none') THEN RETURN false; END IF;
  IF step->>'state'='confirmation-recorded' AND (step->>'evidenceKind'<>ALL(ARRAY['partner-contact','official-notice','insurer-contact']) OR k='access' OR (k='decision' AND step->>'evidenceKind'<>'official-notice') OR (k='activation' AND step->>'evidenceKind'<>'insurer-contact')) THEN RETURN false; END IF;
 END LOOP;
 RETURN jsonb_typeof(p->'reviewDate')='string' AND p->>'reviewDate' ~ '^(|\d{4}-\d{2}-\d{2})$';
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;
REVOKE ALL ON FUNCTION dis_family_coverage_valid(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dis_family_coverage_valid(jsonb) TO dis_app_safe;
CREATE TABLE dis_family_coverage_plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES dis_organizations(id),
 owner_subject text NOT NULL, body jsonb NOT NULL CHECK(octet_length(body::text)<=16384 AND dis_family_coverage_valid(body)),
 digest text NOT NULL CHECK(digest ~ '^[a-f0-9]{64}$'), version integer NOT NULL DEFAULT 1 CHECK(version BETWEEN 1 AND 200),
 creation_request_id uuid NOT NULL, last_mutation_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,organization_id), UNIQUE(organization_id,owner_subject,creation_request_id)
);
CREATE INDEX dis_family_coverage_owner ON dis_family_coverage_plans(organization_id,owner_subject,updated_at DESC,id);
CREATE TABLE dis_family_coverage_versions (
 plan_id uuid NOT NULL, organization_id uuid NOT NULL, owner_subject text NOT NULL,
 version integer NOT NULL, body jsonb NOT NULL, digest text NOT NULL, mutation_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(plan_id,version), UNIQUE(plan_id,mutation_id),
 FOREIGN KEY(plan_id,organization_id) REFERENCES dis_family_coverage_plans(id,organization_id)
);
CREATE FUNCTION dis_family_coverage_keep_version() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' AND (NEW.version<>1 OR NEW.creation_request_id<>NEW.last_mutation_id) THEN RAISE EXCEPTION 'Invalid first coverage revision'; END IF;
 IF TG_OP='UPDATE' AND (NEW.id<>OLD.id OR NEW.organization_id<>OLD.organization_id OR NEW.owner_subject<>OLD.owner_subject OR NEW.creation_request_id<>OLD.creation_request_id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.last_mutation_id=OLD.last_mutation_id) THEN RAISE EXCEPTION 'Invalid coverage revision transition'; END IF;
 INSERT INTO public.dis_family_coverage_versions(plan_id,organization_id,owner_subject,version,body,digest,mutation_id)
 VALUES(NEW.id,NEW.organization_id,NEW.owner_subject,NEW.version,NEW.body,NEW.digest,NEW.last_mutation_id);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION dis_family_coverage_keep_version() FROM PUBLIC;
CREATE TRIGGER dis_family_coverage_version AFTER INSERT OR UPDATE ON dis_family_coverage_plans FOR EACH ROW EXECUTE FUNCTION dis_family_coverage_keep_version();
ALTER TABLE dis_family_coverage_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_family_coverage_plans FORCE ROW LEVEL SECURITY;
CREATE POLICY dis_coverage_read ON dis_family_coverage_plans FOR SELECT USING(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IS NOT NULL);
CREATE POLICY dis_coverage_create ON dis_family_coverage_plans FOR INSERT WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor'));
CREATE POLICY dis_coverage_update ON dis_family_coverage_plans FOR UPDATE USING(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor')) WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IN ('admin','facilitator','contributor'));
ALTER TABLE dis_family_coverage_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_family_coverage_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY dis_coverage_history_read ON dis_family_coverage_versions FOR SELECT USING(owner_subject=current_setting('dis.subject_id',true) AND dis_organization_role(organization_id) IS NOT NULL AND EXISTS(SELECT 1 FROM dis_family_coverage_plans p WHERE p.id=plan_id AND p.organization_id=dis_family_coverage_versions.organization_id));
GRANT SELECT,INSERT ON dis_family_coverage_plans TO dis_app_safe;
GRANT UPDATE(body,digest,version,last_mutation_id,updated_at) ON dis_family_coverage_plans TO dis_app_safe;
GRANT SELECT ON dis_family_coverage_versions TO dis_app_safe;
