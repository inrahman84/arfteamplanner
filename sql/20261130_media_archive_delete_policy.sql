-- ARF Media Hub: archived content may be permanently removed by the ARF Manager.
-- Retention safeguard: publication and review FKs use ON DELETE RESTRICT.
-- This allows deletion only of archived content with no dependent audit records.
-- RLS continues to protect reads/writes for all other roles.
GRANT DELETE ON TABLE public.media_contents TO authenticated;
DROP POLICY IF EXISTS media_contents_delete_archived_manager ON public.media_contents;
CREATE POLICY media_contents_delete_archived_manager
ON public.media_contents
FOR DELETE
TO authenticated
USING (
 archived_at IS NOT NULL
 AND public.media_is_manager()
);
