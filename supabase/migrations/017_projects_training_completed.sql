alter table projects
  add column if not exists training_completed boolean not null default false;
