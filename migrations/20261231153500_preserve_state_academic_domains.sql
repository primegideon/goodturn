-- Preserve institution-level domains under multi-label state academic suffixes
-- (e.g. school-a.nsw.edu.au and school-b.nsw.edu.au must stay separate campuses,
-- never collapsing into nsw.edu.au).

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
  v_state_edu text[] := array[
    'nsw.edu.au', 'vic.edu.au', 'qld.edu.au', 'wa.edu.au',
    'sa.edu.au', 'tas.edu.au', 'act.edu.au', 'nt.edu.au',
    'eq.edu.au', 'education.nsw.edu.au', 'education.vic.edu.au',
    'education.qld.edu.au', 'education.wa.edu.au', 'education.sa.edu.au',
    'education.tas.edu.au', 'education.act.edu.au', 'education.nt.edu.au',
    'det.nsw.edu.au'
  ];
begin
  if v_domain = '' or v_domain !~ '^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$' then
    return null;
  end if;

  v_parts := string_to_array(v_domain, '.');
  v_total := array_length(v_parts, 1);

  if v_total is null or v_total < 2 then
    return null;
  end if;

  for v_idx in 1..(v_total - 1) loop
    v_candidate := array_to_string(v_parts[v_idx:v_total], '.');

    -- Never match bare public, academic, or state-wide education suffixes.
    if v_candidate ~ '^(edu|ac|org|com|net|gov)(\.[a-z]{2})?$'
       or v_candidate = any(v_state_edu) then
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

create or replace function private.extract_unlisted_academic_root(p_domain text)
returns text
language plpgsql
immutable
security definer
set search_path = ''
as $$
declare
  v_domain    text := private.normalize_email_domain(p_domain);
  v_parts     text[];
  v_total     int;
  v_inst      text;
  v_suffix    text;
  v_state_edu text[] := array[
    'education.nsw.edu.au', 'education.vic.edu.au', 'education.qld.edu.au',
    'education.wa.edu.au', 'education.sa.edu.au', 'education.tas.edu.au',
    'education.act.edu.au', 'education.nt.edu.au', 'det.nsw.edu.au',
    'nsw.edu.au', 'vic.edu.au', 'qld.edu.au', 'wa.edu.au',
    'sa.edu.au', 'tas.edu.au', 'act.edu.au', 'nt.edu.au', 'eq.edu.au'
  ];
  v_bad       text[] := array[
    'stu', 'student', 'students', 'mail', 'my', 'alumni', 'grad',
    'undergrad', 'ug', 'pg', 'st', 'webmail', 'email', 'live',
    'connect', 'portal', 'campus', 'www', 'det', 'education'
  ];
begin
  if v_domain = '' or v_domain !~ '^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$' then
    return null;
  end if;

  if v_domain = 'academia.edu' or v_domain like '%.academia.edu' then
    return null;
  end if;

  v_parts := string_to_array(v_domain, '.');
  v_total := array_length(v_parts, 1);

  -- Multi-label Australian state education suffixes require an institution label before the suffix.
  foreach v_suffix in array v_state_edu loop
    if v_domain = v_suffix then
      return null;
    end if;
    if v_domain like ('%.' || v_suffix) then
      declare
        v_suffix_len int := array_length(string_to_array(v_suffix, '.'), 1);
      begin
        if v_total <= v_suffix_len then
          return null;
        end if;
        v_inst := v_parts[v_total - v_suffix_len];
        if char_length(v_inst) < 2 or v_inst = any(v_bad) then
          return null;
        end if;
        return v_inst || '.' || v_suffix;
      end;
    end if;
  end loop;

  if v_total >= 2 and v_parts[v_total] = 'edu' then
    v_inst := v_parts[v_total - 1];
    if char_length(v_inst) < 2 or v_inst = any(v_bad) then
      return null;
    end if;
    return v_inst || '.edu';
  end if;

  if v_total >= 3
     and v_parts[v_total - 1] in ('edu', 'ac')
     and v_parts[v_total] ~ '^[a-z]{2}$' then
    v_inst := v_parts[v_total - 2];
    if char_length(v_inst) < 2 or v_inst = any(v_bad) then
      return null;
    end if;
    return v_inst || '.' || v_parts[v_total - 1] || '.' || v_parts[v_total];
  end if;

  return null;
end;
$$;

revoke execute on function private.extract_unlisted_academic_root(text) from public, anon, authenticated;
