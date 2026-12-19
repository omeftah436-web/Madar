/*
# Staff session tokens and staff login rate limiting

1. New Tables
- `staff_tokens` — server-side sessions for admin/finance code sign-in.
  `token_hash` (unique text) HMAC of the random token; `role` ('admin'|'finance');
  `created_at` used for 12h expiry checks.
- Index on `token_hash` for fast lookup.
2. Security
- RLS enabled, no public policies; service_role granted full access (used only
  inside the afaq-admin edge function).
*/

create table if not exists public.staff_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  role text not null check (role in ('admin','finance')),
  created_at timestamptz not null default now()
);
create index if not exists staff_tokens_hash_idx on public.staff_tokens(token_hash);

alter table public.staff_tokens enable row level security;
revoke all on public.staff_tokens from anon, authenticated;
grant select, insert, update, delete on public.staff_tokens to service_role;