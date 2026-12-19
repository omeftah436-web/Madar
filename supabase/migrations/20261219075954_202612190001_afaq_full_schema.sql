/*
# Afaq school platform — complete schema

1. Extensions
- `pgcrypto` for HMAC-SHA256 hashing of secret codes.

2. New Tables
- `staff_codes` — hashed secret entry codes; `role` is 'admin' (school administration) or 'finance' (standalone financial affairs section).
- `school_classes` — class rooms (name, stage, academic year, active flag).
- `subjects` — school subjects.
- `students` — enrolled female students (name, student number, class, active flag).
- `teachers` — teaching staff (name, employee number, subject, active flag).
- `teacher_class_assignments` — which teacher teaches which subject in which class.
- `grades` — student grades per term/assessment.
- `attendance_records` — daily attendance; unique per (student, date).
- `student_financial_accounts` — annual fee and paid amount per student.
- `finance_transactions` — incoming payments with unique receipt numbers.
- `finance_expenses` — school expenses.
- `finance_fee_settings` — default annual fee per stage.
- `parent_access_codes` — hashed parent secret code, one per student, with parent name and phone.
- `parent_registration_requests` — parent self-registration awaiting admin approval.
- `summons` — official calls to parents (reason/date/time/notes) with parent acknowledgement timestamp.
- `teacher_reports` — teacher reports about students.
- `recommendations` — teacher recommendations for students.
- `access_attempts` — lightweight rate limiting keyed by hashed IP.

3. Security
- RLS is ENABLED on every table with NO public policies: the browser cannot touch any table directly.
- All reads/writes go through Edge Functions using the service role (server-side only).
- `service_role` receives the grants it needs for those queries; `anon`/`authenticated` receive nothing.
*/

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------
-- Staff entry codes (admin + finance), stored hashed
-- ------------------------------------------------------------------
create table if not exists public.staff_codes (
  id uuid primary key default gen_random_uuid(),
  role text not null unique check (role in ('admin','finance')),
  code_hash text not null,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.staff_codes (role, code_hash) values
  ('admin',   encode(hmac('staff:AFAQ-RHAB-2026',  'afaq-staff-pepper-v1', 'sha256'), 'hex')),
  ('finance', encode(hmac('staff:AFAQ-FIN-2026',   'afaq-staff-pepper-v1', 'sha256'), 'hex'))
on conflict (role) do nothing;

-- ------------------------------------------------------------------
-- Core school data
-- ------------------------------------------------------------------
create table if not exists public.school_classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  stage text not null,
  academic_year text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  student_no text unique,
  full_name text not null,
  class_id uuid references public.school_classes(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists students_class_idx on public.students(class_id);

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  employee_no text unique,
  full_name text not null,
  subject_id uuid references public.subjects(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.teacher_class_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  class_id uuid not null references public.school_classes(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null
);
create index if not exists tca_teacher_idx on public.teacher_class_assignments(teacher_id);

-- ------------------------------------------------------------------
-- Learning records
-- ------------------------------------------------------------------
create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  teacher_id uuid references public.teachers(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  term text not null,
  assessment_name text not null,
  score numeric not null,
  max_score numeric not null,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists grades_student_idx on public.grades(student_id);
create index if not exists grades_teacher_idx on public.grades(teacher_id);

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  attendance_date date not null,
  status text not null check (status in ('present','absent','late','excused')),
  notes text,
  recorded_by text,
  created_at timestamptz not null default now(),
  unique (student_id, attendance_date)
);
create index if not exists attendance_date_idx on public.attendance_records(attendance_date);

create table if not exists public.teacher_reports (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  teacher_id uuid references public.teachers(id) on delete set null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  teacher_id uuid references public.teachers(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------
-- Finance
-- ------------------------------------------------------------------
create table if not exists public.student_financial_accounts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references public.students(id) on delete cascade,
  annual_amount numeric not null default 0,
  paid_amount numeric not null default 0,
  notes text,
  updated_at timestamptz not null default now()
);

create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.students(id) on delete set null,
  amount numeric not null,
  payment_date date not null,
  payment_method text not null default 'نقدي',
  receipt_number text not null unique,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists finance_tx_student_idx on public.finance_transactions(student_id);

create table if not exists public.finance_expenses (
  id uuid primary key default gen_random_uuid(),
  amount numeric not null,
  expense_date date not null,
  category text not null,
  description text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.finance_fee_settings (
  stage_name text primary key,
  annual_fee numeric not null default 0,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------
-- Parents
-- ------------------------------------------------------------------
create table if not exists public.parent_access_codes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references public.students(id) on delete cascade,
  code_hash text not null,
  parent_name text,
  phone text,
  is_active boolean not null default true,
  last_used_at timestamptz,
  updated_at timestamptz not null default now()
);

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
create unique index if not exists parent_registration_requests_active_code_hash_idx
  on public.parent_registration_requests(code_hash) where status in ('pending','approved');

-- ------------------------------------------------------------------
-- Summons (استدعاءات) with parent acknowledgement
-- ------------------------------------------------------------------
create table if not exists public.summons (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  call_date date not null,
  call_time text,
  reason text not null,
  notes text,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists summons_student_idx on public.summons(student_id);

-- ------------------------------------------------------------------
-- Rate limiting
-- ------------------------------------------------------------------
create table if not exists public.access_attempts (
  key_hash text primary key,
  window_started_at timestamptz not null default now(),
  count integer not null default 1
);

-- ------------------------------------------------------------------
-- Lockdown: RLS on everything, no public policies at all.
-- The browser only reaches these tables through edge functions
-- running with the service role.
-- ------------------------------------------------------------------
alter table public.staff_codes enable row level security;
alter table public.school_classes enable row level security;
alter table public.subjects enable row level security;
alter table public.students enable row level security;
alter table public.teachers enable row level security;
alter table public.teacher_class_assignments enable row level security;
alter table public.grades enable row level security;
alter table public.attendance_records enable row level security;
alter table public.teacher_reports enable row level security;
alter table public.recommendations enable row level security;
alter table public.student_financial_accounts enable row level security;
alter table public.finance_transactions enable row level security;
alter table public.finance_expenses enable row level security;
alter table public.finance_fee_settings enable row level security;
alter table public.parent_access_codes enable row level security;
alter table public.parent_registration_requests enable row level security;
alter table public.summons enable row level security;
alter table public.access_attempts enable row level security;

revoke all on public.staff_codes from anon, authenticated;
revoke all on public.school_classes from anon, authenticated;
revoke all on public.subjects from anon, authenticated;
revoke all on public.students from anon, authenticated;
revoke all on public.teachers from anon, authenticated;
revoke all on public.teacher_class_assignments from anon, authenticated;
revoke all on public.grades from anon, authenticated;
revoke all on public.attendance_records from anon, authenticated;
revoke all on public.teacher_reports from anon, authenticated;
revoke all on public.recommendations from anon, authenticated;
revoke all on public.student_financial_accounts from anon, authenticated;
revoke all on public.finance_transactions from anon, authenticated;
revoke all on public.finance_expenses from anon, authenticated;
revoke all on public.finance_fee_settings from anon, authenticated;
revoke all on public.parent_access_codes from anon, authenticated;
revoke all on public.parent_registration_requests from anon, authenticated;
revoke all on public.summons from anon, authenticated;
revoke all on public.access_attempts from anon, authenticated;

-- Edge functions (service role) grants: full CRUD on the tables they manage.
grant select, insert, update, delete on
  public.staff_codes, public.school_classes, public.subjects, public.students,
  public.teachers, public.teacher_class_assignments, public.grades,
  public.attendance_records, public.teacher_reports, public.recommendations,
  public.student_financial_accounts, public.finance_transactions,
  public.finance_expenses, public.finance_fee_settings,
  public.parent_access_codes, public.parent_registration_requests,
  public.summons, public.access_attempts
to service_role;