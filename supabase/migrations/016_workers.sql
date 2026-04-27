create table if not exists workers (
  id uuid primary key default gen_random_uuid(),
  clickup_user_id text unique not null,
  name text not null,
  email text,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table workers enable row level security;
create policy "admins_workers_all" on workers for all using (true);
