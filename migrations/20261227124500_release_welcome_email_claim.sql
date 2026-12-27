-- Ensure no client role can reset welcome_email_sent_at to bypass the once-only limit.

drop function if exists public.release_welcome_email_claim();
