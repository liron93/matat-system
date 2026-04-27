-- Migration: Add trainings table
-- Run this in the Supabase SQL editor

create table public.trainings (
  id          uuid primary key default uuid_generate_v4(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  title       text not null,
  type        text not null default 'link',
  url         text not null,
  notes       text,
  created_at  timestamptz not null default now()
);

-- Clients can view their own trainings (via project → client_id)
alter table public.trainings enable row level security;

create policy "clients_view_own_trainings"
  on public.trainings for select
  using (
    exists (
      select 1
      from public.projects p
      join public.clients c on c.id = p.client_id
      where p.id = trainings.project_id
        and c.auth_user_id = auth.uid()
    )
  );

-- Only service role (admin) can insert/update/delete
