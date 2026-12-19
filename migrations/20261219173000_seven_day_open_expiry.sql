-- Update default open request expiry window from 24 hours to 7 days
-- Matches ARCHITECTURE.md, PRD.md, and UI copy across GoodTurn.

alter table public.requests
  alter column expires_at set default (now() + interval '7 days');
