-- Fix temporary handoff chat isolation across claim sessions and tighten RLS email_verified checks.
-- 1. Delete temporary handoff messages whenever a claimed request is reopened (stale release, manual release, or account deletion).
-- 2. Verify caller is a current participant in edit_message() so released helpers cannot edit prior messages.
-- 3. Apply private.is_email_verified() consistently across request_handoff_details, request_pins, reports SELECT policies, and release_stale_claims().

-- Tighten requester branch of request_handoff_details SELECT policy
drop policy if exists "handoff_details_select_participants" on public.request_handoff_details;
create policy "handoff_details_select_participants" on public.request_handoff_details for select
  to authenticated using (
    private.is_email_verified()
    and (
      requester_id = (select auth.uid())
      or exists (
        select 1 from public.requests r
        where r.id = request_id
          and r.helper_id = (select auth.uid())
          and r.status = 'claimed'
          and (r.claim_expires_at is null or r.claim_expires_at > now())
      )
    )
  );

-- Tighten request_pins SELECT policy to require verified email
drop policy if exists "request_pins_select_requester_only" on public.request_pins;
create policy "request_pins_select_requester_only" on public.request_pins for select
  to authenticated using (
    private.is_email_verified()
    and requester_id = (select auth.uid())
  );

-- Tighten reports SELECT policy to require verified email
drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own" on public.reports for select
  to authenticated using (
    private.is_email_verified()
    and reporter_id = (select auth.uid())
  );

-- Clear temporary handoff messages on stale claim expiry
create or replace function public.release_stale_claims()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school  bigint := private.my_school_id();
  v_count   int := 0;
  v_req_id  bigint;
begin
  if not private.is_email_verified() or v_school is null then
    return 0;
  end if;

  for v_req_id in
    select id
    from public.requests
    where school_id = v_school
      and status = 'claimed'
      and claim_expires_at is not null
      and claim_expires_at <= now()
    for update skip locked
  loop
    update public.requests
    set status = 'open',
        helper_id = null,
        claimed_at = null,
        claim_expires_at = null,
        expires_at = greatest(expires_at, now() + interval '6 hours')
    where id = v_req_id;

    delete from public.messages
    where request_id = v_req_id;

    update public.request_pins
    set pin_code = lpad((floor(random() * 10000))::int::text, 4, '0'),
        failed_attempts = 0,
        locked_until = null
    where request_id = v_req_id;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke execute on function public.release_stale_claims() from public, anon;
grant execute on function public.release_stale_claims() to authenticated;

-- Clear temporary handoff messages when a claim is released back to open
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
    delete from public.messages
    where request_id = p_request_id;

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

-- Clear temporary handoff messages when a helper deletes their account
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

    delete from public.messages
    where request_id = v_req_id;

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

-- Verify caller is still a current participant in edit_message()
create or replace function public.edit_message(
  p_message_id uuid,
  p_body       text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     text := (select auth.uid());
  v_school  bigint := private.my_school_id();
  v_body    text := trim(coalesce(p_body, ''));
  v_msg     record;
  v_edited  timestamptz := now();
begin
  if v_uid is null or not private.is_email_verified() or v_school is null then
    return jsonb_build_object('ok', false, 'error', 'Verified campus profile required');
  end if;

  if char_length(v_body) < 1 or char_length(v_body) > 1000 then
    return jsonb_build_object('ok', false, 'error', 'Message must be between 1 and 1000 characters.');
  end if;

  select m.id, m.sender_id, m.request_id, r.school_id, r.requester_id, r.helper_id, r.status, r.claim_expires_at
  into v_msg
  from public.messages m
  join public.requests r on r.id = m.request_id
  where m.id = p_message_id
  for update of m;

  if v_msg is null or v_msg.school_id <> v_school then
    return jsonb_build_object('ok', false, 'error', 'Message not found.');
  end if;

  if v_msg.requester_id <> v_uid and v_msg.helper_id <> v_uid then
    return jsonb_build_object('ok', false, 'error', 'You are not a participant in this handoff.');
  end if;

  if v_msg.sender_id <> v_uid then
    return jsonb_build_object('ok', false, 'error', 'You can only edit your own messages.');
  end if;

  if v_msg.status <> 'claimed' then
    return jsonb_build_object('ok', false, 'error', 'This conversation is closed and read-only.');
  end if;

  if v_msg.claim_expires_at is not null and v_msg.claim_expires_at <= now() then
    perform public.release_stale_claims();
    return jsonb_build_object('ok', false, 'error', 'This claim timed out and returned to the open feed.');
  end if;

  update public.messages
  set body = v_body,
      edited_at = v_edited
  where id = p_message_id;

  return jsonb_build_object('ok', true, 'edited_at', v_edited);
end;
$$;

revoke execute on function public.edit_message(uuid, text) from public, anon;
grant execute on function public.edit_message(uuid, text) to authenticated;
