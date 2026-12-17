-- Operator provisions participating organizations and qualified individuals only after their agreement.
-- No organizations, members, residents, demo identities, or partner authority are seeded.
CREATE TABLE dis_navigation_partners (
  organization_id uuid PRIMARY KEY REFERENCES dis_organizations(id), domains text[] NOT NULL,
  navigation boolean NOT NULL DEFAULT false, enabled boolean NOT NULL DEFAULT true,
  CHECK(domains <@ ARRAY['housing','food','utilities','transportation','safety','family','childcare-education','work-income','health-access','legal']::text[])
);
CREATE TABLE dis_navigation_staff (
  organization_id uuid NOT NULL REFERENCES dis_navigation_partners(organization_id),
  subject_id text NOT NULL, domains text[] NOT NULL, navigation boolean NOT NULL DEFAULT false,
  enabled boolean NOT NULL DEFAULT true, can_provide boolean NOT NULL DEFAULT false, can_measure boolean NOT NULL DEFAULT false, PRIMARY KEY(organization_id,subject_id),
  FOREIGN KEY(organization_id,subject_id) REFERENCES dis_organization_members(organization_id,subject_id),
  CHECK(domains <@ ARRAY['housing','food','utilities','transportation','safety','family','childcare-education','work-income','health-access','legal']::text[])
);
CREATE TABLE dis_navigation_episodes (
  id uuid PRIMARY KEY, resident text NOT NULL, domains text[] NOT NULL, version integer NOT NULL DEFAULT 1,
  navigator_org uuid REFERENCES dis_navigation_partners(organization_id), navigator_actor text,
  navigator_domains text[] NOT NULL DEFAULT '{}', navigator_expires timestamptz, navigator_version integer NOT NULL DEFAULT 1,
  resident_report text CHECK(resident_report IN ('received_help','still_need_help')), measured boolean NOT NULL DEFAULT false,
  measurement_since timestamptz, sensitive boolean NOT NULL DEFAULT false, opened_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dis_navigation_resident_idx ON dis_navigation_episodes(resident,opened_at DESC);
CREATE INDEX dis_navigation_navigator_idx ON dis_navigation_episodes(navigator_org) WHERE navigator_org IS NOT NULL;
CREATE TABLE dis_navigation_grants (
  episode_id uuid REFERENCES dis_navigation_episodes(id), organization_id uuid REFERENCES dis_navigation_partners(organization_id),
  domain text NOT NULL, status text NOT NULL CHECK(status IN ('requested','acknowledged','accepted','declined','service_reported','unable')),
  active boolean NOT NULL DEFAULT true, version integer NOT NULL DEFAULT 1, expires_at timestamptz NOT NULL,
  PRIMARY KEY(episode_id,organization_id,domain)
);
CREATE INDEX dis_navigation_grant_org_idx ON dis_navigation_grants(organization_id,episode_id) WHERE active;
CREATE TABLE dis_navigation_operations (
  actor text NOT NULL, operation_id uuid NOT NULL, episode_id uuid NOT NULL REFERENCES dis_navigation_episodes(id),
  command_digest bytea NOT NULL, action text NOT NULL, organization_id uuid, domain text, report text,
  occurred_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(actor,operation_id)
);
CREATE INDEX dis_navigation_measure_idx ON dis_navigation_operations(organization_id,episode_id,occurred_at);
ALTER TABLE dis_navigation_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_navigation_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_navigation_episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_navigation_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE dis_navigation_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON dis_navigation_partners,dis_navigation_staff,dis_navigation_episodes,dis_navigation_grants,dis_navigation_operations FROM PUBLIC,dis_app_safe;

-- This private helper enforces both current membership and the operator-approved responsibility.
CREATE FUNCTION dis_navigation_staff_ok(org uuid, actor text, areas text[], needs_navigator boolean)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.dis_navigation_staff s
 JOIN public.dis_navigation_partners p USING(organization_id)
 JOIN public.dis_organization_members m USING(organization_id,subject_id)
 WHERE s.organization_id=org AND s.subject_id=actor AND s.enabled AND p.enabled AND m.active
 AND m.role IN ('admin','facilitator','contributor') AND areas <@ s.domains AND areas <@ p.domains
 AND (needs_navigator AND s.navigation AND p.navigation OR NOT needs_navigator AND (cardinality(areas)=0 OR s.can_provide)))
