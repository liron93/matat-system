create table if not exists public.work_journal_entries (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  worker_name text not null,
  entry_date date not null,
  work_items jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_stage_history (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  from_stage int check (from_stage between 1 and 9),
  to_stage int not null check (to_stage between 1 and 9),
  responsible_worker text,
  changed_at timestamptz not null default now()
);

create table if not exists public.project_launch_approvals (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null unique references public.projects(id) on delete cascade,
  request_token text not null unique,
  email_sent_at timestamptz,
  full_name text,
  approved boolean not null default false,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists work_journal_entries_updated_at on public.work_journal_entries;
create trigger work_journal_entries_updated_at
  before update on public.work_journal_entries
  for each row execute function public.set_updated_at();

drop trigger if exists project_launch_approvals_updated_at on public.project_launch_approvals;
create trigger project_launch_approvals_updated_at
  before update on public.project_launch_approvals
  for each row execute function public.set_updated_at();

alter table public.work_journal_entries enable row level security;
alter table public.project_stage_history enable row level security;
alter table public.project_launch_approvals enable row level security;
