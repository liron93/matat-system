-- Migration: Add email_templates table
-- Run this in the Supabase SQL editor

create table if not exists public.email_templates (
  id            uuid primary key default uuid_generate_v4(),
  trigger_type  text not null unique,
  stage_number  int check (stage_number between 1 and 9),
  name          text not null,
  subject       text not null,
  body_html     text not null,
  updated_at    timestamptz not null default now()
);

-- Only service role (admin) can access by default
alter table public.email_templates enable row level security;
