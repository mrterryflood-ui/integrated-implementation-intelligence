-- Fresh-database companion to 001_live_schema_baseline.sql. Run after 001 and
-- before 002 on a NEW database only. Supplies the base-table policies 001 left
-- to "a reviewed migration system", and the runtime tables whose definitions
-- were never committed as migrations. Every table forces row-level security;
-- the restricted role sees only rows owned by the verified subject.
BEGIN;
-- Base tables from 001: owner-scoped policies and grants.
CREATE POLICY dis_subject_self_insert ON dis_subjects FOR INSERT TO dis_app_safe WITH CHECK(subject_id=current_setting('dis.subject_id',true));
CREATE POLICY dis_subject_self_select ON dis_subjects FOR SELECT TO dis_app_safe USING(subject_id=current_setting('dis.subject_id',true));
CREATE POLICY dis_workspaces_owner_select ON dis_workspaces FOR SELECT TO dis_app_safe USING(owner_subject=current_setting('dis.subject_id',true));
CREATE POLICY dis_workspace_self_insert ON dis_workspaces FOR INSERT TO dis_app_safe WITH CHECK(owner_subject=current_setting('dis.subject_id',true));
CREATE POLICY dis_nodes_owner_select ON dis_knowledge_nodes FOR SELECT TO dis_app_safe USING(EXISTS(SELECT 1 FROM dis_workspaces w WHERE w.id=dis_knowledge_nodes.workspace_id AND w.owner_subject=current_setting('dis.subject_id',true)));
CREATE POLICY dis_nodes_owner_insert ON dis_knowledge_nodes FOR INSERT TO dis_app_safe WITH CHECK(EXISTS(SELECT 1 FROM dis_workspaces w WHERE w.id=dis_knowledge_nodes.workspace_id AND w.owner_subject=current_setting('dis.subject_id',true)));
CREATE POLICY dis_edges_owner_select ON dis_knowledge_edges FOR SELECT TO dis_app_safe USING(EXISTS(SELECT 1 FROM dis_workspaces w WHERE w.id=dis_knowledge_edges.workspace_id AND w.owner_subject=current_setting('dis.subject_id',true)));
CREATE POLICY dis_edges_owner_insert ON dis_knowledge_edges FOR INSERT TO dis_app_safe WITH CHECK(EXISTS(SELECT 1 FROM dis_workspaces w WHERE w.id=dis_knowledge_edges.workspace_id AND w.owner_subject=current_setting('dis.subject_id',true)));
GRANT SELECT,INSERT ON dis_subjects TO dis_app_safe;
GRANT SELECT,INSERT ON dis_workspaces TO dis_app_safe;
GRANT SELECT,INSERT ON dis_knowledge_nodes,dis_knowledge_edges TO dis_app_safe;

-- Casework and its event history.
CREATE TABLE dis_casework(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),workspace_id uuid NOT NULL REFERENCES dis_workspaces(id),owner_subject text NOT NULL,title text NOT NULL,question text NOT NULL,report jsonb NOT NULL,playbook jsonb NOT NULL,version integer NOT NULL DEFAULT 1 CHECK(version>0),status text NOT NULL DEFAULT 'ACTIVE',created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE dis_case_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),case_id uuid NOT NULL REFERENCES dis_casework(id),workspace_id uuid NOT NULL REFERENCES dis_workspaces(id),owner_subject text NOT NULL,event_type text NOT NULL CHECK(event_type IN ('CREATED','CHECKPOINT','REASSESSMENT','NOTE')),payload jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE dis_casework ENABLE ROW LEVEL SECURITY; ALTER TABLE dis_casework FORCE ROW LEVEL SECURITY;
ALTER TABLE dis_case_events ENABLE ROW LEVEL SECURITY; ALTER TABLE dis_case_events FORCE ROW LEVEL SECURITY;
CREATE POLICY dis_casework_select ON dis_casework FOR SELECT TO dis_app_safe USING(owner_subject=current_setting('dis.subject_id',true) AND EXISTS(SELECT 1 FROM dis_workspaces w WHERE w.id=dis_casework.workspace_id AND w.owner_subject=current_setting('dis.subject_id',true)));
CREATE POLICY dis_casework_insert ON dis_casework FOR INSERT TO dis_app_safe WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND EXISTS(SELECT 1 FROM dis_workspaces w WHERE w.id=dis_casework.workspace_id AND w.owner_subject=current_setting('dis.subject_id',true)));
CREATE POLICY dis_casework_update ON dis_casework FOR UPDATE TO dis_app_safe USING(owner_subject=current_setting('dis.subject_id',true)) WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND EXISTS(SELECT 1 FROM dis_workspaces w WHERE w.id=dis_casework.workspace_id AND w.owner_subject=current_setting('dis.subject_id',true)));
CREATE POLICY dis_case_events_select ON dis_case_events FOR SELECT TO dis_app_safe USING(owner_subject=current_setting('dis.subject_id',true) AND EXISTS(SELECT 1 FROM dis_casework c WHERE c.id=dis_case_events.case_id AND c.owner_subject=current_setting('dis.subject_id',true)));
CREATE POLICY dis_case_events_insert ON dis_case_events FOR INSERT TO dis_app_safe WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND EXISTS(SELECT 1 FROM dis_casework c WHERE c.id=dis_case_events.case_id AND c.owner_subject=current_setting('dis.subject_id',true)));
GRANT SELECT,INSERT,UPDATE ON dis_casework TO dis_app_safe;
GRANT SELECT,INSERT ON dis_case_events TO dis_app_safe;

