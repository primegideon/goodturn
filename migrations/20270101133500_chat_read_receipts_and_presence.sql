-- Chat read receipts (messages.read_at) and isolated online presence (public.user_presence).

alter table public.messages
  add column if not exists read_at timestamptz null;

-- Keep presence in its own table with no direct cross-user SELECT policy so blocked users
-- and peers outside shared handoffs cannot bypass get_peer_presence().
create table if not exists public.user_presence (
  user_id      text primary key references public.profiles(user_id) on delete cascade,
  last_seen_at timestamptz not null default now()
);

alter table public.user_presence enable row level security;

drop policy if exists "user_presence_select_own" on public.user_presence;
create policy "user_presence_select_own" on public.user_presence for select
  to authenticated using (user_id = (select auth.uid()));

grant select on public.user_presence to authenticated;

-- Marks incoming messages up to the newest displayed timestamp as read.
drop function if exists public.mark_thread_read(bigint);

create or replace function public.mark_thread_read(
  p_request_id bigint,
  p_up_to timestamptz
)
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
  if v_uid is null or not private.is_email_verified() or v_school is null or p_up_to is null then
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
    and m.read_at is null
    and m.created_at <= p_up_to;

  get diagnostics v_updated = row_count;
  return v_updated;
end;
$$;

revoke execute on function public.mark_thread_read(bigint, timestamptz) from public, anon;
grant execute on function public.mark_thread_read(bigint, timestamptz) to authenticated;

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

  insert into public.user_presence (user_id, last_seen_at)
  values (v_uid, now())
  on conflict (user_id) do update
  set last_seen_at = now()
  where public.user_presence.last_seen_at < now() - interval '30 seconds';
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
  select up.last_seen_at
  from public.user_presence up
  join public.profiles p on p.user_id = up.user_id
  where (select auth.uid()) is not null
    and private.is_email_verified()
    and up.user_id = p_peer_id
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
