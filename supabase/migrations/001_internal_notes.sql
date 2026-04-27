-- Migration: Add internal_notes table
-- Run this in the Supabase SQL editor

create table public.internal_notes (
  id          uuid primary key default uuid_generate_v4(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  author      text not null,
  content     text not null,
  created_at  timestamptz not null default now()
);

-- Only the service role (admin) can access — no RLS policies for clients
alter table public.internal_notes enable row level security;

-- No SELECT policy for anon/authenticated — only service role bypasses RLS
-- Admins use the service role key via server actions, so this table is invisible to clients.
