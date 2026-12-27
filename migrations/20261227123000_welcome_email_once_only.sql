-- Track welcome email delivery per profile so POST /api/email/welcome can only send once per user.

alter table public.profiles
  add column if not exists welcome_email_sent_at timestamptz null;

create or replace function public.claim_welcome_email_send()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   text := (select auth.uid());
  v_rows  int := 0;
begin
  if v_uid is null or not private.is_email_verified() then
    return jsonb_build_object('ok', false, 'error', 'Verified session required.');
  end if;

  update public.profiles
  set welcome_email_sent_at = now()
  where user_id = v_uid
    and welcome_email_sent_at is null;

  get diagnostics v_rows = row_count;
  return jsonb_build_object('ok', true, 'claimed', v_rows > 0);
end;
$$;

revoke execute on function public.claim_welcome_email_send() from public, anon;
grant execute on function public.claim_welcome_email_send() to authenticated;

create or replace function public.release_welcome_email_claim()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
begin
  if v_uid is null or not private.is_email_verified() then
    return jsonb_build_object('ok', false, 'error', 'Verified session required.');
  end if;

  update public.profiles
  set welcome_email_sent_at = null
  where user_id = v_uid
    and welcome_email_sent_at is not null;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.release_welcome_email_claim() from public, anon;
grant execute on function public.release_welcome_email_claim() to authenticated;