-- Personal documents (002 adds the owner delete policy).
CREATE TABLE dis_documents(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),workspace_id uuid NOT NULL REFERENCES dis_workspaces(id),owner_subject text NOT NULL,filename text NOT NULL,media_type text,byte_size bigint NOT NULL,blob_path text NOT NULL,extracted_text text,extraction_state text NOT NULL,sha256 text,created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE dis_documents ENABLE ROW LEVEL SECURITY; ALTER TABLE dis_documents FORCE ROW LEVEL SECURITY;
CREATE POLICY document_owner_read ON dis_documents FOR SELECT TO dis_app_safe USING(owner_subject=current_setting('dis.subject_id',true) AND EXISTS(SELECT 1 FROM dis_workspaces w WHERE w.id=dis_documents.workspace_id AND w.owner_subject=current_setting('dis.subject_id',true)));
CREATE POLICY document_owner_insert ON dis_documents FOR INSERT TO dis_app_safe WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND EXISTS(SELECT 1 FROM dis_workspaces w WHERE w.id=dis_documents.workspace_id AND w.owner_subject=current_setting('dis.subject_id',true)));
GRANT SELECT,INSERT ON dis_documents TO dis_app_safe;

-- Consultation sessions and per-subject daily usage.
CREATE TABLE dis_consult_sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),workspace_id uuid NOT NULL REFERENCES dis_workspaces(id),owner_subject text NOT NULL,title text NOT NULL,intake jsonb NOT NULL,research jsonb NOT NULL,artifacts jsonb NOT NULL,slides jsonb NOT NULL,version integer NOT NULL DEFAULT 1,review_status text NOT NULL DEFAULT 'DRAFT',created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE dis_consult_sessions ENABLE ROW LEVEL SECURITY; ALTER TABLE dis_consult_sessions FORCE ROW LEVEL SECURITY;
CREATE POLICY consultation_owner ON dis_consult_sessions TO dis_app_safe USING(owner_subject=current_setting('dis.subject_id',true) AND EXISTS(SELECT 1 FROM dis_workspaces w WHERE w.id=dis_consult_sessions.workspace_id AND w.owner_subject=current_setting('dis.subject_id',true))) WITH CHECK(owner_subject=current_setting('dis.subject_id',true) AND EXISTS(SELECT 1 FROM dis_workspaces w WHERE w.id=dis_consult_sessions.workspace_id AND w.owner_subject=current_setting('dis.subject_id',true)));
GRANT SELECT,INSERT,UPDATE,DELETE ON dis_consult_sessions TO dis_app_safe;
CREATE TABLE dis_consult_usage(subject_id text NOT NULL,usage_day date NOT NULL DEFAULT current_date,calls integer NOT NULL,PRIMARY KEY(subject_id,usage_day));
ALTER TABLE dis_consult_usage ENABLE ROW LEVEL SECURITY; ALTER TABLE dis_consult_usage FORCE ROW LEVEL SECURITY;
CREATE POLICY usage_owner ON dis_consult_usage TO dis_app_safe USING(subject_id=current_setting('dis.subject_id',true)) WITH CHECK(subject_id=current_setting('dis.subject_id',true));
GRANT SELECT,INSERT,UPDATE ON dis_consult_usage TO dis_app_safe;
COMMIT;
