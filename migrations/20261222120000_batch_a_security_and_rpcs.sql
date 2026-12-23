-- Batch A Security, RLS, Concurrency & Live-Contract Hardening
-- 1. Require verified email claim on all write RPCs.
-- 2. Serialize 5/day rolling-24h request limit per user with advisory transaction lock.
-- 3. Add update_request RPC so editing open requests persists in Postgres.
-- 4. Fix delete_my_account() to rotate Safety PIN, reset lockouts, and extend expiry when reopening claimed requests.
-- 5. Enforce claim_expires_at > now() on request_handoff_details SELECT policy for helpers.
-- 6. Harden reports_insert_own (same-school, verified email, non-requester) and prevent duplicate reports atomically.

-- Helper for checking verified email claim in RLS & RPCs
create or replace function private.is_email_verified()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((auth.jwt()->>'email_verified')::boolean, false);
$$;

revoke execute on function private.is_email_verified() from public, anon;
grant execute on function private.is_email_verified() to authenticated;

-- Tighten private meetup note visibility so expired claims cannot read it
drop policy if exists "handoff_details_select_participants" on public.request_handoff_details;
create policy "handoff_details_select_participants" on public.request_handoff_details for select
  to authenticated using (
    requester_id = (select auth.uid())
    or (
      private.is_email_verified()
      and exists (
        select 1 from public.requests r
        where r.id = request_id
          and r.helper_id = (select auth.uid())
          and r.status = 'claimed'
          and (r.claim_expires_at is null or r.claim_expires_at > now())
      )
    )
  );

-- Harden safety reports against cross-school, unverified, self-reports, and duplicate spam
create unique index if not exists reports_unique_request_reporter
  on public.reports (request_id, reporter_id);

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own" on public.reports for insert
  to authenticated with check (
    reporter_id = (select auth.uid())
    and private.is_email_verified()
    and exists (
      select 1 from public.requests r
      where r.id = request_id
        and r.school_id = private.my_school_id()
        and r.requester_id <> (select auth.uid())
    )
  );

