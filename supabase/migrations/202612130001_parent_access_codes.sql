-- Afaq parent portal: hashed, revocable parent access codes.
-- Run in Supabase SQL Editor only after reviewing the project backup.
create table if not exists public.parent_access_codes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references public.students(id) on delete cascade,
  code_hash text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz
);

create table if not exists public.parent_access_rate_limits (
  key_hash text primary key,
  window_started_at timestamptz not null default now(),
  attempt_count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.parent_access_codes enable row level security;
alter table public.parent_access_rate_limits enable row level security;

-- No browser role may read or modify these tables. The Edge Function uses its
-- server-only service role key after checking the admin's JWT for admin actions.
revoke all on public.parent_access_codes from anon, authenticated;
revoke all on public.parent_access_rate_limits from anon, authenticated;

create or replace function public.consume_parent_access_attempt(p_key_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.parent_access_rate_limits(key_hash, window_started_at, attempt_count, updated_at)
  values (p_key_hash, now(), 1, now())
  on conflict (key_hash) do update
    set window_started_at = case
          when public.parent_access_rate_limits.window_started_at < now() - interval '10 minutes'
          then now()
          else public.parent_access_rate_limits.window_started_at
        end,
        attempt_count = case
          when public.parent_access_rate_limits.window_started_at < now() - interval '10 minutes'
          then 1
          else public.parent_access_rate_limits.attempt_count + 1
        end,
        updated_at = now()
  returning attempt_count into v_count;

  return v_count <= 10;
end;
$$;

revoke all on function public.consume_parent_access_attempt(text) from public, anon, authenticated;
grant execute on function public.consume_parent_access_attempt(text) to service_role;
