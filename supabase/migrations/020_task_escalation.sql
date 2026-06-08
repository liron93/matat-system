-- Track escalation state per client task
-- escalation_level: 0 = none, 1 = gentle reminder, 2 = urgent + PM alert, 3 = management alert
ALTER TABLE client_tasks
  ADD COLUMN IF NOT EXISTS escalation_level   int         NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_escalated_at  timestamptz;
