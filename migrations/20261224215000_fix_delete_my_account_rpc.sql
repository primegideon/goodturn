-- Fix delete_my_account() for AWS Amplify Gen 3 Managed Postgres.
-- SQL cannot DELETE from platform-owned auth."user" (causes 42501 permission denied even inside SECURITY DEFINER).
-- This RPC cleans up all public.* user data cleanly; auth."user" deletion is then executed server-side via createServerAdmin.

create or replace function public.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    text := (select auth.uid());
  v_req_id bigint;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Not authenticated.');
  end if;

  for v_req_id in
    select id
    from public.requests
    where helper_id = v_uid
      and status = 'claimed'
    for update
  loop
    update public.requests
    set status = 'open',
        helper_id = null,
        claimed_at = null,
        claim_expires_at = null,
        expires_at = greatest(expires_at, now() + interval '6 hours')
    where id = v_req_id;

    delete from public.messages
    where request_id = v_req_id;

    update public.request_pins
    set pin_code = lpad((floor(random() * 10000))::int::text, 4, '0'),
        failed_attempts = 0,
        locked_until = null
    where request_id = v_req_id;
  end loop;

  delete from public.profiles
  where user_id = v_uid;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
