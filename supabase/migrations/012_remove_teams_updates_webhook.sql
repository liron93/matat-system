-- Migration: Remove per-project Teams updates webhook URL (feature removed)
-- Run this in the Supabase SQL editor

alter table public.projects
  drop column if exists teams_updates_webhook_url;