-- Create a request atomically with verified-email guard & per-user advisory lock on 5/day limit
create or replace function public.create_request(
  p_title          text,
  p_description    text,
  p_rough_location text,
  p_urgency        text,
  p_meetup_note    text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid         text := (select auth.uid());
  v_school_id   bigint := private.my_school_id();
  v_daily_count int;
  v_req_id      bigint;
  v_pin         char(4);
  v_title       text := trim(coalesce(p_title, ''));
  v_desc        text := trim(coalesce(p_description, ''));
  v_loc         text := trim(coalesce(p_rough_location, ''));
  v_note        text := trim(coalesce(p_meetup_note, ''));
begin
  if v_uid is null or not private.is_email_verified() or v_school_id is null then
    return jsonb_build_object('ok', false, 'error', 'Complete your verified campus profile first.');
  end if;

  if char_length(v_title) < 3 or char_length(v_title) > 120 then
    return jsonb_build_object('ok', false, 'error', 'Title must be between 3 and 120 characters.');
  end if;

  if char_length(v_desc) < 3 or char_length(v_desc) > 1000 then
    return jsonb_build_object('ok', false, 'error', 'Details must be between 3 and 1000 characters.');
  end if;

  if char_length(v_loc) < 3 or char_length(v_loc) > 80 then
    return jsonb_build_object('ok', false, 'error', 'Rough location must be between 3 and 80 characters.');
  end if;

  if p_urgency not in ('urgent', 'today', 'flexible') then
    return jsonb_build_object('ok', false, 'error', 'Invalid urgency level.');
  end if;

  if char_length(v_note) < 3 or char_length(v_note) > 300 then
    return jsonb_build_object('ok', false, 'error', 'Meetup note must be between 3 and 300 characters.');
  end if;

  -- Serialize concurrent request creation per user to enforce the 5/day rolling cap atomically
  perform pg_advisory_xact_lock(hashtextextended(v_uid, 0));

  select count(*) into v_daily_count
  from public.requests
  where requester_id = v_uid
    and status <> 'cancelled'
    and created_at >= now() - interval '24 hours';

  if v_daily_count >= 5 then
    return jsonb_build_object('ok', false, 'error', 'You can post at most 5 requests per day.');
  end if;

  v_pin := lpad((floor(random() * 10000))::int::text, 4, '0');

  insert into public.requests (school_id, requester_id, title, description, rough_location, urgency)
  values (v_school_id, v_uid, v_title, v_desc, v_loc, p_urgency)
  returning id into v_req_id;

  insert into public.request_handoff_details (request_id, requester_id, meetup_note)
  values (v_req_id, v_uid, v_note);

  insert into public.request_pins (request_id, requester_id, pin_code)
  values (v_req_id, v_uid, v_pin);

  return jsonb_build_object('ok', true, 'request_id', v_req_id, 'pin_code', v_pin);
end;
$$;

revoke execute on function public.create_request(text, text, text, text, text) from public, anon;
grant execute on function public.create_request(text, text, text, text, text) to authenticated;

-- Update an open, non-expired request owned by the caller
create or replace function public.update_request(
  p_request_id     bigint,
  p_title          text,
  p_description    text,
  p_rough_location text,
  p_urgency        text,
  p_meetup_note    text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   text := (select auth.uid());
  v_title text := trim(coalesce(p_title, ''));
  v_desc  text := trim(coalesce(p_description, ''));
  v_loc   text := trim(coalesce(p_rough_location, ''));
  v_note  text := trim(coalesce(p_meetup_note, ''));
  v_req   record;
begin
  if v_uid is null or not private.is_email_verified() then
    return jsonb_build_object('ok', false, 'error', 'Verified account required.');
  end if;

  if char_length(v_title) < 3 or char_length(v_title) > 120 then
    return jsonb_build_object('ok', false, 'error', 'Title must be between 3 and 120 characters.');
  end if;

  if char_length(v_desc) < 3 or char_length(v_desc) > 1000 then
    return jsonb_build_object('ok', false, 'error', 'Details must be between 3 and 1000 characters.');
  end if;

  if char_length(v_loc) < 3 or char_length(v_loc) > 80 then
    return jsonb_build_object('ok', false, 'error', 'Rough location must be between 3 and 80 characters.');
  end if;

  if p_urgency not in ('urgent', 'today', 'flexible') then
    return jsonb_build_object('ok', false, 'error', 'Invalid urgency level.');
  end if;

  if char_length(v_note) < 3 or char_length(v_note) > 300 then
    return jsonb_build_object('ok', false, 'error', 'Meetup note must be between 3 and 300 characters.');
  end if;

  select id, requester_id, status, expires_at into v_req
  from public.requests
  where id = p_request_id
  for update;

  if v_req is null or v_req.requester_id <> v_uid then
    return jsonb_build_object('ok', false, 'error', 'Request not found.');
  end if;

  if v_req.status <> 'open' then
    return jsonb_build_object('ok', false, 'error', 'Requests cannot be edited once claimed or completed.');
  end if;

  if v_req.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'Expired requests cannot be edited.');
  end if;

  update public.requests
  set title = v_title,
      description = v_desc,
      rough_location = v_loc,
      urgency = p_urgency
  where id = p_request_id;

  update public.request_handoff_details
  set meetup_note = v_note
  where request_id = p_request_id;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.update_request(bigint, text, text, text, text, text) from public, anon;
grant execute on function public.update_request(bigint, text, text, text, text, text) to authenticated;

-- Claim an open, non-expired request in the same school (requires verified email)
create or replace function public.claim_request(p_request_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     text := (select auth.uid());
  v_school  bigint := private.my_school_id();
  v_updated int;
begin
  if v_uid is null or not private.is_email_verified() or v_school is null then
    raise exception 'Verified campus profile required';
  end if;

  perform public.release_stale_claims();

  update public.requests
  set status = 'claimed',
      helper_id = v_uid,
      claimed_at = now(),
      claim_expires_at = now() + interval '4 hours'
  where id = p_request_id
    and school_id = v_school
    and status = 'open'
    and expires_at > now()
    and requester_id <> v_uid;

  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke execute on function public.claim_request(bigint) from public, anon;
grant execute on function public.claim_request(bigint) to authenticated;

-- Release a claimed request back to open (requires verified email) and rotate PIN
create or replace function public.release_request(p_request_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     text := (select auth.uid());
  v_updated int;
begin
  if v_uid is null or not private.is_email_verified() then
    raise exception 'Verified account required';
  end if;

  update public.requests
  set status = 'open',
      helper_id = null,
      claimed_at = null,
      claim_expires_at = null,
      expires_at = greatest(expires_at, now() + interval '6 hours')
  where id = p_request_id
    and status = 'claimed'
    and (requester_id = v_uid or helper_id = v_uid);

  get diagnostics v_updated = row_count;

  if v_updated = 1 then
    update public.request_pins
    set pin_code = lpad((floor(random() * 10000))::int::text, 4, '0'),
        failed_attempts = 0,
        locked_until = null
    where request_id = p_request_id;
  end if;

  return v_updated = 1;
end;
$$;

revoke execute on function public.release_request(bigint) from public, anon;
grant execute on function public.release_request(bigint) to authenticated;

-- Cancel an open or claimed request (requester only, verified email required)
create or replace function public.cancel_request(p_request_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     text := (select auth.uid());
  v_updated int;
begin
  if v_uid is null or not private.is_email_verified() then
    raise exception 'Verified account required';
  end if;

  update public.requests
  set status = 'cancelled',
      claim_expires_at = null
  where id = p_request_id
    and requester_id = v_uid
    and status in ('open', 'claimed');

  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke execute on function public.cancel_request(bigint) from public, anon;
grant execute on function public.cancel_request(bigint) to authenticated;

-- Verify 4-digit Safety PIN (helper only, verified email required)
create or replace function public.verify_handoff_pin(p_request_id bigint, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
  v_req record;
  v_pin record;
begin
  if v_uid is null or not private.is_email_verified() then
    return jsonb_build_object('ok', false, 'error', 'Verified account required.');
  end if;

  select id, helper_id, status, claim_expires_at into v_req
  from public.requests
  where id = p_request_id;

  if v_req is null or v_req.status <> 'claimed' or v_req.helper_id <> v_uid then
    return jsonb_build_object('ok', false, 'error', 'Request is not claimed by you');
  end if;

  if v_req.claim_expires_at is not null and v_req.claim_expires_at <= now() then
    perform public.release_stale_claims();
    return jsonb_build_object('ok', false, 'error', 'This claim timed out and returned to the open feed.');
  end if;

  select request_id, pin_code, failed_attempts, locked_until into v_pin
  from public.request_pins
  where request_id = p_request_id
  for update;

  if v_pin is null then
    return jsonb_build_object('ok', false, 'error', 'PIN record missing');
  end if;

  if v_pin.locked_until is not null and v_pin.locked_until > now() then
    return jsonb_build_object('ok', false, 'error', 'Too many wrong attempts. Try again in a few minutes.');
  end if;

  declare
    v_next_attempts int := v_pin.failed_attempts + 1;
    v_lock_until timestamptz := null;
  begin
    if trim(p_pin) = v_pin.pin_code then
      update public.requests
      set status = 'completed',
          claim_expires_at = null,
          completed_at = now()
      where id = p_request_id;

      return jsonb_build_object('ok', true);
    end if;

    if v_next_attempts >= 15 then
      v_lock_until := now() + interval '4 hours';
    elsif v_next_attempts = 10 then
      v_lock_until := now() + interval '30 minutes';
    elsif v_next_attempts = 5 then
      v_lock_until := now() + interval '5 minutes';
    end if;

    update public.request_pins
    set failed_attempts = v_next_attempts,
        locked_until = v_lock_until
    where request_id = p_request_id;

    return jsonb_build_object(
      'ok', false,
      'error', case
        when v_next_attempts >= 15 then 'Too many incorrect PIN attempts. Ask the requester to release the request.'
        when v_lock_until is not null then 'Too many incorrect attempts. Locked temporarily.'
        else 'Incorrect PIN'
      end,
      'attempts_remaining', case
        when v_next_attempts >= 15 then 0
        when mod(v_next_attempts, 5) = 0 then 0
        else 5 - mod(v_next_attempts, 5)
      end,
      'locked_until', v_lock_until
    );
  end;
end;
$$;

revoke execute on function public.verify_handoff_pin(bigint, text) from public, anon;
grant execute on function public.verify_handoff_pin(bigint, text) to authenticated;

-- Account deletion now cleanly rotates PINs, clears lockouts, and extends expiry on reopened claims
create or replace function public.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    text := (select auth.uid());
  v_req_id bigint;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Not authenticated.');
  end if;

  for v_req_id in
    select id
    from public.requests
    where helper_id = v_uid
      and status = 'claimed'
    for update
  loop
    update public.requests
    set status = 'open',
        helper_id = null,
        claimed_at = null,
        claim_expires_at = null,
        expires_at = greatest(expires_at, now() + interval '6 hours')
    where id = v_req_id;

    update public.request_pins
    set pin_code = lpad((floor(random() * 10000))::int::text, 4, '0'),
        failed_attempts = 0,
        locked_until = null
    where request_id = v_req_id;
  end loop;

  delete from public.profiles
  where user_id = v_uid;

  delete from auth."user"
  where id = v_uid;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
