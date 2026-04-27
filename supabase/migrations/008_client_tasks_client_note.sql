-- Migration: Add client note fields to client_tasks
-- Run this in the Supabase SQL editor

alter table public.client_tasks
  add column if not exists client_note text;

alter table public.client_tasks
  add column if not exists client_note_updated_at timestamptz;
