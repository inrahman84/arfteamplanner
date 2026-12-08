-- Petty Cash print signatories and monitored print approval workflow.
-- Third signatory is an external name/title only: NEVER an auth user or role.
ALTER TABLE public.pc_approval_roles
 ADD COLUMN IF NOT EXISTS external_approver_name text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS external_approver_title text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.pc_monitoring_approval_roles(
 workspace_id uuid PRIMARY KEY REFERENCES public.workspaces(id) ON DELETE RESTRICT,
 prepared_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 reviewed_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 external_approver_name text NOT NULL CHECK(length(trim(external_approver_name)) BETWEEN 1 AND 120),
 external_approver_title text NOT NULL CHECK(length(trim(external_approver_title)) BETWEEN 1 AND 120),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (prepared_id<>reviewed_id)
);
ALTER TABLE public.pc_monitoring_approval_roles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pc_monitoring_approval_roles FROM public,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.pc_monitoring_approval_roles TO authenticated;
DROP POLICY IF EXISTS pc_monitoring_roles_read ON public.pc_monitoring_approval_roles;
CREATE POLICY pc_monitoring_roles_read ON public.pc_monitoring_approval_roles
 FOR SELECT TO authenticated USING(public.pc_allowed(workspace_id));
DROP POLICY IF EXISTS pc_monitoring_roles_insert ON public.pc_monitoring_approval_roles;
CREATE POLICY pc_monitoring_roles_insert ON public.pc_monitoring_approval_roles
 FOR INSERT TO authenticated WITH CHECK(public.pc_admin(workspace_id));
DROP POLICY IF EXISTS pc_monitoring_roles_update ON public.pc_monitoring_approval_roles;
CREATE POLICY pc_monitoring_roles_update ON public.pc_monitoring_approval_roles
 FOR UPDATE TO authenticated USING(public.pc_admin(workspace_id))
 WITH CHECK(public.pc_admin(workspace_id));

CREATE OR REPLACE FUNCTION pc_private.validate_monitoring_print_roles()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE person uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.pc_admin(new.workspace_id) THEN
  RAISE EXCEPTION 'Hanya administrator dapat mengatur penandatangan Monitoring Dana Kas'; END IF;
 IF tg_op='UPDATE' AND new.workspace_id<>old.workspace_id THEN
  RAISE EXCEPTION 'Workspace tidak boleh diganti'; END IF;
 IF new.prepared_id=new.reviewed_id THEN RAISE EXCEPTION 'Penyusun dan pemeriksa harus berbeda'; END IF;
 FOREACH person IN ARRAY ARRAY[new.prepared_id,new.reviewed_id] LOOP
  IF NOT EXISTS(SELECT 1 FROM public.workspace_members m
   WHERE m.workspace_id=new.workspace_id AND m.user_id=person
   AND (m.role IN ('super_admin','admin')
    OR EXISTS(SELECT 1 FROM public.pc_access a
      WHERE a.workspace_id=m.workspace_id AND a.user_id=person AND a.enabled AND 'monitoring'=ANY(a.menus)))) THEN
    RAISE EXCEPTION 'Penyusun dan pemeriksa harus memiliki akses Monitoring Dana Kas'; END IF;
 END LOOP;
 new.updated_at=now();RETURN new;
END $fn$;
REVOKE ALL ON FUNCTION pc_private.validate_monitoring_print_roles() FROM public,anon,authenticated;
DROP TRIGGER IF EXISTS pc_validate_monitoring_print_roles ON public.pc_monitoring_approval_roles;
CREATE TRIGGER pc_validate_monitoring_print_roles BEFORE INSERT OR UPDATE
 ON public.pc_monitoring_approval_roles FOR EACH ROW EXECUTE FUNCTION pc_private.validate_monitoring_print_roles();

-- Deterministic digest of the exact ledger rows in a dated print range.
-- Prevent a later edit/backdated transaction from retaining a false approval.
CREATE OR REPLACE FUNCTION public.pc_monitoring_fingerprint(p_workspace uuid,p_from date,p_to date)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE result text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.pc_allowed(p_workspace) THEN RAISE EXCEPTION 'Akses ditolak'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_from>p_to OR p_to>current_date+1 OR p_to-p_from>366 THEN
  RAISE EXCEPTION 'Rentang Monitoring Dana Kas tidak valid'; END IF;
 SELECT md5(p_workspace::text||'/'||p_from::text||'/'||p_to::text||'/'||
  COALESCE((SELECT a.opening_balance::text FROM public.pc_accounts a WHERE a.workspace_id=p_workspace),'0')||'/'||
  COALESCE(string_agg(
   e.id::text||':'||e.tx_date::text||':'||e.kind||':'||e.amount::text||':'||
   coalesce(e.description,'')||':'||coalesce(e.notes,''),';'
   ORDER BY e.tx_date,e.created_at,e.id),'empty'))
 INTO result
 FROM public.pc_entries e
 WHERE e.workspace_id=p_workspace AND e.tx_date BETWEEN p_from AND p_to;
 RETURN result;
