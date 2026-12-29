-- User blocking & report-aware claiming guard

create table if not exists public.user_blocks (
  blocker_id text not null default auth.uid() references public.profiles(user_id) on delete cascade,
  blocked_id text not null references public.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id);

alter table public.user_blocks enable row level security;

drop policy if exists "user_blocks_select_own" on public.user_blocks;
create policy "user_blocks_select_own" on public.user_blocks for select
  to authenticated using (blocker_id = (select auth.uid()));

drop policy if exists "user_blocks_insert_own" on public.user_blocks;
create policy "user_blocks_insert_own" on public.user_blocks for insert
  to authenticated with check (
    blocker_id = (select auth.uid())
    and blocked_id <> (select auth.uid())
    and private.is_email_verified()
  );

drop policy if exists "user_blocks_delete_own" on public.user_blocks;
create policy "user_blocks_delete_own" on public.user_blocks for delete
  to authenticated using (blocker_id = (select auth.uid()));

grant select, insert, delete on public.user_blocks to authenticated;

-- Returns peer user IDs mutually hidden from the caller (without exposing direction).
create or replace function public.get_hidden_user_ids()
returns table (user_id text)
language sql
security definer
set search_path = ''
as $$
  select distinct case
    when ub.blocker_id = (select auth.uid()) then ub.blocked_id
    else ub.blocker_id
  end as user_id
  from public.user_blocks ub
  where (select auth.uid()) is not null
    and private.is_email_verified()
    and (
      ub.blocker_id = (select auth.uid())
      or ub.blocked_id = (select auth.uid())
    );
$$;

revoke execute on function public.get_hidden_user_ids() from public, anon;
grant execute on function public.get_hidden_user_ids() to authenticated;

-- Returns users that the caller has blocked, with display name for the unblock list.
create or replace function public.get_my_blocked_users()
returns table (
  user_id text,
  full_name text,
  created_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
  select
    ub.blocked_id as user_id,
    coalesce(nullif(trim(p.full_name), ''), 'Classmate') as full_name,
    ub.created_at
  from public.user_blocks ub
  left join public.profiles p on p.user_id = ub.blocked_id
  where (select auth.uid()) is not null
    and private.is_email_verified()
    and ub.blocker_id = (select auth.uid())
  order by ub.created_at desc;
$$;

revoke execute on function public.get_my_blocked_users() from public, anon;
grant execute on function public.get_my_blocked_users() to authenticated;

-- Update claim_request to refuse claiming reported requests or across a block.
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

  update public.requests r
  set status = 'claimed',
      helper_id = v_uid,
      claimed_at = now(),
      claim_expires_at = now() + interval '4 hours'
  where r.id = p_request_id
    and r.school_id = v_school
    and r.status = 'open'
    and r.expires_at > now()
    and r.requester_id <> v_uid
    and not exists (
      select 1
      from public.reports rp
      where rp.request_id = r.id
        and rp.reporter_id = v_uid
    )
    and not exists (
      select 1
      from public.user_blocks ub
      where (ub.blocker_id = v_uid and ub.blocked_id = r.requester_id)
         or (ub.blocker_id = r.requester_id and ub.blocked_id = v_uid)
    );

  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke execute on function public.claim_request(bigint) from public, anon;
grant execute on function public.claim_request(bigint) to authenticated;

-- Atomic once-only claim for internal report email alerts.
alter table public.reports
  add column if not exists alert_sent_at timestamptz null;

create or replace function public.claim_report_alert(p_request_id bigint)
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
    return false;
  end if;

  update public.reports
  set alert_sent_at = now()
  where request_id = p_request_id
    and reporter_id = v_uid
    and alert_sent_at is null;

  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke execute on function public.claim_report_alert(bigint) from public, anon;
grant execute on function public.claim_report_alert(bigint) to authenticated;
