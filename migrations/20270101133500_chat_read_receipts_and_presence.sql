-- Chat read receipts (messages.read_at) and lightweight online presence (profiles.last_seen_at).

alter table public.messages
  add column if not exists read_at timestamptz null;

alter table public.profiles
  add column if not exists last_seen_at timestamptz null;

-- Marks all incoming messages in a participant thread as read.
create or replace function public.mark_thread_read(p_request_id bigint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     text := (select auth.uid());
  v_school  bigint := private.my_school_id();
  v_updated integer := 0;
begin
  if v_uid is null or not private.is_email_verified() or v_school is null then
    return 0;
  end if;

  if not exists (
    select 1
    from public.requests r
    where r.id = p_request_id
      and r.school_id = v_school
      and r.status in ('claimed', 'completed')
      and (r.requester_id = v_uid or r.helper_id = v_uid)
  ) then
    return 0;
  end if;

  update public.messages m
  set read_at = now()
  where m.request_id = p_request_id
    and m.sender_id is not null
    and m.sender_id <> v_uid
    and m.read_at is null;

  get diagnostics v_updated = row_count;
  return v_updated;
end;
$$;

revoke execute on function public.mark_thread_read(bigint) from public, anon;
grant execute on function public.mark_thread_read(bigint) to authenticated;

-- Updates the caller's own last_seen_at timestamp for lightweight online status.
create or replace function public.touch_presence()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
begin
  if v_uid is null or not private.is_email_verified() then
    return;
  end if;

  update public.profiles
  set last_seen_at = now()
  where user_id = v_uid
    and (last_seen_at is null or last_seen_at < now() - interval '30 seconds');
end;
$$;

revoke execute on function public.touch_presence() from public, anon;
grant execute on function public.touch_presence() to authenticated;

-- Returns last_seen_at strictly for peers in an active/completed handoff with the caller
-- within the same school, excluding mutually blocked relationships.
create or replace function public.get_peer_presence(p_peer_id text)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select p.last_seen_at
  from public.profiles p
  where (select auth.uid()) is not null
    and private.is_email_verified()
    and p.user_id = p_peer_id
    and p.school_id = private.my_school_id()
    and exists (
      select 1
      from public.requests r
      where r.school_id = private.my_school_id()
        and r.status in ('claimed', 'completed')
        and (
          (r.requester_id = (select auth.uid()) and r.helper_id = p_peer_id)
          or (r.helper_id = (select auth.uid()) and r.requester_id = p_peer_id)
        )
    )
    and not exists (
      select 1
      from public.user_blocks ub
      where (ub.blocker_id = (select auth.uid()) and ub.blocked_id = p_peer_id)
         or (ub.blocker_id = p_peer_id and ub.blocked_id = (select auth.uid()))
    )
  limit 1;
$$;

revoke execute on function public.get_peer_presence(text) from public, anon;
grant execute on function public.get_peer_presence(text) to authenticated;
