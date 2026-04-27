-- Migration: Add completed_by column to client_tasks
-- Run this in the Supabase SQL editor

alter table public.client_tasks
  add column if not exists completed_by text;

alter table public.client_tasks
  drop constraint if exists client_tasks_completed_by_check;

alter table public.client_tasks
  add constraint client_tasks_completed_by_check
  check (completed_by is null or completed_by in ('client', 'admin'));
