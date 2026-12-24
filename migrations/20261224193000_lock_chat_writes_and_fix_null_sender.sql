-- Harden temporary handoff chat writes against concurrent claim state changes and deleted-author edits.
-- 1. Lock the parent request row (FOR UPDATE) inside send_message() and edit_message().
-- 2. Use IS DISTINCT FROM for sender ownership in edit_message() so NULL sender_id (deleted author) cannot be edited.

create or replace function public.send_message(
  p_request_id  bigint,
  p_body        text,
  p_reply_to_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      text := (select auth.uid());
  v_school   bigint := private.my_school_id();
  v_body     text := trim(coalesce(p_body, ''));
  v_req      record;
  v_reply    record;
  v_inserted record;
begin
  if v_uid is null or not private.is_email_verified() or v_school is null then
    return jsonb_build_object('ok', false, 'error', 'Verified campus profile required');
  end if;

  if char_length(v_body) < 1 or char_length(v_body) > 1000 then
    return jsonb_build_object('ok', false, 'error', 'Message must be between 1 and 1000 characters.');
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

  insert into public.messages (request_id, sender_id, body, reply_to_id)
  values (p_request_id, v_uid, v_body, p_reply_to_id)
  returning id, request_id, sender_id, body, reply_to_id, created_at, edited_at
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
      'edited_at', v_inserted.edited_at
    )
  );
end;
$$;

revoke execute on function public.send_message(bigint, text, uuid) from public, anon;
grant execute on function public.send_message(bigint, text, uuid) to authenticated;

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
