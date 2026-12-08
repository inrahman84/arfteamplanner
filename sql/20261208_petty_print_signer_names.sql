-- Display names used in cash and monitoring printouts.
-- These are labels only; electronic authorisation remains tied to actor_id
-- and actor_name stored in immutable, authenticated pc_approvals/signoffs.
ALTER TABLE public.pc_approval_roles
 ADD COLUMN IF NOT EXISTS prepared_print_name text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS reviewed_print_name text NOT NULL DEFAULT '';
ALTER TABLE public.pc_monitoring_approval_roles
 ADD COLUMN IF NOT EXISTS prepared_print_name text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS reviewed_print_name text NOT NULL DEFAULT '';

DO $block$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM pg_constraint WHERE conrelid='public.pc_approval_roles'::regclass
    AND conname='pc_cash_print_name_length'
 ) THEN
  ALTER TABLE public.pc_approval_roles ADD CONSTRAINT pc_cash_print_name_length
  CHECK(length(trim(prepared_print_name))<=120 AND length(trim(reviewed_print_name))<=120);
 END IF;
 IF NOT EXISTS (
  SELECT 1 FROM pg_constraint WHERE conrelid='public.pc_monitoring_approval_roles'::regclass
    AND conname='pc_monitoring_print_name_length'
 ) THEN
  ALTER TABLE public.pc_monitoring_approval_roles ADD CONSTRAINT pc_monitoring_print_name_length
  CHECK(length(trim(prepared_print_name))<=120 AND length(trim(reviewed_print_name))<=120);
 END IF;
END $block$;
