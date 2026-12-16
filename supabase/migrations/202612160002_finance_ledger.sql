-- Afaq financial affairs: fee settings, receipts and expenses.
create table if not exists public.finance_fee_settings (
  id uuid primary key default gen_random_uuid(),
  stage_name text not null unique,
  annual_fee numeric(10,2) not null default 0 check (annual_fee >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete restrict,
  amount numeric(10,2) not null check (amount > 0),
  payment_date date not null default current_date,
  payment_method text not null default 'نقدي',
  receipt_number text not null unique,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.finance_expenses (
  id uuid primary key default gen_random_uuid(),
  amount numeric(10,2) not null check (amount > 0),
  expense_date date not null default current_date,
  category text not null,
  description text not null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

alter table public.finance_fee_settings enable row level security;
alter table public.finance_transactions enable row level security;
alter table public.finance_expenses enable row level security;

revoke all on public.finance_fee_settings from anon;
revoke all on public.finance_transactions from anon;
revoke all on public.finance_expenses from anon;
grant select, insert, update, delete on public.finance_fee_settings to authenticated;
grant select, insert, update, delete on public.finance_transactions to authenticated;
grant select, insert, update, delete on public.finance_expenses to authenticated;

drop policy if exists "Admins manage finance fee settings" on public.finance_fee_settings;
create policy "Admins manage finance fee settings" on public.finance_fee_settings
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins manage finance transactions" on public.finance_transactions;
create policy "Admins manage finance transactions" on public.finance_transactions
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins manage finance expenses" on public.finance_expenses;
create policy "Admins manage finance expenses" on public.finance_expenses
for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Keep the parent-facing paid total synchronized with the detailed receipt ledger.
create or replace function public.refresh_student_financial_paid_total()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_student uuid;
  paid_total numeric(10,2);
begin
  target_student := coalesce(new.student_id, old.student_id);
  select coalesce(sum(amount), 0) into paid_total
  from public.finance_transactions
  where student_id = target_student;

  insert into public.student_financial_accounts(student_id, annual_amount, paid_amount, updated_at)
  values (target_student, 0, paid_total, now())
  on conflict (student_id) do update
    set paid_amount = excluded.paid_amount,
        updated_at = now();

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists finance_transactions_refresh_paid on public.finance_transactions;
create trigger finance_transactions_refresh_paid
after insert or update or delete on public.finance_transactions
for each row execute function public.refresh_student_financial_paid_total();

insert into public.finance_fee_settings(stage_name, annual_fee)
values ('الثالث',3000),('الثاني',2700),('الأولى',2500)
on conflict (stage_name) do nothing;
