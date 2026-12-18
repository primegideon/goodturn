-- Stage 3 Slice 1: Core GoodTurn Campus Peer-Help Schema, RLS, and Atomic Handoff RPCs

-- 1. Schools and Domain Mapping (supports multiple domains/subdomains per school)
create table public.schools (
  id         bigint generated always as identity primary key,
  name       text not null unique,
  is_sandbox boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.schools enable row level security;
create policy "schools_select_authenticated" on public.schools for select
  to authenticated using (true);
grant select on public.schools to authenticated;

create table public.school_domains (
  domain    text primary key,
  school_id bigint not null references public.schools(id) on delete cascade
);

create index school_domains_school_idx on public.school_domains (school_id);

alter table public.school_domains enable row level security;
create policy "school_domains_select_authenticated" on public.school_domains for select
  to authenticated using (true);
grant select on public.school_domains to authenticated;

-- 2. Areas (Halls, Hostels, Off-Campus)
create table public.areas (
  id         bigint generated always as identity primary key,
  school_id  bigint not null references public.schools(id) on delete cascade,
  name       text not null,
  area_type  text not null check (area_type in ('hall', 'hostel', 'off_campus')),
  created_at timestamptz not null default now(),
  unique (school_id, name)
);

create index areas_school_idx on public.areas (school_id);

alter table public.areas enable row level security;
create policy "areas_select_authenticated" on public.areas for select
  to authenticated using (true);
grant select on public.areas to authenticated;

-- 3. Student Profiles (campus-safe public display fields only)
create table public.profiles (
  user_id     text primary key default auth.uid() references auth."user"(id) on delete cascade,
  school_id   bigint not null references public.schools(id) on delete restrict,
  area_id     bigint not null references public.areas(id) on delete restrict,
  full_name   text not null check (char_length(trim(full_name)) between 2 and 80),
  is_verified boolean not null default true,
  created_at  timestamptz not null default now()
);

create index profiles_school_idx on public.profiles (school_id);

-- Private helper to read caller's school_id without RLS recursion
create schema if not exists private;

create or replace function private.my_school_id()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select school_id from public.profiles where user_id = (select auth.uid())
$$;

grant usage on schema private to authenticated;
grant execute on function private.my_school_id() to authenticated;

alter table public.profiles enable row level security;
create policy "profiles_select_same_school" on public.profiles for select
  to authenticated using (
    user_id = (select auth.uid())
    or school_id = private.my_school_id()
  );
create policy "profiles_insert_own" on public.profiles for insert
  to authenticated with check ((select auth.uid()) = user_id);
create policy "profiles_update_own" on public.profiles for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update on public.profiles to authenticated;

-- 4. Help Requests (created/transitioned via RPCs; direct client INSERT/UPDATE withheld)
create table public.requests (
  id               bigint generated always as identity primary key,
  school_id        bigint not null references public.schools(id) on delete cascade,
  area_id          bigint not null references public.areas(id) on delete restrict,
  requester_id     text not null default auth.uid() references public.profiles(user_id) on delete cascade,
  helper_id        text null references public.profiles(user_id) on delete set null,
  title            text not null check (char_length(trim(title)) between 3 and 120),
  description      text not null check (char_length(trim(description)) between 3 and 1000),
  urgency          text not null check (urgency in ('urgent', 'today', 'flexible')),
  status           text not null default 'open' check (status in ('open', 'claimed', 'completed', 'cancelled')),
  expires_at       timestamptz not null default (now() + interval '24 hours'),
  created_at       timestamptz not null default now(),
  claimed_at       timestamptz null,
  claim_expires_at timestamptz null,
  completed_at     timestamptz null
);

create index requests_school_status_idx on public.requests (school_id, status, expires_at);
create index requests_claim_expiry_idx on public.requests (school_id, claim_expires_at) where status = 'claimed';
create index requests_requester_idx on public.requests (requester_id);
create index requests_helper_idx on public.requests (helper_id);

alter table public.requests enable row level security;
create policy "requests_select_same_school" on public.requests for select
  to authenticated using (school_id = private.my_school_id());
grant select on public.requests to authenticated;

-- 5. Private Meetup / Contact Note (visible ONLY to requester or assigned helper while claimed)
create table public.request_handoff_details (
  request_id   bigint primary key references public.requests(id) on delete cascade,
  requester_id text not null default auth.uid() references public.profiles(user_id) on delete cascade,
  meetup_note  text not null check (char_length(trim(meetup_note)) between 3 and 300)
);

alter table public.request_handoff_details enable row level security;
create policy "handoff_details_select_participants" on public.request_handoff_details for select
  to authenticated using (
    requester_id = (select auth.uid())
    or exists (
      select 1 from public.requests r
      where r.id = request_id
        and r.helper_id = (select auth.uid())
        and r.status = 'claimed'
    )
  );
grant select on public.request_handoff_details to authenticated;

-- 6. Safety PINs (strictly requester-only SELECT; helper verifies via verify_handoff_pin RPC)
create table public.request_pins (
  request_id      bigint primary key references public.requests(id) on delete cascade,
  requester_id    text not null default auth.uid() references public.profiles(user_id) on delete cascade,
  pin_code        char(4) not null check (pin_code ~ '^[0-9]{4}$'),
  failed_attempts int not null default 0,
  locked_until    timestamptz null
);

alter table public.request_pins enable row level security;
create policy "request_pins_select_requester_only" on public.request_pins for select
  to authenticated using (requester_id = (select auth.uid()));
grant select on public.request_pins to authenticated;

-- 7. Safety Reports (reviewed via db query in MVP; moderator queue in post-MVP)
create table public.reports (
  id          bigint generated always as identity primary key,
  request_id  bigint not null references public.requests(id) on delete cascade,
  reporter_id text not null default auth.uid() references public.profiles(user_id) on delete cascade,
  reason      text not null check (char_length(trim(reason)) between 3 and 500),
  created_at  timestamptz not null default now()
);

alter table public.reports enable row level security;
create policy "reports_insert_own" on public.reports for insert
  to authenticated with check (reporter_id = (select auth.uid()));
create policy "reports_select_own" on public.reports for select
  to authenticated using (reporter_id = (select auth.uid()));
grant select, insert on public.reports to authenticated;

-- 8. Atomic Request Creation and Controlled State-Transition RPCs

-- Create a request + hidden meetup note + 4-digit PIN atomically (max 3 active open requests per user)
create or replace function public.create_request(
  p_area_id     bigint,
  p_title       text,
  p_description text,
  p_urgency     text,
  p_meetup_note text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        text := (select auth.uid());
  v_school_id  bigint := private.my_school_id();
  v_open_count int;
  v_area_ok    boolean;
  v_req_id     bigint;
  v_pin        char(4);
begin
  if v_uid is null or v_school_id is null then
    return jsonb_build_object('ok', false, 'error', 'Complete your campus onboarding first.');
  end if;

  select exists(
    select 1 from public.areas where id = p_area_id and school_id = v_school_id
  ) into v_area_ok;

  if not v_area_ok then
    return jsonb_build_object('ok', false, 'error', 'Invalid area for your campus.');
  end if;

  select count(*) into v_open_count
  from public.requests
  where requester_id = v_uid
    and status = 'open'
    and expires_at > now();

  if v_open_count >= 3 then
    return jsonb_build_object('ok', false, 'error', 'You can have at most 3 active open requests at a time.');
  end if;

  v_pin := lpad((floor(random() * 10000))::int::text, 4, '0');

  insert into public.requests (school_id, area_id, requester_id, title, description, urgency)
  values (v_school_id, p_area_id, v_uid, trim(p_title), trim(p_description), p_urgency)
  returning id into v_req_id;

  insert into public.request_handoff_details (request_id, requester_id, meetup_note)
  values (v_req_id, v_uid, trim(p_meetup_note));

  insert into public.request_pins (request_id, requester_id, pin_code)
  values (v_req_id, v_uid, v_pin);

  return jsonb_build_object('ok', true, 'request_id', v_req_id, 'pin_code', v_pin);
end;
$$;

revoke execute on function public.create_request(bigint, text, text, text, text) from public, anon;
grant execute on function public.create_request(bigint, text, text, text, text) to authenticated;

-- Auto-release claimed requests in the caller's school that timed out after 4 hours, resetting their PINs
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
  if v_school is null then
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

-- Claim an open, non-expired request in the same school (4-hour claim window)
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
  if v_uid is null or v_school is null then
    raise exception 'Not authenticated or profile incomplete';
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

-- Release a claimed request back to open (by requester or assigned helper) and rotate PIN cleanly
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
  if v_uid is null then
    raise exception 'Not authenticated';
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

-- Cancel an open or claimed request (requester only)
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
  if v_uid is null then
    raise exception 'Not authenticated';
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

-- Verify 4-digit Safety PIN (helper only, with 5-attempt lockout and claim window check)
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
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Not authenticated');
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

-- 9. Reference Campus & Area Lists (no fake users or fake requests)
insert into public.schools (name, is_sandbox) values
  ('Demo Campus (Judge Sandbox)', true),
  ('University of Cape Coast', false);

insert into public.school_domains (domain, school_id)
select 'demo.goodturn.app', id from public.schools where name = 'Demo Campus (Judge Sandbox)';

insert into public.school_domains (domain, school_id)
select d.domain, s.id
from public.schools s
cross join (values ('ucc.edu.gh'), ('stu.ucc.edu.gh')) as d(domain)
where s.name = 'University of Cape Coast';

insert into public.areas (school_id, name, area_type)
select s.id, a.name, a.area_type
from public.schools s
cross join (
  values
    ('Main Hall', 'hall'),
    ('North Hostel', 'hostel'),
    ('South Hostel', 'hostel'),
    ('Off-Campus / Transit', 'off_campus')
) as a(name, area_type)
where s.name = 'Demo Campus (Judge Sandbox)';

insert into public.areas (school_id, name, area_type)
select s.id, a.name, a.area_type
from public.schools s
cross join (
  values
    ('Oguaa Hall', 'hall'),
    ('Atlantic Hall', 'hall'),
    ('Adehye Hall', 'hall'),
    ('Casford Hall', 'hall'),
    ('Valco Hall', 'hall'),
    ('Kwame Nkrumah Hall', 'hall'),
    ('Diaspora / Science Hostels', 'hostel'),
    ('Off-Campus (Amamoma / Apewosika)', 'off_campus')
) as a(name, area_type)
where s.name = 'University of Cape Coast';
