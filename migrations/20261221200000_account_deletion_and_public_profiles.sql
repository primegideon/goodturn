-- Self-serve account deletion RPC and privacy-safe public campus peer profile RPC

create or replace function public.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Not authenticated.');
  end if;

  -- Reopen any active claims the user was helping with so requesters aren't stuck
  update public.requests
  set status = 'open',
      helper_id = null,
      claimed_at = null,
      claim_expires_at = null
  where helper_id = v_uid
    and status = 'claimed';

  -- Remove campus profile (cascades requests, handoff details, pins, reports)
  delete from public.profiles
  where user_id = v_uid;

  -- Remove authentication user record so account deletion is complete
  delete from auth."user"
  where id = v_uid;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Privacy-safe public classmate profile (returns helps/completed counts & campus status, never private emails/requests/pins)
create or replace function public.get_public_profile(p_user_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller_uid     text := (select auth.uid());
  v_verified       boolean := coalesce((auth.jwt()->>'email_verified')::boolean, false);
  v_caller_school  bigint := private.my_school_id();
  v_target         record;
  v_helps_count    int := 0;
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

  select count(*)::int into v_helps_count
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
      'handoffs_completed', v_helps_count + v_posted_done
    )
  );
end;
$$;

revoke execute on function public.get_public_profile(text) from public, anon;
grant execute on function public.get_public_profile(text) to authenticated;
