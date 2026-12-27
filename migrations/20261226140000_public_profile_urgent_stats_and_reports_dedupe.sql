-- #21 Greptile polish:
-- 1. Deduplicate any pre-existing duplicate (request_id, reporter_id) rows in public.reports
--    and ensure the unique index reports_unique_request_reporter exists.
-- 2. Return real urgent_helps_completed from public.get_public_profile(text) so /u/[id]
--    badge stats match the owner profile.

delete from public.reports r
using (
  select id,
         row_number() over (
           partition by request_id, reporter_id
           order by created_at asc, id asc
         ) as rn
  from public.reports
) dup
where r.id = dup.id
  and dup.rn > 1;

create unique index if not exists reports_unique_request_reporter
  on public.reports (request_id, reporter_id);

create or replace function public.get_public_profile(p_user_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller_uid     text := (select auth.uid());
  v_verified       boolean := private.is_email_verified();
  v_caller_school  bigint := private.my_school_id();
  v_target         record;
  v_helps_count    int := 0;
  v_urgent_helps   int := 0;
  v_posted_done    int := 0;
begin
  if v_caller_uid is null or not v_verified or v_caller_school is null then
    return jsonb_build_object('ok', false, 'error', 'Verified campus profile required.');
  end if;

  select
    p.user_id,
    p.full_name,
    p.school_id,
    p.created_at,
    s.name as school_name,
    s.is_sandbox
  into v_target
  from public.profiles p
  join public.schools s on s.id = p.school_id
  where p.user_id = p_user_id
    and (p.school_id = v_caller_school or p.user_id = v_caller_uid)
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Classmate profile not found in your campus community.');
  end if;

  select
    count(*)::int,
    count(*) filter (where r.urgency = 'urgent')::int
  into v_helps_count, v_urgent_helps
  from public.requests r
  where r.helper_id = p_user_id
    and r.status = 'completed';

  select count(*)::int into v_posted_done
  from public.requests r
  where r.requester_id = p_user_id
    and r.status = 'completed';

  return jsonb_build_object(
    'ok', true,
    'profile', jsonb_build_object(
      'user_id', v_target.user_id,
      'full_name', v_target.full_name,
      'school_name', v_target.school_name,
      'is_sandbox', v_target.is_sandbox,
      'joined_at', v_target.created_at,
      'helps_completed', v_helps_count,
      'urgent_helps_completed', v_urgent_helps,
      'handoffs_completed', v_helps_count + v_posted_done
    )
  );
end;
$$;

revoke execute on function public.get_public_profile(text) from public, anon;
grant execute on function public.get_public_profile(text) to authenticated;
