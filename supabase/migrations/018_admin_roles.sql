-- Add role-based access control to admins table
alter table admins
  add column if not exists role text not null default 'super_admin'
    check (role in ('developer', 'team_lead', 'pm', 'super_admin')),
  add column if not exists worker_name text,
  add column if not exists team_lead_id uuid references admins(id) on delete set null;

-- Index for fast team lookup
create index if not exists admins_team_lead_id_idx on admins(team_lead_id);
