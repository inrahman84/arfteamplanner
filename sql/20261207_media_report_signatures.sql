-- Report signatures are centralized and shared across ARF Media Hub users.
CREATE TABLE IF NOT EXISTS public.media_report_settings(
 id integer PRIMARY KEY DEFAULT 1 CHECK(id=1),
 city text NOT NULL DEFAULT '' CHECK(length(city)<=120),
 prepared_name text NOT NULL DEFAULT '' CHECK(length(prepared_name)<=120),
 checked_name text NOT NULL DEFAULT '' CHECK(length(checked_name)<=120),
 approved_name text NOT NULL DEFAULT '' CHECK(length(approved_name)<=120),
 updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.media_report_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.media_report_settings FROM public,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON TABLE public.media_report_settings TO authenticated;
DROP POLICY IF EXISTS media_report_settings_select ON public.media_report_settings;
CREATE POLICY media_report_settings_select ON public.media_report_settings
 FOR SELECT TO authenticated USING(public.media_role() IS NOT NULL);
DROP POLICY IF EXISTS media_report_settings_insert ON public.media_report_settings;
CREATE POLICY media_report_settings_insert ON public.media_report_settings
 FOR INSERT TO authenticated WITH CHECK(public.media_is_manager());
DROP POLICY IF EXISTS media_report_settings_update ON public.media_report_settings;
CREATE POLICY media_report_settings_update ON public.media_report_settings
 FOR UPDATE TO authenticated USING(public.media_is_manager())
 WITH CHECK(public.media_is_manager());
