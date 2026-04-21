-- =====================================================================
-- Migration 0006a — Add 'question' to feed_post_type enum
-- RUN THIS FIRST, ON ITS OWN, then run 0006b.
--
-- Postgres requires ALTER TYPE ADD VALUE to be committed in its own
-- transaction before the new value can be referenced elsewhere.
-- The Supabase SQL Editor wraps each "Run" click in one transaction,
-- so this MUST be executed as a separate run from 0006b.
-- =====================================================================

alter type feed_post_type add value if not exists 'question';

notify pgrst, 'reload schema';
