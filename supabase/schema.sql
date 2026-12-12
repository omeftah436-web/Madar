-- مَدار | قاعدة بيانات Supabase (PostgreSQL)
-- ابدئي بمشروع تجريبي وبيانات وهمية فقط. لا تستخدمي بيانات طالبات حقيقية قبل موافقة المدرسة ومراجعة الصلاحيات.
-- شغّلي هذا الملف مرة واحدة من Supabase > SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('admin','teacher','parent')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.school_classes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  stage text,
  academic_year text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true
);

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  employee_no text unique,
  full_name text not null,
  subject_id uuid references public.subjects(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  student_no text unique,
  full_name text not null,
  class_id uuid references public.school_classes(id) on delete set null,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.teacher_class_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  class_id uuid not null references public.school_classes(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (teacher_id, class_id, subject_id)
);

create table if not exists public.parent_student_links (
  id uuid primary key default gen_random_uuid(),
  parent_profile_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  relationship text,
  created_at timestamptz not null default now(),
  unique (parent_profile_id, student_id)
);

create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete restrict,
  subject_id uuid references public.subjects(id) on delete set null,
  term text not null,
  assessment_name text,
  score numeric(6,2) not null check (score >= 0),
  max_score numeric(6,2) not null default 100 check (max_score > 0 and score <= max_score),
  notes text,
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  attendance_date date not null,
  status text not null check (status in ('present','absent','late','excused')),
  notes text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (student_id, attendance_date)
);

create table if not exists public.teacher_reports (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete restrict,
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete restrict,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.parent_summons (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  reason text not null,
  details text,
  meeting_date date not null,
  meeting_time text,
  status text not null default 'pending' check (status in ('pending','confirmed','completed','cancelled')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists students_class_id_idx on public.students(class_id);
create index if not exists grades_student_date_idx on public.grades(student_id, recorded_at desc);
create index if not exists attendance_date_idx on public.attendance_records(attendance_date desc);
create index if not exists reports_student_date_idx on public.teacher_reports(student_id, created_at desc);
create index if not exists recommendations_student_date_idx on public.recommendations(student_id, created_at desc);
create index if not exists summons_student_date_idx on public.parent_summons(student_id, meeting_date desc);

-- دوال مساعدة للصلاحيات؛ لا تسمح للمستخدم بتحديد دوره بنفسه.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.is_active = true
  );
$$;

create or replace function public.teacher_can_access_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.teachers t
    join public.teacher_class_assignments a on a.teacher_id = t.id
    join public.students s on s.class_id = a.class_id
    where t.profile_id = auth.uid()
      and t.is_active = true
      and s.id = p_student_id
  );
$$;

create or replace function public.is_parent_of_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.parent_student_links l
    where l.parent_profile_id = auth.uid()
      and l.student_id = p_student_id
  );
$$;

alter table public.profiles enable row level security;
alter table public.school_classes enable row level security;
alter table public.subjects enable row level security;
alter table public.teachers enable row level security;
alter table public.students enable row level security;
alter table public.teacher_class_assignments enable row level security;
alter table public.parent_student_links enable row level security;
alter table public.grades enable row level security;
alter table public.attendance_records enable row level security;
alter table public.teacher_reports enable row level security;
alter table public.recommendations enable row level security;
alter table public.parent_summons enable row level security;

