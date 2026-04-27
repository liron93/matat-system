-- Migration: Add admins table
-- Run this in the Supabase SQL editor BEFORE calling /api/setup-admin

create table public.admins (
  id           uuid primary key default uuid_generate_v4(),
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  email        text not null,
  created_at   timestamptz not null default now()
);

-- Only service role can read — clients never see this table
alter table public.admins enable row level security;
