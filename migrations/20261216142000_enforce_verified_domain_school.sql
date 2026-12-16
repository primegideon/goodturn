-- Enforce verified email and server-side domain-to-school assignment at the database layer

-- 1. Remove direct client INSERT/UPDATE on public.profiles so browsers can never spoof school_id
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
revoke insert, update on public.profiles from authenticated;

-- 2. Gate profile and request reads behind confirmed email_verified JWT claim
drop policy if exists "profiles_select_same_school" on public.profiles;
create policy "profiles_select_same_school" on public.profiles for select
  to authenticated using (
    coalesce((auth.jwt()->>'email_verified')::boolean, false)
    and (
      user_id = (select auth.uid())
      or school_id = private.my_school_id()
    )
  );

drop policy if exists "requests_select_same_school" on public.requests;
create policy "requests_select_same_school" on public.requests for select
  to authenticated using (
    coalesce((auth.jwt()->>'email_verified')::boolean, false)
    and school_id = private.my_school_id()
  );

-- 3. Server-assigned onboarding RPC (exact domain match after @, email_verified required)
create or replace function public.complete_onboarding(
  p_area_id   bigint,
  p_full_name text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        text := (select auth.uid());
  v_email      text := lower(trim(coalesce(auth.email(), '')));
  v_verified   boolean := coalesce((auth.jwt()->>'email_verified')::boolean, false);
  v_domain     text;
  v_school_id  bigint;
  v_area_ok    boolean;
  v_clean_name text := trim(coalesce(p_full_name, ''));
begin
  if v_uid is null or v_email = '' then
    return jsonb_build_object('ok', false, 'error', 'Not authenticated.');
  end if;

  if not v_verified then
    return jsonb_build_object('ok', false, 'error', 'Verify your email address before completing onboarding.');
  end if;

  if char_length(v_clean_name) < 2 or char_length(v_clean_name) > 80 then
    return jsonb_build_object('ok', false, 'error', 'Name must be between 2 and 80 characters.');
  end if;

  if position('@' in v_email) = 0 then
    return jsonb_build_object('ok', false, 'error', 'Valid email address is required.');
  end if;

  v_domain := split_part(v_email, '@', 2);

  select sd.school_id into v_school_id
  from public.school_domains sd
  where sd.domain = v_domain;

  if v_school_id is null then
    select s.id into v_school_id
    from public.schools s
    where s.is_sandbox = true
    order by s.id asc
    limit 1;
  end if;

  if v_school_id is null then
    return jsonb_build_object('ok', false, 'error', 'No campus configuration found.');
  end if;

  select exists(
    select 1 from public.areas a
    where a.id = p_area_id and a.school_id = v_school_id
  ) into v_area_ok;

  if not v_area_ok then
    return jsonb_build_object('ok', false, 'error', 'Selected area does not belong to your assigned campus.');
  end if;

  if exists(select 1 from public.profiles p where p.user_id = v_uid) then
    return jsonb_build_object('ok', false, 'error', 'Campus profile already exists.');
  end if;

  insert into public.profiles (user_id, school_id, area_id, full_name, is_verified)
  values (v_uid, v_school_id, p_area_id, v_clean_name, true);

  return jsonb_build_object('ok', true, 'school_id', v_school_id);
end;
$$;

revoke execute on function public.complete_onboarding(bigint, text) from public, anon;
grant execute on function public.complete_onboarding(bigint, text) to authenticated;

-- 4. Controlled profile update RPC (cannot change school_id)
create or replace function public.update_profile(
  p_area_id   bigint,
  p_full_name text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        text := (select auth.uid());
  v_verified   boolean := coalesce((auth.jwt()->>'email_verified')::boolean, false);
  v_school_id  bigint := private.my_school_id();
  v_area_ok    boolean;
  v_clean_name text := trim(coalesce(p_full_name, ''));
begin
  if v_uid is null or not v_verified or v_school_id is null then
    return jsonb_build_object('ok', false, 'error', 'Verified campus profile required.');
  end if;

  if char_length(v_clean_name) < 2 or char_length(v_clean_name) > 80 then
    return jsonb_build_object('ok', false, 'error', 'Name must be between 2 and 80 characters.');
  end if;

  select exists(
    select 1 from public.areas a
    where a.id = p_area_id and a.school_id = v_school_id
  ) into v_area_ok;

  if not v_area_ok then
    return jsonb_build_object('ok', false, 'error', 'Invalid area for your campus.');
  end if;

  update public.profiles
  set area_id = p_area_id,
      full_name = v_clean_name
  where user_id = v_uid;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.update_profile(bigint, text) from public, anon;
grant execute on function public.update_profile(bigint, text) to authenticated;
