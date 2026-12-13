-- Afaq teacher code access. No plaintext codes are stored.
create table if not exists public.teacher_access_codes (
  teacher_id uuid primary key references public.teachers(id) on delete cascade,
  code_hash text not null unique,
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  last_used_at timestamptz
);

alter table public.teacher_access_codes enable row level security;
revoke all on public.teacher_access_codes from anon, authenticated;
grant all on public.teacher_access_codes to service_role;

create table if not exists public.teacher_access_attempts (
  ip_hash text primary key,
  window_started_at timestamptz not null default now(),
  attempt_count integer not null default 0
);
alter table public.teacher_access_attempts enable row level security;
revoke all on public.teacher_access_attempts from anon, authenticated;
grant all on public.teacher_access_attempts to service_role;

create or replace function public.consume_teacher_access_attempt(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_count integer;
  started timestamptz;
begin
  insert into public.teacher_access_attempts(ip_hash, window_started_at, attempt_count)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
    set window_started_at = case
          when public.teacher_access_attempts.window_started_at < now() - interval '10 minutes' then now()
          else public.teacher_access_attempts.window_started_at end,
        attempt_count = case
          when public.teacher_access_attempts.window_started_at < now() - interval '10 minutes' then 1
          else public.teacher_access_attempts.attempt_count + 1 end;
  select attempt_count, window_started_at into current_count, started
  from public.teacher_access_attempts where ip_hash = p_ip_hash;
  return current_count <= 8 and started >= now() - interval '10 minutes';
end;
$$;

revoke all on function public.consume_teacher_access_attempt(text) from public, anon, authenticated;
grant execute on function public.consume_teacher_access_attempt(text) to service_role;
