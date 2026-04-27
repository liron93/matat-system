-- Migration: Add launch_checklists table
-- Run this in the Supabase SQL editor

create table public.launch_checklists (
  id          uuid primary key default uuid_generate_v4(),
  project_id  uuid not null unique references public.projects(id) on delete cascade,
  items       jsonb not null default '[]',
  updated_at  timestamptz not null default now()
);

-- Only service role (admin) can access — clients never see this
alter table public.launch_checklists enable row level security;

-- Auto-update updated_at
create trigger launch_checklists_updated_at
  before update on public.launch_checklists
  for each row execute function public.set_updated_at();
