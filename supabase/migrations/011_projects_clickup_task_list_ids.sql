-- Migration: Add ClickUp task/list identifiers to projects table
-- Run this in the Supabase SQL editor

alter table public.projects
  add column if not exists clickup_task_id text;

alter table public.projects
  add column if not exists clickup_list_id text;

