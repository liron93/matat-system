alter table projects
  add column if not exists teams_group_id text,
  add column if not exists teams_channel_id text;