END $fn$;
REVOKE ALL ON FUNCTION public.pc_monitoring_fingerprint(uuid,date,date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.pc_monitoring_fingerprint(uuid,date,date) TO authenticated;

CREATE TABLE IF NOT EXISTS public.pc_monitoring_signoffs(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
 date_from date NOT NULL,
 date_to date NOT NULL,
 fingerprint text NOT NULL CHECK(length(fingerprint)=32),
 stage text NOT NULL CHECK(stage IN ('prepared','reviewed')),
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 actor_name text NOT NULL DEFAULT '',
 approved_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(workspace_id,date_from,date_to,fingerprint,stage)
);
ALTER TABLE public.pc_monitoring_signoffs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pc_monitoring_signoffs FROM public,anon,authenticated;
GRANT SELECT,INSERT ON public.pc_monitoring_signoffs TO authenticated;
DROP POLICY IF EXISTS pc_monitoring_signoffs_read ON public.pc_monitoring_signoffs;
CREATE POLICY pc_monitoring_signoffs_read ON public.pc_monitoring_signoffs
 FOR SELECT TO authenticated USING(public.pc_allowed(workspace_id));
DROP POLICY IF EXISTS pc_monitoring_signoffs_insert ON public.pc_monitoring_signoffs;
CREATE POLICY pc_monitoring_signoffs_insert ON public.pc_monitoring_signoffs
 FOR INSERT TO authenticated
 WITH CHECK(public.pc_menu_allowed(workspace_id,'monitoring') AND actor_id=auth.uid());

CREATE OR REPLACE FUNCTION pc_private.validate_monitoring_signoff()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE roles public.pc_monitoring_approval_roles%rowtype; expected_actor uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.pc_menu_allowed(new.workspace_id,'monitoring') THEN
  RAISE EXCEPTION 'Tidak memiliki akses Monitoring Dana Kas'; END IF;
 SELECT * INTO STRICT roles FROM public.pc_monitoring_approval_roles WHERE workspace_id=new.workspace_id;
 expected_actor:=CASE WHEN new.stage='prepared' THEN roles.prepared_id ELSE roles.reviewed_id END;
 IF auth.uid()<>expected_actor THEN RAISE EXCEPTION 'Anda bukan petugas approval pada tahap ini'; END IF;
 IF new.fingerprint<>public.pc_monitoring_fingerprint(new.workspace_id,new.date_from,new.date_to) THEN
  RAISE EXCEPTION 'Data monitoring berubah, muat ulang laporan sebelum approval'; END IF;
 IF new.stage='reviewed' AND NOT EXISTS (
  SELECT 1 FROM public.pc_monitoring_signoffs a
  WHERE a.workspace_id=new.workspace_id AND a.date_from=new.date_from AND a.date_to=new.date_to
   AND a.fingerprint=new.fingerprint AND a.stage='prepared' AND a.actor_id=roles.prepared_id
 ) THEN RAISE EXCEPTION 'Laporan harus Disusun lebih dahulu sebelum Diperiksa'; END IF;
 new.actor_id=auth.uid();new.approved_at=now();
 SELECT coalesce(nullif(trim(p.full_name),''),new.actor_id::text) INTO new.actor_name
  FROM public.profiles p WHERE p.id=new.actor_id;
 new.actor_name:=coalesce(new.actor_name,new.actor_id::text);
 RETURN new;
END $fn$;
REVOKE ALL ON FUNCTION pc_private.validate_monitoring_signoff() FROM public,anon,authenticated;
DROP TRIGGER IF EXISTS pc_validate_monitoring_signoff ON public.pc_monitoring_signoffs;
CREATE TRIGGER pc_validate_monitoring_signoff BEFORE INSERT
 ON public.pc_monitoring_signoffs FOR EACH ROW EXECUTE FUNCTION pc_private.validate_monitoring_signoff();
