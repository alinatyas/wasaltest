-- =====================================================================
-- Migration 0008a — Add 'update' to feed_post_type enum
-- RUN THIS FIRST, ON ITS OWN, then run 0008b.
--
-- Postgres requires ALTER TYPE ADD VALUE to be committed in its own
-- transaction before the new value can be referenced elsewhere.
-- =====================================================================

alter type feed_post_type add value if not exists 'update';

notify pgrst, 'reload schema';
