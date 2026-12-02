-- ARF Media Hub — preserve successive Views/Likes/Comments/Shares observations.
-- Existing observations and IDs remain intact. Only the one-observation-per-post
-- uniqueness restriction is relaxed, allowing an auditable time series.
ALTER TABLE public.media_metrics
 DROP CONSTRAINT IF EXISTS media_metrics_publication_id_key;

CREATE INDEX IF NOT EXISTS media_metrics_post_observed_idx
 ON public.media_metrics (publication_id, observed_at DESC, updated_at DESC);
