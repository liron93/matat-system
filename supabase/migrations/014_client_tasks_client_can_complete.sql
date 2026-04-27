alter table client_tasks
  add column if not exists client_can_complete boolean not null default false;
