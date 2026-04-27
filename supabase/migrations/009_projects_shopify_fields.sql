-- Migration: Add per-project Shopify automation fields
-- Run this in the Supabase SQL editor

alter table public.projects
  add column if not exists shopify_store_domain text;

alter table public.projects
  add column if not exists shopify_admin_access_token text;

alter table public.projects
  add column if not exists shopify_terms_handle text;

alter table public.projects
  add column if not exists shopify_privacy_handle text;
