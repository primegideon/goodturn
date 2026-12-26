-- Allow participants to delete their own sent text or voice messages within 15 minutes
-- while the parent handoff request is still actively claimed.

create or replace function public.delete_message(
  p_message_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     text := (select auth.uid());
  v_school  bigint := private.my_school_id();
  v_msg     record;
begin
  if v_uid is null or not private.is_email_verified() or v_school is null then
    return jsonb_build_object('ok', false, 'error', 'Verified campus profile required');
  end if;

  select m.id, m.sender_id, m.request_id, m.created_at,
         r.school_id, r.requester_id, r.helper_id, r.status, r.claim_expires_at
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
    return jsonb_build_object('ok', false, 'error', 'You can only delete your own messages.');
  end if;

  if v_msg.status <> 'claimed' then
    return jsonb_build_object('ok', false, 'error', 'This conversation is closed and read-only.');
  end if;

  if v_msg.claim_expires_at is not null and v_msg.claim_expires_at <= now() then
    perform public.release_stale_claims();
    return jsonb_build_object('ok', false, 'error', 'This claim timed out and returned to the open feed.');
  end if;

  if v_msg.created_at < now() - interval '15 minutes' then
    return jsonb_build_object('ok', false, 'error', 'Messages can only be deleted within 15 minutes of sending.');
  end if;

  delete from public.messages
  where id = p_message_id;

  return jsonb_build_object('ok', true, 'deleted_id', p_message_id);
end;
$$;

revoke execute on function public.delete_message(uuid) from public, anon;
grant execute on function public.delete_message(uuid) to authenticated;