$$;
REVOKE ALL ON FUNCTION dis_navigation_staff_ok(uuid,text,text[],boolean) FROM PUBLIC,dis_app_safe;

-- The city selector has no reason to read an episode or an individual grant.
CREATE FUNCTION dis_navigation_measurement_organizations() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.organization_id,'name',o.name) ORDER BY o.name,p.organization_id),'[]'::jsonb)
 FROM public.dis_navigation_partners p JOIN public.dis_organizations o ON o.id=p.organization_id
 JOIN public.dis_navigation_staff s ON s.organization_id=p.organization_id AND s.subject_id=nullif(current_setting('dis.subject_id',true),'')
 WHERE s.can_measure AND public.dis_navigation_staff_ok(p.organization_id,s.subject_id,'{}',false)
$$;
REVOKE ALL ON FUNCTION dis_navigation_measurement_organizations() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dis_navigation_measurement_organizations() TO dis_app_safe;

CREATE FUNCTION dis_navigation_dashboard(before_time timestamptz DEFAULT NULL,before_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE actor text:=nullif(current_setting('dis.subject_id',true),''); result jsonb;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
 WITH partner AS (
   SELECT p.organization_id id,o.name,p.domains,p.navigation,public.dis_navigation_staff_ok(p.organization_id,actor,'{}',true) claim,
     EXISTS(SELECT 1 FROM public.dis_navigation_staff ms WHERE ms.organization_id=p.organization_id AND ms.subject_id=actor AND ms.can_measure AND public.dis_navigation_staff_ok(p.organization_id,actor,'{}',false)) measure,
     ARRAY(SELECT d FROM unnest(p.domains) d WHERE public.dis_navigation_staff_ok(p.organization_id,actor,ARRAY[d],false)) report_domains
   FROM public.dis_navigation_partners p JOIN public.dis_organizations o ON o.id=p.organization_id WHERE p.enabled
 ), permitted AS (
   SELECT e.*,e.resident=actor own,
     e.navigator_expires>now() AND e.navigator_actor=actor AND public.dis_navigation_staff_ok(e.navigator_org,actor,e.navigator_domains,true) nav,
     e.navigator_expires>now() AND e.resident<>actor AND public.dis_navigation_staff_ok(e.navigator_org,actor,e.navigator_domains,true)
       AND NOT public.dis_navigation_staff_ok(e.navigator_org,e.navigator_actor,e.navigator_domains,true) candidate,
     EXISTS(SELECT 1 FROM public.dis_navigation_grants g WHERE g.episode_id=e.id AND g.active AND g.expires_at>now()
       AND public.dis_navigation_staff_ok(g.organization_id,actor,ARRAY[g.domain],false)) provider
   FROM public.dis_navigation_episodes e
   WHERE e.resident=actor OR e.navigator_org IN(SELECT id FROM partner WHERE claim)
     OR EXISTS(SELECT 1 FROM public.dis_navigation_grants g JOIN partner p ON p.id=g.organization_id AND g.domain=ANY(p.report_domains)
       WHERE g.episode_id=e.id AND g.active AND g.expires_at>now())
 ), authorized_page AS (
   SELECT * FROM permitted WHERE (own OR nav OR candidate OR provider)
     AND (before_time IS NULL OR opened_at < before_time OR (opened_at = before_time AND id > before_id))
   ORDER BY opened_at DESC,id LIMIT 101
 ), visible AS (
   SELECT * FROM authorized_page ORDER BY opened_at DESC,id LIMIT 100
 ), projection AS (
   SELECT e.id,e.opened_at,jsonb_build_object(
     'id',e.id,'roles',array_remove(ARRAY[CASE WHEN own THEN 'resident' END,CASE WHEN nav THEN 'navigator' END,
       CASE WHEN candidate THEN 'candidate_navigator' END,CASE WHEN provider THEN 'provider' END],NULL),
     'version',CASE WHEN own THEN e.version END,'domains',CASE WHEN own THEN e.domains WHEN nav THEN e.navigator_domains ELSE '{}'::text[] END,
     'navigator',CASE WHEN own OR nav OR candidate THEN jsonb_build_object(
       'status',CASE WHEN e.navigator_org IS NULL OR e.navigator_expires<=now() OR NOT EXISTS(SELECT 1 FROM partner p WHERE p.id=e.navigator_org AND p.navigation) THEN 'waiting'
         WHEN public.dis_navigation_staff_ok(e.navigator_org,e.navigator_actor,e.navigator_domains,true) THEN 'assigned' ELSE 'offered' END,
       'organizationId',CASE WHEN e.navigator_expires>now() THEN e.navigator_org END,
       'name',CASE WHEN e.navigator_expires>now() AND public.dis_navigation_staff_ok(e.navigator_org,e.navigator_actor,e.navigator_domains,true)
         THEN (SELECT display_name FROM public.dis_organization_members WHERE subject_id=e.navigator_actor AND organization_id=e.navigator_org) END,
       'version',e.navigator_version)
       ELSE jsonb_build_object('status','private','organizationId',NULL,'name',NULL,'version',NULL) END,
     'grants',coalesce((SELECT jsonb_agg(jsonb_build_object('organizationId',g.organization_id,'organizationName',o.name,'domain',g.domain,'status',g.status,'version',g.version) ORDER BY g.domain,o.name,g.organization_id)
       FROM public.dis_navigation_grants g JOIN public.dis_organizations o ON o.id=g.organization_id
       WHERE g.episode_id=e.id AND g.active AND g.expires_at>now() AND
        (own OR nav AND g.domain=ANY(e.navigator_domains) OR public.dis_navigation_staff_ok(g.organization_id,actor,ARRAY[g.domain],false))),'[]'::jsonb),
     'residentReport',CASE WHEN own OR nav THEN e.resident_report END,'measurementConsent',CASE WHEN own THEN e.measured END
   ) body FROM visible e
 )
 SELECT jsonb_build_object('identity','authenticated','partners',coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'domains',p.domains,'navigation',p.navigation,'canClaim',p.claim,'canMeasure',p.measure,'canReportDomains',p.report_domains) ORDER BY p.name,p.id) FROM partner p),'[]'::jsonb),
  'episodes',coalesce((SELECT jsonb_agg(body ORDER BY opened_at DESC,id) FROM projection),'[]'::jsonb),
  'nextCursor',CASE WHEN (SELECT count(*) FROM authorized_page)>100 THEN
    (SELECT to_char(opened_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') || '|' || id::text
      FROM visible ORDER BY opened_at ASC,id DESC LIMIT 1) END) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION dis_navigation_dashboard(timestamptz,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dis_navigation_dashboard(timestamptz,uuid) TO dis_app_safe;

CREATE FUNCTION dis_navigation_apply(eid uuid, op uuid, act text, ver integer, org uuid, area text, areas text[],
  next_state text, own_report text, confirmed boolean, confirmed_safety boolean, allow_measurement boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 actor text:=nullif(current_setting('dis.subject_id',true),'');
 allowed constant text[]:=ARRAY['housing','food','utilities','transportation','safety','family','childcare-education','work-income','health-access','legal'];
 e public.dis_navigation_episodes%ROWTYPE; g public.dis_navigation_grants%ROWTYPE;
 old_digest bytea; operation_digest bytea;
BEGIN
 IF actor IS NULL OR length(actor)>200 THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
 IF eid IS NULL OR op IS NULL OR eid=op OR act IS NULL OR NOT(act=ANY(ARRAY['open','choose_navigator','withdraw_navigator','claim_navigator','grant','withdraw','provider_update','report','measure_consent']))
    OR ver IS NULL OR ver<0 OR areas IS NULL OR array_position(areas,NULL) IS NOT NULL OR NOT areas <@ allowed OR cardinality(areas)>10
    OR (area IS NOT NULL AND NOT area=ANY(allowed)) THEN RAISE EXCEPTION 'Invalid request' USING ERRCODE='22023'; END IF;
 operation_digest:=sha256(convert_to(jsonb_build_array(eid,act,ver,org,area,areas,next_state,own_report,confirmed,confirmed_safety,allow_measurement)::text,'UTF8'));
 PERFORM pg_advisory_xact_lock(hashtextextended(actor||':'||op::text,1));
 SELECT o.command_digest INTO old_digest FROM public.dis_navigation_operations o WHERE o.actor=nullif(current_setting('dis.subject_id',true),'') AND o.operation_id=op;
 IF FOUND THEN
   IF old_digest<>operation_digest THEN RAISE EXCEPTION 'Operation already used with a different request' USING ERRCODE='40001'; END IF;
   RETURN jsonb_build_object('recorded',true,'replayed',true,'episodeId',eid);
 END IF;
 IF act='open' THEN
   IF confirmed IS NOT TRUE OR ver<>0 OR 'safety'=ANY(areas) OR org IS NOT NULL OR area IS NOT NULL THEN RAISE EXCEPTION 'Enrollment consent required' USING ERRCODE='22023'; END IF;
   INSERT INTO public.dis_navigation_episodes(id,resident,domains,measured,measurement_since) VALUES(eid,actor,areas,coalesce(allow_measurement,false),CASE WHEN allow_measurement THEN now() END)
     ON CONFLICT DO NOTHING;
   IF NOT FOUND THEN RAISE EXCEPTION 'Episode could not be opened' USING ERRCODE='40001'; END IF;
 ELSE
   SELECT * INTO e FROM public.dis_navigation_episodes WHERE id=eid FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Episode access unavailable' USING ERRCODE='42501'; END IF;
   IF act NOT IN ('claim_navigator','provider_update') THEN
     IF e.resident<>actor THEN RAISE EXCEPTION 'Resident permission required' USING ERRCODE='42501'; END IF;
     IF ver<>e.version THEN RAISE EXCEPTION 'Refresh the episode' USING ERRCODE='40001'; END IF;
   END IF;
   IF act='choose_navigator' THEN
     IF confirmed IS NOT TRUE OR cardinality(areas)=0 OR ('safety'=ANY(areas) AND confirmed_safety IS NOT TRUE)
       OR NOT EXISTS(SELECT 1 FROM public.dis_navigation_partners WHERE organization_id=org AND enabled AND navigation AND areas <@ domains)
       THEN RAISE EXCEPTION 'Choose a participating navigator and confirm the domains' USING ERRCODE='22023'; END IF;
     UPDATE public.dis_navigation_episodes SET sensitive=sensitive OR 'safety'=ANY(areas),navigator_org=org,navigator_actor=CASE WHEN navigator_org=org AND navigator_expires>now() AND public.dis_navigation_staff_ok(org,navigator_actor,areas,true) THEN navigator_actor END,navigator_domains=areas,navigator_expires=now()+interval '30 days',
       navigator_version=navigator_version+1,version=version+1 WHERE id=eid;
   ELSIF act='withdraw_navigator' THEN
     UPDATE public.dis_navigation_episodes SET navigator_org=NULL,navigator_actor=NULL,navigator_domains='{}',navigator_expires=NULL,
       navigator_version=navigator_version+1,version=version+1 WHERE id=eid;
   ELSIF act='claim_navigator' THEN
     IF e.resident=actor OR e.navigator_org IS DISTINCT FROM org OR e.navigator_expires IS NULL OR e.navigator_expires<=now()
       OR NOT public.dis_navigation_staff_ok(org,actor,e.navigator_domains,true) THEN RAISE EXCEPTION 'Navigation assignment unavailable' USING ERRCODE='42501'; END IF;
     IF ver<>e.navigator_version OR public.dis_navigation_staff_ok(org,e.navigator_actor,e.navigator_domains,true)
       THEN RAISE EXCEPTION 'Navigation assignment changed' USING ERRCODE='40001'; END IF;
     UPDATE public.dis_navigation_episodes SET navigator_actor=actor,navigator_version=navigator_version+1,version=version+1 WHERE id=eid;
   ELSIF act='grant' THEN
     IF confirmed IS NOT TRUE OR area IS NULL OR (area='safety' AND confirmed_safety IS NOT TRUE)
       OR NOT EXISTS(SELECT 1 FROM public.dis_navigation_partners WHERE organization_id=org AND enabled AND area=ANY(domains))
       THEN RAISE EXCEPTION 'Named recipient and domain consent required' USING ERRCODE='22023'; END IF;
     INSERT INTO public.dis_navigation_grants(episode_id,organization_id,domain,status,expires_at)
       VALUES(eid,org,area,'requested',now()+interval '30 days') ON CONFLICT(episode_id,organization_id,domain) DO UPDATE
       SET active=true,status='requested',expires_at=excluded.expires_at,version=public.dis_navigation_grants.version+1
       WHERE NOT public.dis_navigation_grants.active OR public.dis_navigation_grants.expires_at<=now();
     IF NOT FOUND THEN RAISE EXCEPTION 'An active grant already exists' USING ERRCODE='40001'; END IF;
     UPDATE public.dis_navigation_episodes SET sensitive=sensitive OR area='safety',version=version+1 WHERE id=eid;
   ELSIF act='withdraw' THEN
     UPDATE public.dis_navigation_grants SET active=false,version=version+1 WHERE episode_id=eid AND organization_id=org AND domain=area AND active;
     IF NOT FOUND THEN RAISE EXCEPTION 'Grant no longer active' USING ERRCODE='40001'; END IF;
     UPDATE public.dis_navigation_episodes SET version=version+1 WHERE id=eid;
   ELSIF act='provider_update' THEN
     IF e.resident=actor OR area IS NULL OR NOT public.dis_navigation_staff_ok(org,actor,ARRAY[area],false)
       THEN RAISE EXCEPTION 'Provider responsibility unavailable' USING ERRCODE='42501'; END IF;
     SELECT * INTO g FROM public.dis_navigation_grants WHERE episode_id=eid AND organization_id=org AND domain=area AND active AND expires_at>now() FOR UPDATE;
     IF NOT FOUND THEN RAISE EXCEPTION 'Provider responsibility unavailable' USING ERRCODE='42501'; END IF;
     IF next_state IS NULL OR ver<>g.version OR NOT ((g.status='requested' AND next_state IN ('acknowledged','declined'))
       OR (g.status='acknowledged' AND next_state IN ('accepted','declined')) OR (g.status='accepted' AND next_state IN ('service_reported','unable')))
       THEN RAISE EXCEPTION 'Refresh the referral or choose an applicable transition' USING ERRCODE='40001'; END IF;
     UPDATE public.dis_navigation_grants SET status=next_state,version=version+1 WHERE episode_id=eid AND organization_id=org AND domain=area;
   ELSIF act='report' THEN
     IF own_report IS NULL OR own_report NOT IN ('received_help','still_need_help') THEN RAISE EXCEPTION 'Choose a resident outcome' USING ERRCODE='22023'; END IF;
     UPDATE public.dis_navigation_episodes SET resident_report=own_report,version=version+1 WHERE id=eid;
   ELSIF act='measure_consent' THEN
     IF allow_measurement IS NULL THEN RAISE EXCEPTION 'Measurement choice required' USING ERRCODE='22023'; END IF;
     UPDATE public.dis_navigation_episodes SET measurement_since=CASE WHEN allow_measurement THEN coalesce(measurement_since,now()) END,measured=allow_measurement,version=version+1 WHERE id=eid;
   END IF;
 END IF;
 INSERT INTO public.dis_navigation_operations(actor,operation_id,episode_id,command_digest,action,organization_id,domain,report)
   VALUES(actor,op,eid,operation_digest,act,CASE WHEN act IN ('grant','provider_update','claim_navigator','choose_navigator','withdraw') THEN org END,
    CASE WHEN act IN ('grant','provider_update','withdraw') THEN area END,
    CASE WHEN act='provider_update' THEN next_state WHEN act='report' THEN own_report END);
 RETURN jsonb_build_object('recorded',true,'replayed',false,'episodeId',eid);
END $$;
REVOKE ALL ON FUNCTION dis_navigation_apply(uuid,uuid,text,integer,uuid,text,text[],text,text,boolean,boolean,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dis_navigation_apply(uuid,uuid,text,integer,uuid,text,text[],text,text,boolean,boolean,boolean) TO dis_app_safe;

-- A single closed UTC-month cohort with complete 30-day observation. No public or cross-organization filter.
CREATE FUNCTION dis_navigation_measures(org uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE actor text:=nullif(current_setting('dis.subject_id',true),''); start_at timestamptz; end_at timestamptz; counts jsonb; n integer; result jsonb; k text; v integer;
BEGIN
 IF actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.dis_navigation_staff s WHERE s.organization_id=org AND s.subject_id=actor AND s.can_measure
    AND public.dis_navigation_staff_ok(org,actor,'{}',false)) THEN RAISE EXCEPTION 'Measurement role unavailable' USING ERRCODE='42501'; END IF;
 -- Three months back leaves every member a full 30-day window, including February.
 start_at:=(date_trunc('month',now() AT TIME ZONE 'UTC')-interval '3 months') AT TIME ZONE 'UTC';
 end_at:=((start_at AT TIME ZONE 'UTC')+interval '1 month') AT TIME ZONE 'UTC';
 WITH cohort AS (
   SELECT o.episode_id,min(o.occurred_at) first_grant FROM public.dis_navigation_operations o JOIN public.dis_navigation_episodes e ON e.id=o.episode_id
   WHERE e.measured AND NOT e.sensitive AND o.organization_id=org AND o.action='grant' AND o.domain<>'safety'
     AND o.occurred_at>=start_at AND o.occurred_at<end_at AND e.measurement_since<=o.occurred_at GROUP BY o.episode_id
 ), evidence AS (
   SELECT c.episode_id,coalesce(bool_or(o.organization_id=org AND o.action='provider_update' AND o.report='acknowledged'),false) acknowledged,
     coalesce(bool_or(o.organization_id=org AND o.action='provider_update' AND o.report='service_reported'),false) service,
     coalesce(bool_or(o.action='report' AND o.report='received_help'),false) resident_help,
     coalesce(bool_or(o.action='report' AND o.report='still_need_help'),false) continued_need
   FROM cohort c LEFT JOIN public.dis_navigation_operations o ON o.episode_id=c.episode_id AND o.occurred_at>=c.first_grant AND o.occurred_at<c.first_grant+interval '30 days'
   GROUP BY c.episode_id
 ) SELECT count(*)::int,jsonb_build_object('providerAcknowledged',count(*) FILTER(WHERE acknowledged),'providerReportedService',count(*) FILTER(WHERE service),
        'residentReportedHelp',count(*) FILTER(WHERE resident_help),'residentRequestedFurtherHelp',count(*) FILTER(WHERE continued_need)) INTO n,counts FROM evidence;
 result:='{}'::jsonb;
 FOR k,v IN SELECT key,value::int FROM jsonb_each_text(counts) LOOP
   result:=result||jsonb_build_object(k,CASE WHEN n>=20 AND v>=10 AND n-v>=10 THEN v END);
 END LOOP;
 RETURN jsonb_build_object('unit','distinct consenting episodes','periodStart',start_at,'periodEnd',end_at,'followUpDays',30,'minimumCell',10,
   'eligibleEpisodes',CASE WHEN n>=20 THEN n END,'observed',result,
   'interpretation','Resident reports describe the whole episode. Provider events are reports by this organization. Suppressed values are unknown to the reader.');
END $$;
REVOKE ALL ON FUNCTION dis_navigation_measures(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dis_navigation_measures(uuid) TO dis_app_safe;
