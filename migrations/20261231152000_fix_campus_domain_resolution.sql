-- Fix global university domain resolution:
-- 1. Replace hardcoded 10-prefix single-strip regex with exact-match-first parent-label walking.
--    Preserves all exact sub-campus overrides (e.g. bloomington.iu.edu, sauder.ubc.ca, stu.edu.gh)
--    while recovering global formats like st.ug.edu.gh, g.ucla.edu, u.nus.edu, jesus.ox.ac.uk,
--    and multi-level subdomains like student.mail.uts.edu.au.
-- 2. Auto-create private campuses for verified academic domains (.edu, .edu.xx, .ac.xx) not yet
--    in the seeded Hipo dataset instead of placing real students into Demo Campus.

create or replace function private.normalize_email_domain(p_domain text)
returns text
language sql
immutable
security definer
set search_path = ''
as $$
  select lower(trim(both ' .' from coalesce(p_domain, '')));
$$;

revoke execute on function private.normalize_email_domain(text) from public, anon, authenticated;

-- Exact-match-first parent-label walker against public.school_domains.
create or replace function private.resolve_school_by_domain(p_domain text)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_domain    text := private.normalize_email_domain(p_domain);
  v_parts     text[];
  v_total     int;
  v_idx       int;
  v_candidate text;
  v_school_id bigint;
begin
  if v_domain = '' or v_domain !~ '^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$' then
    return null;
  end if;

  v_parts := string_to_array(v_domain, '.');
  v_total := array_length(v_parts, 1);

  if v_total is null or v_total < 2 then
    return null;
  end if;

  -- Walk from full domain down to 2 labels so exact sub-campus mappings always win.
  for v_idx in 1..(v_total - 1) loop
    v_candidate := array_to_string(v_parts[v_idx:v_total], '.');

    -- Never match bare public or academic suffixes even if someone ever inserted one.
    if v_candidate ~ '^(edu|ac|org|com|net|gov)(\.[a-z]{2})?$' then
      return null;
    end if;

    select sd.school_id into v_school_id
    from public.school_domains sd
    where sd.domain = v_candidate
    limit 1;

    if v_school_id is not null then
      return v_school_id;
    end if;
  end loop;

  return null;
end;
$$;

revoke execute on function private.resolve_school_by_domain(text) from public, anon;
grant execute on function private.resolve_school_by_domain(text) to authenticated;

-- Extract a safe institutional root domain for verified academic emails not yet seeded in Hipo.
-- Only called AFTER private.resolve_school_by_domain() returns NULL, so real schools whose root
-- domain starts with a prefix like stu.edu or stu.edu.gh are already matched above.
create or replace function private.extract_unlisted_academic_root(p_domain text)
returns text
language plpgsql
immutable
security definer
set search_path = ''
as $$
declare
  v_domain text := private.normalize_email_domain(p_domain);
  v_parts  text[];
  v_total  int;
  v_inst   text;
  v_root   text;
  v_bad    text[] := array[
    'stu', 'student', 'students', 'mail', 'my', 'alumni', 'grad',
    'undergrad', 'ug', 'pg', 'st', 'webmail', 'email', 'live',
    'connect', 'portal', 'campus', 'www'
  ];
begin
  if v_domain = '' or v_domain !~ '^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$' then
    return null;
  end if;

  -- Block commercial / non-university academic-sounding domains.
  if v_domain = 'academia.edu' or v_domain like '%.academia.edu' then
    return null;
  end if;

  v_parts := string_to_array(v_domain, '.');
  v_total := array_length(v_parts, 1);

  if v_total >= 2 and v_parts[v_total] = 'edu' then
    v_inst := v_parts[v_total - 1];
    if char_length(v_inst) < 2 or v_inst = any(v_bad) then
      return null;
    end if;
    v_root := v_inst || '.edu';
    return v_root;
  end if;

  if v_total >= 3
     and v_parts[v_total - 1] in ('edu', 'ac')
     and v_parts[v_total] ~ '^[a-z]{2}$' then
    v_inst := v_parts[v_total - 2];
    if char_length(v_inst) < 2 or v_inst = any(v_bad) then
      return null;
    end if;
    v_root := v_inst || '.' || v_parts[v_total - 1] || '.' || v_parts[v_total];
    return v_root;
  end if;

  return null;
end;
$$;

revoke execute on function private.extract_unlisted_academic_root(text) from public, anon, authenticated;

-- Non-authoritative sign-up preview (read-only; never creates rows for anon callers).
create or replace function public.preview_school_for_email(p_email text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email     text := lower(trim(coalesce(p_email, '')));
  v_domain    text;
  v_school_id bigint;
  v_name      text;
  v_sandbox   boolean;
  v_acad_root text;
begin
  if position('@' in v_email) = 0 then
    return jsonb_build_object('matched', false, 'is_sandbox', true, 'school_name', 'Demo Campus');
  end if;

  v_domain := split_part(v_email, '@', 2);
  v_school_id := private.resolve_school_by_domain(v_domain);

  if v_school_id is not null then
    select s.name, s.is_sandbox into v_name, v_sandbox
    from public.schools s
    where s.id = v_school_id;

    return jsonb_build_object(
      'matched', not coalesce(v_sandbox, false),
      'is_sandbox', coalesce(v_sandbox, false),
      'school_name', v_name
    );
  end if;

  v_acad_root := private.extract_unlisted_academic_root(v_domain);
  if v_acad_root is not null then
    return jsonb_build_object(
      'matched', true,
      'is_sandbox', false,
      'school_name', v_acad_root
    );
  end if;

  return jsonb_build_object('matched', false, 'is_sandbox', true, 'school_name', 'Demo Campus');
end;
$$;

revoke execute on function public.preview_school_for_email(text) from public;
grant execute on function public.preview_school_for_email(text) to anon, authenticated;

-- Server-assigned onboarding: resolves seeded global schools first, then auto-creates a private
-- campus keyed by verified academic root domain (.edu, .edu.xx, .ac.xx), and falls back to Demo Campus.
create or replace function public.complete_onboarding(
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
  v_verified   boolean := private.is_email_verified();
  v_domain     text;
  v_acad_root  text;
  v_school_id  bigint;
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
  v_school_id := private.resolve_school_by_domain(v_domain);

  if v_school_id is null then
    v_acad_root := private.extract_unlisted_academic_root(v_domain);
    if v_acad_root is not null then
      perform pg_advisory_xact_lock(hashtextextended('goodturn:school:' || v_acad_root, 0));

      -- Re-check after acquiring lock in case a classmate onboarded concurrently.
      v_school_id := private.resolve_school_by_domain(v_acad_root);

      if v_school_id is null then
        insert into public.schools (name, is_sandbox)
        values (v_acad_root, false)
        on conflict (name) do nothing;

        select s.id into v_school_id
        from public.schools s
        where s.name = v_acad_root
          and s.is_sandbox = false
        limit 1;

        if v_school_id is not null then
          insert into public.school_domains (domain, school_id)
          values (v_acad_root, v_school_id)
          on conflict (domain) do nothing;
        end if;
      end if;
    end if;
  end if;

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

  if exists(select 1 from public.profiles p where p.user_id = v_uid) then
    return jsonb_build_object('ok', false, 'error', 'Campus profile already exists.');
  end if;

  insert into public.profiles (user_id, school_id, full_name, is_verified)
  values (v_uid, v_school_id, v_clean_name, true);

  return jsonb_build_object('ok', true, 'school_id', v_school_id);
end;
$$;

revoke execute on function public.complete_onboarding(text) from public, anon;
grant execute on function public.complete_onboarding(text) to authenticated;
