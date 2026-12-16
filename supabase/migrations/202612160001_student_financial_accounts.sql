-- Afaq financial affairs: per-student annual installment tracking.
create table if not exists public.student_financial_accounts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references public.students(id) on delete cascade,
  annual_amount numeric(10,2) not null default 0 check (annual_amount >= 0),
  paid_amount numeric(10,2) not null default 0 check (paid_amount >= 0 and paid_amount <= annual_amount),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.student_financial_accounts enable row level security;
revoke all on public.student_financial_accounts from anon;
grant select, insert, update on public.student_financial_accounts to authenticated;
drop policy if exists "Admins manage student financial accounts" on public.student_financial_accounts;
create policy "Admins manage student financial accounts"
on public.student_financial_accounts
for all to authenticated
using (public.is_admin())
with check (public.is_admin());
