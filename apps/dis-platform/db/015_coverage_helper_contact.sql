-- Additive v2 checklist extension. Existing v1 bodies, hashes and history are
-- untouched. Only fixed-choice manual helper contact records are added; no
-- partner identity, confidential reply, dispatch or authenticated acceptance.
CREATE FUNCTION dis_family_helper_valid(p jsonb) RETURNS boolean LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE k text; v jsonb; d text;
BEGIN
 IF p IS NULL OR jsonb_typeof(p)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(p))<>12 OR NOT p ?& ARRAY['sharingChoice','choiceDate','helperRole','channel','contactDate','response','responseDate','responseSource','nextActor','nextStep','followUpDate','stoppedDate'] THEN RETURN false; END IF;
 FOR k,v IN SELECT key,value FROM jsonb_each(p) LOOP IF jsonb_typeof(v)<>'string' THEN RETURN false; END IF; END LOOP;
 IF p->>'sharingChoice'<>ALL(ARRAY['not-chosen','contact-chosen']) OR p->>'helperRole'<>ALL(ARRAY['unassigned','assister','broker','care-team']) OR p->>'channel'<>ALL(ARRAY['none','phone','in-person','secure-service']) OR p->>'response'<>ALL(ARRAY['not-recorded','can-help','waitlisted','unavailable','declined']) OR p->>'responseSource'<>ALL(ARRAY['none','phone-conversation','in-person-conversation','written-reply']) OR p->>'nextActor'<>ALL(ARRAY['unassigned','household','helper']) OR p->>'nextStep'<>ALL(ARRAY['none','contact-helper','wait-for-reply','confirm-next-step','check-waitlist','find-another-helper','use-official-service']) THEN RETURN false; END IF;
 FOREACH k IN ARRAY ARRAY['choiceDate','contactDate','responseDate','followUpDate','stoppedDate'] LOOP
  d:=p->>k;
  IF d<>'' AND (d !~ '^\d{4}-\d{2}-\d{2}$' OR (d::date)::text<>d) THEN RETURN false; END IF;
  IF k<>'followUpDate' AND d<>'' AND d::date>(now() AT TIME ZONE 'UTC')::date THEN RETURN false; END IF;
 END LOOP;
 IF p->>'sharingChoice'='not-chosen' AND (p->>'choiceDate'<>'' OR p->>'contactDate'<>'' OR p->>'response'<>'not-recorded' OR p->>'stoppedDate'<>'') THEN RETURN false; END IF;
 IF p->>'sharingChoice'='contact-chosen' AND (p->>'choiceDate'='' OR p->>'helperRole'='unassigned' OR p->>'channel'='none') THEN RETURN false; END IF;
 IF p->>'contactDate'<>'' AND p->>'contactDate'<p->>'choiceDate' THEN RETURN false; END IF;
 IF p->>'response'='not-recorded' AND (p->>'responseDate'<>'' OR p->>'responseSource'<>'none') THEN RETURN false; END IF;
 IF p->>'response'<>'not-recorded' AND (p->>'contactDate'='' OR p->>'responseDate'='' OR p->>'responseSource'='none' OR p->>'responseDate'<p->>'contactDate') THEN RETURN false; END IF;
 IF p->>'nextActor'='helper' AND p->>'response'<>'can-help' THEN RETURN false; END IF;
 IF p->>'sharingChoice'='contact-chosen' AND p->>'stoppedDate'='' AND (p->>'nextActor'='unassigned' OR p->>'nextStep'='none' OR p->>'followUpDate'='') THEN RETURN false; END IF;
 IF p->>'response'='waitlisted' AND p->>'nextActor'<>'household' THEN RETURN false; END IF;
 IF p->>'response'=ANY(ARRAY['unavailable','declined']) AND p->>'stoppedDate'='' AND (p->>'nextActor'<>'household' OR p->>'nextStep'<>ALL(ARRAY['find-another-helper','use-official-service'])) THEN RETURN false; END IF;
 d:=coalesce(nullif(p->>'responseDate',''),nullif(p->>'contactDate',''),p->>'choiceDate');
 IF p->>'followUpDate'<>'' AND p->>'followUpDate'<d THEN RETURN false; END IF;
 IF p->>'stoppedDate'<>'' AND p->>'stoppedDate'<d THEN RETURN false; END IF;
 RETURN true;
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;
REVOKE ALL ON FUNCTION dis_family_helper_valid(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dis_family_helper_valid(jsonb) TO dis_app_safe;

CREATE OR REPLACE FUNCTION dis_family_coverage_valid(p jsonb) RETURNS boolean LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE item jsonb; step jsonb; k text;
BEGIN
 IF p->>'schemaVersion'='panorama.coverage-plan.v2' THEN
  IF jsonb_typeof(p)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(p))<>9 OR NOT p ?& ARRAY['schemaVersion','state','year','priorities','paths','barriers','steps','reviewDate','helperContact'] OR public.dis_family_helper_valid(p->'helperContact') IS DISTINCT FROM true THEN RETURN false; END IF;
  p:=jsonb_set(p-'helperContact','{schemaVersion}','"panorama.coverage-plan.v1"'::jsonb);
 END IF;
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
