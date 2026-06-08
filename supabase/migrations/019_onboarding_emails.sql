-- Onboarding email sequence: day 1, 3, 7 after project creation
CREATE TABLE IF NOT EXISTS onboarding_emails (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id    uuid REFERENCES projects(id) ON DELETE CASCADE NOT NULL,
  client_id     uuid REFERENCES clients(id)  ON DELETE CASCADE NOT NULL,
  day_number    int  NOT NULL CHECK (day_number IN (1, 3, 7)),
  scheduled_for date NOT NULL,
  sent_at       timestamptz,
  created_at    timestamptz DEFAULT now(),
  UNIQUE (project_id, day_number)
);

-- Only the service role can read/write (admin cron job)
ALTER TABLE onboarding_emails ENABLE ROW LEVEL SECURITY;