-- profiles: المستخدم يرى ملفه فقط، والإدارة تدير الملفات.
drop policy if exists "profiles_read_own_or_admin" on public.profiles;
create policy "profiles_read_own_or_admin" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles_admin_manage" on public.profiles;
create policy "profiles_admin_manage" on public.profiles
for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- الصفوف والمواد متاحة للمستخدمين المسجلين، والإدارة وحدها تعدّلها.
drop policy if exists "classes_read_authenticated" on public.school_classes;
create policy "classes_read_authenticated" on public.school_classes
for select to authenticated using (true);
drop policy if exists "classes_admin_manage" on public.school_classes;
create policy "classes_admin_manage" on public.school_classes
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "subjects_read_authenticated" on public.subjects;
create policy "subjects_read_authenticated" on public.subjects
for select to authenticated using (true);
drop policy if exists "subjects_admin_manage" on public.subjects;
create policy "subjects_admin_manage" on public.subjects
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "teachers_read_self_or_admin" on public.teachers;
create policy "teachers_read_self_or_admin" on public.teachers
for select to authenticated using (profile_id = auth.uid() or public.is_admin());
drop policy if exists "teachers_admin_manage" on public.teachers;
create policy "teachers_admin_manage" on public.teachers
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "students_read_by_role" on public.students;
create policy "students_read_by_role" on public.students
for select to authenticated using (
  public.is_admin()
  or public.teacher_can_access_student(id)
  or public.is_parent_of_student(id)
);
drop policy if exists "students_admin_manage" on public.students;
create policy "students_admin_manage" on public.students
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "assignments_read_teacher_or_admin" on public.teacher_class_assignments;
create policy "assignments_read_teacher_or_admin" on public.teacher_class_assignments
for select to authenticated using (
  public.is_admin()
  or exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = auth.uid())
);
drop policy if exists "assignments_admin_manage" on public.teacher_class_assignments;
create policy "assignments_admin_manage" on public.teacher_class_assignments
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "parent_links_read_own_or_admin" on public.parent_student_links;
create policy "parent_links_read_own_or_admin" on public.parent_student_links
for select to authenticated using (parent_profile_id = auth.uid() or public.is_admin());
drop policy if exists "parent_links_admin_manage" on public.parent_student_links;
create policy "parent_links_admin_manage" on public.parent_student_links
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "grades_read_by_role" on public.grades;
create policy "grades_read_by_role" on public.grades
for select to authenticated using (
  public.is_admin()
  or public.is_parent_of_student(student_id)
  or (public.teacher_can_access_student(student_id)
      and exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = auth.uid()))
);
drop policy if exists "grades_teacher_insert" on public.grades;
create policy "grades_teacher_insert" on public.grades
for insert to authenticated with check (
  exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = auth.uid() and t.is_active = true)
  and public.teacher_can_access_student(student_id)
);
drop policy if exists "grades_teacher_update" on public.grades;
create policy "grades_teacher_update" on public.grades
for update to authenticated
using (exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = auth.uid()))
with check (exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = auth.uid()) and public.teacher_can_access_student(student_id));
drop policy if exists "grades_admin_manage" on public.grades;
create policy "grades_admin_manage" on public.grades
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "attendance_read_by_role" on public.attendance_records;
create policy "attendance_read_by_role" on public.attendance_records
for select to authenticated using (public.is_admin() or public.is_parent_of_student(student_id));
drop policy if exists "attendance_admin_manage" on public.attendance_records;
create policy "attendance_admin_manage" on public.attendance_records
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "reports_read_by_role" on public.teacher_reports;
create policy "reports_read_by_role" on public.teacher_reports
for select to authenticated using (
  public.is_admin() or public.is_parent_of_student(student_id)
  or (public.teacher_can_access_student(student_id)
      and exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = auth.uid()))
);
drop policy if exists "reports_teacher_insert" on public.teacher_reports;
create policy "reports_teacher_insert" on public.teacher_reports
for insert to authenticated with check (
  exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = auth.uid() and t.is_active = true)
  and public.teacher_can_access_student(student_id)
);
drop policy if exists "reports_admin_manage" on public.teacher_reports;
create policy "reports_admin_manage" on public.teacher_reports
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "recommendations_read_by_role" on public.recommendations;
create policy "recommendations_read_by_role" on public.recommendations
for select to authenticated using (
  public.is_admin() or public.is_parent_of_student(student_id)
  or (public.teacher_can_access_student(student_id)
      and exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = auth.uid()))
);
drop policy if exists "recommendations_teacher_insert" on public.recommendations;
create policy "recommendations_teacher_insert" on public.recommendations
for insert to authenticated with check (
  exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = auth.uid() and t.is_active = true)
  and public.teacher_can_access_student(student_id)
);
drop policy if exists "recommendations_admin_manage" on public.recommendations;
create policy "recommendations_admin_manage" on public.recommendations
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "summons_read_parent_or_admin" on public.parent_summons;
create policy "summons_read_parent_or_admin" on public.parent_summons
for select to authenticated using (public.is_admin() or public.is_parent_of_student(student_id));
drop policy if exists "summons_admin_manage" on public.parent_summons;
create policy "summons_admin_manage" on public.parent_summons
for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- لا توجد سياسة لإنشاء حسابات أو منح دور admin من الواجهة.
-- أنشئي الحسابات واربطِي الملفات من لوحة Supabase أو عبر Edge Function موثوقة لاحقاً.
