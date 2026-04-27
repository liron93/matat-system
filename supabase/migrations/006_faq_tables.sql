-- Migration: Add FAQ tables
-- Run this in the Supabase SQL editor

create table if not exists public.faq_categories (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.faq_items (
  id          uuid primary key default uuid_generate_v4(),
  question    text not null,
  answer      text not null,
  sort_order  int not null default 0,
  category_id uuid references public.faq_categories(id) on delete set null,
  created_at  timestamptz not null default now()
);

alter table public.faq_categories enable row level security;
alter table public.faq_items enable row level security;
