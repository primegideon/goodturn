-- Raise per-user request allowance from 3 open requests to 5 requests per day (rolling 24h)
-- Matches updated Terms of Service and Create Request UI copy.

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
  if v_uid is null or v_school_id is null then
    return jsonb_build_object('ok', false, 'error', 'Complete your campus onboarding first.');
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
