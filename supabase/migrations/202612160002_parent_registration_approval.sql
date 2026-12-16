-- Parent self-registration with administrator approval.
alter table public.parent_access_codes
  add column if not exists parent_name text,
  add column if not exists phone text;

create table if not exists public.parent_registration_requests (
  id uuid primary key default gen_random_uuid(),
  parent_name text not null,
  phone text not null,
  student_name text not null,
  student_no text,
  code_hash text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  student_id uuid references public.students(id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index if not exists parent_registration_requests_status_created_idx
  on public.parent_registration_requests(status, created_at desc);
create unique index if not exists parent_registration_requests_active_code_hash_idx
  on public.parent_registration_requests(code_hash)
  where status in ('pending','approved');
alter table public.parent_registration_requests enable row level security;
revoke all on public.parent_registration_requests from anon, authenticated;
revoke all on public.parent_access_codes from anon;
