-- Batch C: Server-Backed Temporary Handoff Chat (messages table, RLS, and RPCs)
-- 1. Text handoff messages scoped strictly to requester and active/completed helper in the same school.
-- 2. Direct client INSERT/UPDATE/DELETE withheld; mutations go through validated RPCs.
-- 3. Threads lock read-only once completed/cancelled or when a claim expires.
-- 4. Reply targets must belong to the same request_id to prevent cross-thread references.

create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  request_id  bigint not null references public.requests(id) on delete cascade,
  sender_id   text null references public.profiles(user_id) on delete set null,
  body        text not null check (char_length(trim(body)) between 1 and 1000),
  reply_to_id uuid null references public.messages(id) on delete set null,
  created_at  timestamptz not null default now(),
  edited_at   timestamptz null
);

create index if not exists messages_request_created_idx
  on public.messages (request_id, created_at asc);

create index if not exists messages_sender_idx
  on public.messages (sender_id);

alter table public.messages enable row level security;

drop policy if exists "messages_select_participants" on public.messages;
create policy "messages_select_participants" on public.messages for select
  to authenticated using (
    private.is_email_verified()
    and exists (
      select 1 from public.requests r
      where r.id = request_id
        and r.school_id = private.my_school_id()
        and (r.requester_id = (select auth.uid()) or r.helper_id = (select auth.uid()))
        and (
          r.status = 'completed'
          or (
            r.status = 'claimed'
            and (r.claim_expires_at is null or r.claim_expires_at > now())
          )
        )
    )
  );

revoke all on public.messages from public, anon, authenticated;
grant select on public.messages to authenticated;

-- Send a message in an actively claimed handoff thread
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
  v_uid     text := (select auth.uid());
  v_school  bigint := private.my_school_id();
  v_body    text := trim(coalesce(p_body, ''));
  v_req     record;
  v_reply   record;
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
  where id = p_request_id;

  if v_req is null or v_req.school_id <> v_school then
    return jsonb_build_object('ok', false, 'error', 'Conversation not found.');
  end if;

  if v_req.requester_id <> v_uid and v_req.helper_id <> v_uid then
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

-- Edit own message while the handoff thread is still active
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

  select m.id, m.sender_id, m.request_id, r.school_id, r.status, r.claim_expires_at
  into v_msg
  from public.messages m
  join public.requests r on r.id = m.request_id
  where m.id = p_message_id
  for update of m;

  if v_msg is null or v_msg.school_id <> v_school then
    return jsonb_build_object('ok', false, 'error', 'Message not found.');
  end if;

  if v_msg.sender_id <> v_uid then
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
