-- Prevent direct client mass-assignment on public.profiles (school_id / is_verified).
-- All profile creation and updates must go through complete_onboarding() and update_profile() RPCs.
-- Also add missing foreign-key indexes on public.reports for faster cascade deletes and moderation queries.

drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;

revoke insert, update, delete on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;

create index if not exists reports_request_idx
  on public.reports (request_id);

create index if not exists reports_reporter_idx
  on public.reports (reporter_id);
