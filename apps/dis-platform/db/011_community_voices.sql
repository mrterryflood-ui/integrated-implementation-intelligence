-- Community Voices: lived experience, labeled as experience, separate from
-- evidence. Every post waits in a review queue; only the owner or an
-- approved moderator can publish it. Owner decision, Dec 8 2026:
-- "me plus approved moderators".
--
-- Identities (set server-side as dis.subject_id after Clerk verification):
--   <clerk user id>        a signed-in person
--   dis:community:owner    the owner, only after a verified owner email match
--   dis:public:voices      anonymous readers (approved posts only)
BEGIN;
DO $community_voices$
BEGIN
 IF to_regclass('public.dis_community_voices') IS NOT NULL OR to_regclass('public.dis_community_moderators') IS NOT NULL THEN
  RAISE EXCEPTION 'RETAINED_COMMUNITY_VOICES_SCHEMA_REQUIRES_REVIEW';
 END IF;
 CREATE TABLE public.dis_community_moderators(
  subject_id text PRIMARY KEY CHECK(length(subject_id) BETWEEN 1 AND 200 AND subject_id NOT LIKE 'dis:%'),
  display_name text NOT NULL CHECK(length(display_name) BETWEEN 1 AND 80),
  added_at timestamptz NOT NULL DEFAULT now()
 );
 CREATE TABLE public.dis_community_voices(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_subject text NOT NULL CHECK(length(author_subject) BETWEEN 1 AND 200 AND author_subject NOT LIKE 'dis:%'),
  display_name text CHECK(display_name IS NULL OR length(display_name) BETWEEN 1 AND 60),
  place text CHECK(place IS NULL OR length(place) BETWEEN 1 AND 80),
  topic text NOT NULL CHECK(length(topic) BETWEEN 1 AND 60),
  body text NOT NULL CHECK(length(body) BETWEEN 20 AND 1500),
  status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED')),
  reviewed_by text CHECK(reviewed_by IS NULL OR length(reviewed_by) BETWEEN 1 AND 200),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK((status='PENDING')=(reviewed_by IS NULL AND reviewed_at IS NULL))
 );
 CREATE INDEX dis_community_voices_published ON public.dis_community_voices(status,created_at DESC);
 ALTER TABLE public.dis_community_moderators ENABLE ROW LEVEL SECURITY; ALTER TABLE public.dis_community_moderators FORCE ROW LEVEL SECURITY;
 ALTER TABLE public.dis_community_voices ENABLE ROW LEVEL SECURITY; ALTER TABLE public.dis_community_voices FORCE ROW LEVEL SECURITY;

 -- Moderators: the owner manages the list; a moderator can see that they are one.
 CREATE POLICY dis_community_moderators_read ON public.dis_community_moderators FOR SELECT TO dis_app_safe
  USING(current_setting('dis.subject_id',true)='dis:community:owner' OR subject_id=current_setting('dis.subject_id',true));
 CREATE POLICY dis_community_moderators_add ON public.dis_community_moderators FOR INSERT TO dis_app_safe
  WITH CHECK(current_setting('dis.subject_id',true)='dis:community:owner');
 CREATE POLICY dis_community_moderators_remove ON public.dis_community_moderators FOR DELETE TO dis_app_safe
  USING(current_setting('dis.subject_id',true)='dis:community:owner');

 -- Posts: anyone reads approved; authors read their own; reviewers read the queue.
 CREATE POLICY dis_community_voices_read ON public.dis_community_voices FOR SELECT TO dis_app_safe
  USING(status='APPROVED' OR author_subject=current_setting('dis.subject_id',true)
   OR current_setting('dis.subject_id',true)='dis:community:owner'
   OR EXISTS(SELECT 1 FROM public.dis_community_moderators m WHERE m.subject_id=current_setting('dis.subject_id',true)));
 -- A signed-in person submits only as themself, and only into the queue.
 CREATE POLICY dis_community_voices_submit ON public.dis_community_voices FOR INSERT TO dis_app_safe
  WITH CHECK(author_subject=current_setting('dis.subject_id',true) AND status='PENDING' AND reviewed_by IS NULL AND reviewed_at IS NULL);
 -- Only the owner or an approved moderator decides, and records who decided.
 CREATE POLICY dis_community_voices_review ON public.dis_community_voices FOR UPDATE TO dis_app_safe
  USING(current_setting('dis.subject_id',true)='dis:community:owner'
   OR EXISTS(SELECT 1 FROM public.dis_community_moderators m WHERE m.subject_id=current_setting('dis.subject_id',true)))
  WITH CHECK(status IN ('APPROVED','REJECTED') AND reviewed_by=current_setting('dis.subject_id',true) AND reviewed_at IS NOT NULL);

 REVOKE ALL ON public.dis_community_moderators,public.dis_community_voices FROM PUBLIC;
 GRANT SELECT,INSERT,DELETE ON public.dis_community_moderators TO dis_app_safe;
 GRANT SELECT,INSERT ON public.dis_community_voices TO dis_app_safe;
 GRANT UPDATE(status,reviewed_by,reviewed_at) ON public.dis_community_voices TO dis_app_safe;
END
$community_voices$;
COMMIT;
