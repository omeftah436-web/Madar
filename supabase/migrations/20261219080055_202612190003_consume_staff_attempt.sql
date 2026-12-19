/*
# Staff login rate limiting function

1. New Functions
- `consume_staff_attempt(p_key_hash text)` — returns boolean. Allows up to 10
  attempts per key per rolling 10-minute window using `access_attempts`.
  SECURITY DEFINER so the edge function (service_role) is not the point —
  it centralizes window logic in the database.
2. Security
- REVOKE EXECUTE from PUBLIC/anon/authenticated; grant only to service_role
  (the afaq-admin edge function is the only caller).
*/

create or replace function public.consume_staff_attempt(p_key_hash text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.access_attempts;
begin
  select * into v_row from public.access_attempts where key_hash = p_key_hash;
  if not found or v_row.window_started_at < now() - interval '10 minutes' then
    insert into public.access_attempts (key_hash, window_started_at, count)
    values (p_key_hash, now(), 1)
    on conflict (key_hash) do update set window_started_at = now(), count = 1;
    return true;
  end if;
  if v_row.count >= 10 then
    return false;
  end if;
  update public.access_attempts set count = count + 1 where key_hash = p_key_hash;
  return true;
end;
$$;

revoke all on function public.consume_staff_attempt(text) from public, anon, authenticated;
grant execute on function public.consume_staff_attempt(text) to service_role;