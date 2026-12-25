-- Enable validated voice notes in temporary handoff chat.
-- 1. Add nullable audio columns with strict MIME allowlist, size, and duration constraints.
-- 2. Add send_voice_message() SECURITY DEFINER RPC matching send_message() lock and ownership checks.
-- 3. Prevent edit_message() from modifying voice note metadata.

alter table public.messages
  add column if not exists audio_data         text null,
  add column if not exists audio_mime         text null,
  add column if not exists audio_duration_sec integer null;

alter table public.messages
  drop constraint if exists messages_audio_mime_check,
  add constraint messages_audio_mime_check
    check (audio_mime is null or audio_mime in ('audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg'));

alter table public.messages
  drop constraint if exists messages_audio_duration_check,
  add constraint messages_audio_duration_check
    check (audio_duration_sec is null or audio_duration_sec between 1 and 60);

alter table public.messages
  drop constraint if exists messages_audio_size_check,
  add constraint messages_audio_size_check
    check (audio_data is null or char_length(audio_data) <= 450000);

alter table public.messages
  drop constraint if exists messages_audio_complete_check,
  add constraint messages_audio_complete_check
    check (
      (audio_data is null and audio_mime is null and audio_duration_sec is null)
      or (audio_data is not null and audio_mime is not null and audio_duration_sec is not null)
    );

create or replace function public.send_voice_message(
  p_request_id  bigint,
  p_audio_data  text,
  p_audio_mime  text,
  p_duration_sec integer,
  p_reply_to_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        text := (select auth.uid());
  v_school     bigint := private.my_school_id();
  v_mime       text := lower(trim(coalesce(p_audio_mime, '')));
  v_data       text := regexp_replace(coalesce(p_audio_data, ''), '\s+', '', 'g');
  v_req        record;
  v_reply      record;
  v_inserted   record;
begin
  if v_uid is null or not private.is_email_verified() or v_school is null then
    return jsonb_build_object('ok', false, 'error', 'Verified campus profile required');
  end if;

  if v_mime not in ('audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg') then
    return jsonb_build_object('ok', false, 'error', 'Unsupported audio format.');
  end if;

  if p_duration_sec is null or p_duration_sec < 1 or p_duration_sec > 60 then
    return jsonb_build_object('ok', false, 'error', 'Voice notes must be between 1 and 60 seconds.');
  end if;

  if char_length(v_data) < 16 or char_length(v_data) > 450000 then
    return jsonb_build_object('ok', false, 'error', 'Voice note is too large or empty.');
  end if;

  if v_data !~ '^[A-Za-z0-9+/=]+$' then
    return jsonb_build_object('ok', false, 'error', 'Invalid audio payload.');
  end if;

  select id, school_id, requester_id, helper_id, status, claim_expires_at
  into v_req
  from public.requests
  where id = p_request_id
  for update;

  if v_req is null or v_req.school_id <> v_school then
    return jsonb_build_object('ok', false, 'error', 'Conversation not found.');
  end if;

  if v_req.requester_id is distinct from v_uid and v_req.helper_id is distinct from v_uid then
    return jsonb_build_object('ok', false, 'error', 'You are not a participant in this handoff.');
  end if;

  if v_req.status <> 'claimed' then
    return jsonb_build_object('ok', false, 'error', 'This conversation is closed and read-only.');
  end if;

  if v_req.claim_expires_at is not null and v_req.claim_expires_at <= now() then
    perform public.release_stale_claims();
    return jsonb_build_object('ok', false, 'error', 'This claim timed out and returned to the open feed.');
  end if;

  if p_reply_to_id is not null then
    select id, request_id into v_reply
    from public.messages
    where id = p_reply_to_id;

    if v_reply is null or v_reply.request_id <> p_request_id then
      return jsonb_build_object('ok', false, 'error', 'Reply target not found in this conversation.');
    end if;
  end if;

  insert into public.messages (
    request_id,
    sender_id,
    body,
    reply_to_id,
    audio_data,
    audio_mime,
    audio_duration_sec
  )
  values (
    p_request_id,
    v_uid,
    '[Voice note]',
    p_reply_to_id,
    v_data,
    v_mime,
    p_duration_sec
  )
  returning id, request_id, sender_id, body, reply_to_id, created_at, edited_at, audio_mime, audio_duration_sec
  into v_inserted;

  return jsonb_build_object(
    'ok', true,
    'message', jsonb_build_object(
      'id', v_inserted.id,
      'request_id', v_inserted.request_id,
      'sender_id', v_inserted.sender_id,
      'body', v_inserted.body,
      'reply_to_id', v_inserted.reply_to_id,
      'created_at', v_inserted.created_at,
      'edited_at', v_inserted.edited_at,
      'audio_mime', v_inserted.audio_mime,
      'audio_duration_sec', v_inserted.audio_duration_sec
    )
  );
end;
$$;

revoke execute on function public.send_voice_message(bigint, text, text, integer, uuid) from public, anon;
grant execute on function public.send_voice_message(bigint, text, text, integer, uuid) to authenticated;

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

  select m.id, m.sender_id, m.request_id, m.audio_data, r.school_id, r.requester_id, r.helper_id, r.status, r.claim_expires_at
  into v_msg
  from public.messages m
  join public.requests r on r.id = m.request_id
  where m.id = p_message_id
  for update of r, m;

  if v_msg is null or v_msg.school_id <> v_school then
    return jsonb_build_object('ok', false, 'error', 'Message not found.');
  end if;

  if v_msg.requester_id is distinct from v_uid and v_msg.helper_id is distinct from v_uid then
    return jsonb_build_object('ok', false, 'error', 'You are not a participant in this handoff.');
  end if;

  if v_msg.sender_id is distinct from v_uid then
    return jsonb_build_object('ok', false, 'error', 'You can only edit your own messages.');
  end if;

  if v_msg.audio_data is not null then
    return jsonb_build_object('ok', false, 'error', 'Voice notes cannot be edited.');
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
