-- Fresh DIS database bootstrap (owner decision, December 8, 2026: "start fresh").
--
-- Run ONCE, as the database owner, on an EMPTY approved PostgreSQL database,
-- before 001-005 and the 006-010 execution bundle. It creates the restricted
-- runtime role and the tables that previously existed only in the retired
-- Neon database (their DDL lived in test fixtures, not in a migration).
-- Definitions and policies match the restricted runtime policies recorded in
-- tests/fixtures/casework-recovery-schema.sql, personal-document-storage,
-- inquiry-planning-service and ecosystem-continuation tests.
--
-- It does not recover any Neon records. Retained Neon data remains archived.
-- The login password for dis_app_safe is set separately by the operator:
--   ALTER ROLE dis_app_safe LOGIN PASSWORD '<generated>';
BEGIN;
DO $$BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='dis_app_safe') THEN
  CREATE ROLE dis_app_safe NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
 END IF;
END$$;
GRANT USAGE ON SCHEMA public TO dis_app_safe;
COMMIT;
