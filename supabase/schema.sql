-- MATAT Client Portal — Database Schema
-- Run this in the Supabase SQL editor

-- ─── Extensions ──────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ─── Tables ──────────────────────────────────────────────────────────────────

create table public.clients (
  id             uuid primary key default uuid_generate_v4(),
  email          text unique not null,
  name           text not null,
  company_name   text,
  phone          text,
  auth_user_id   uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now()
);

create table public.projects (
  id                uuid primary key default uuid_generate_v4(),
  client_id         uuid not null references public.clients(id) on delete cascade,
  name              text not null,
  client_name       text not null,
  current_stage     int  not null default 1 check (current_stage between 1 and 9),
  progress_percent  int  not null default 0  check (progress_percent between 0 and 100),
  start_date        date,
  estimated_end     date,
  clickup_space_id  text,
  clickup_task_id   text,
  clickup_list_id   text,
  pm_name           text,
  designer_name     text,
  developer_name    text,
  shopify_store_domain text,
  shopify_admin_access_token text,
  shopify_terms_handle text,
  shopify_privacy_handle text,
  status            text not null default 'active' check (status in ('active', 'completed', 'on_hold')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table public.updates (
  id          uuid primary key default uuid_generate_v4(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  type        text not null check (type in ('status', 'milestone', 'action', 'reminder')),
  message     text not null,
  created_at  timestamptz not null default now()
);

create table public.work_journal_entries (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  worker_name text not null,
  entry_date date not null,
  work_items jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.project_stage_history (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  from_stage int check (from_stage between 1 and 9),
  to_stage int not null check (to_stage between 1 and 9),
  responsible_worker text,
  changed_at timestamptz not null default now()
);

create table public.project_launch_approvals (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null unique references public.projects(id) on delete cascade,
  request_token text not null unique,
  email_sent_at timestamptz,
  full_name text,
  approved boolean not null default false,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.client_tasks (
  id            uuid primary key default uuid_generate_v4(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  title         text not null,
  is_urgent     boolean not null default false,
  due_date      date,
  is_completed  boolean not null default false,
  completed_at  timestamptz,
  completed_by  text check (completed_by in ('client', 'admin')),
  client_note   text,
  client_note_updated_at timestamptz,
  created_at    timestamptz not null default now()
);

create table public.email_templates (
  id            uuid primary key default uuid_generate_v4(),
  trigger_type  text not null unique,
  stage_number  int check (stage_number between 1 and 9),
  name          text not null,
  subject       text not null,
  body_html     text not null,
  updated_at    timestamptz not null default now()
);

create table public.faq_categories (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table public.faq_items (
  id          uuid primary key default uuid_generate_v4(),
  question    text not null,
  answer      text not null,
  sort_order  int not null default 0,
  category_id uuid references public.faq_categories(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.stage_definitions (
  stage_number              int primary key check (stage_number between 1 and 9),
  name                      text not null,
  icon                      text not null,
  owner                     text not null,
  email_template_subject    text,
  email_template_body       text,
  teams_message_template    text,
  checklist_items           jsonb not null default '[]'
);

-- ─── Seed: Stage Definitions ─────────────────────────────────────────────────

insert into public.stage_definitions (stage_number, name, icon, owner, email_template_subject, email_template_body, teams_message_template, checklist_items)
values
  (1, 'קליטת פרויקט', '📋', 'מנכ"ל',
   'ברוכים הבאים ל-MATAT! פרויקט {{project_name}} החל',
   '<div dir="rtl"><h2>שלום {{client_name}},</h2><p>אנחנו שמחים לבשר שפרויקט <strong>{{project_name}}</strong> נקלט במערכת שלנו.</p><p>מנהל הפרויקט שלך הוא <strong>{{pm_name}}</strong> שייצור איתך קשר בקרוב.</p><p>תוכל לעקוב אחר התקדמות הפרויקט בפורטל הלקוחות.</p><a href="{{portal_url}}" style="background:#2563eb;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block;margin-top:16px;">צפו בפורטל</a></div>',
   'פרויקט חדש נקלט: {{project_name}} — לקוח: {{client_name}}',
   '["קבלת חומרים מהלקוח", "פגישת קיק-אוף", "הגדרת מסגרת זמנים"]'),

  (2, 'עיצוב', '🎨', 'מעצב/ת',
   'הפרויקט {{project_name}} עבר לשלב עיצוב',
   '<div dir="rtl"><h2>שלום {{client_name}},</h2><p>פרויקט <strong>{{project_name}}</strong> עבר לשלב העיצוב.</p><p>המעצב/ת ייצור/ת איתך קשר בקרוב לתאם את העיצוב.</p><p>צפי סיום: <strong>{{estimated_end}}</strong></p><a href="{{portal_url}}" style="background:#2563eb;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block;margin-top:16px;">צפו בפורטל</a></div>',
   'פרויקט {{project_name}} עבר לשלב: עיצוב',
   '["מחקר מתחרים", "עיצוב ראשוני", "אישור עיצוב מהלקוח"]'),

  (3, 'התחלת פיתוח', '⚙️', 'PM',
   'הפרויקט {{project_name}} עבר לשלב הפיתוח',
   '<div dir="rtl"><h2>שלום {{client_name}},</h2><p>פרויקט <strong>{{project_name}}</strong> עבר לשלב הפיתוח!</p><p>מנהל הפרויקט <strong>{{pm_name}}</strong> ישלח אליך שאלון לקוח בקרוב.</p><p>צפי סיום: <strong>{{estimated_end}}</strong></p><a href="{{portal_url}}" style="background:#2563eb;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block;margin-top:16px;">צפו בפורטל</a></div>',
   'פרויקט {{project_name}} עבר לשלב: התחלת פיתוח',
   '["הגדרת סביבת פיתוח", "שאלון לקוח", "תכנון ארכיטקטורה"]'),

  (4, 'פיתוח', '💻', 'מפתח/ת',
   NULL, NULL,
   'פרויקט {{project_name}} עבר לשלב: פיתוח',
   '["פיתוח עמודים", "אינטגרציות", "בדיקות ראשוניות"]'),

  (5, 'בדיקות QA', '🧪', 'צוות QA',
   NULL, NULL,
   'פרויקט {{project_name}} עבר לשלב: בדיקות QA',
   '["בדיקות פונקציונליות", "בדיקות מובייל", "בדיקות ביצועים"]'),

  (6, 'בדיקת עיצוב', '🔍', 'מעצב/ת',
   NULL, NULL,
   'פרויקט {{project_name}} עבר לשלב: בדיקת עיצוב',
   '["בדיקת פיקסל-פרפקט", "עדכוני CSS", "אישור סופי"]'),

  (7, 'בדיקה סופית', '✅', 'PM',
   NULL, NULL,
   'פרויקט {{project_name}} עבר לשלב: בדיקה סופית',
   '["בדיקת PM", "אישור לקוח פנימי", "הכנה לעלייה לאוויר"]'),

  (8, 'הדרכה', '🎓', 'PM / צוות',
   'האתר {{project_name}} מוכן! נקבע הדרכה',
   '<div dir="rtl"><h2>שלום {{client_name}},</h2><p>האתר <strong>{{project_name}}</strong> מוכן לחלוטין!</p><p>אנחנו רוצים לקבוע איתך הדרכה לפני העלייה לאוויר.</p><p>נא צרו קשר עם <strong>{{pm_name}}</strong> לתיאום.</p><a href="{{portal_url}}" style="background:#2563eb;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block;margin-top:16px;">צפו בפורטל</a></div>',
   'פרויקט {{project_name}} עבר לשלב: הדרכה',
   '["הדרכת לקוח", "מסירת גישות", "תיעוד"]'),

  (9, 'עלייה לאוויר', '🚀', 'PM',
   'האתר {{project_name}} עלה לאוויר! 🎉',
   '<div dir="rtl"><h2>מזל טוב {{client_name}}!</h2><p>האתר <strong>{{project_name}}</strong> עלה לאוויר בהצלחה!</p><p>להלן רשימת צ''קליסט ליום הראשון:</p><ul><li>בדקו שהדומיין פעיל</li><li>בדקו שהמייל תקין</li><li>בדקו הזמנת ניסיון</li></ul><a href="{{portal_url}}" style="background:#2563eb;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block;margin-top:16px;">צפו בפורטל</a></div>',
   '🚀 פרויקט {{project_name}} עלה לאוויר!',
   '["DNS propagation", "בדיקת SSL", "בדיקת תשלום", "גוגל אנליטיקס"]');

-- ─── Triggers: updated_at ─────────────────────────────────────────────────────

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

create trigger work_journal_entries_updated_at
  before update on public.work_journal_entries
  for each row execute function public.set_updated_at();

create trigger project_launch_approvals_updated_at
  before update on public.project_launch_approvals
  for each row execute function public.set_updated_at();

-- ─── Row Level Security ───────────────────────────────────────────────────────

alter table public.clients        enable row level security;
alter table public.projects       enable row level security;
alter table public.updates        enable row level security;
alter table public.work_journal_entries enable row level security;
alter table public.project_stage_history enable row level security;
alter table public.project_launch_approvals enable row level security;
alter table public.client_tasks   enable row level security;
alter table public.email_templates enable row level security;
alter table public.faq_categories enable row level security;
alter table public.faq_items enable row level security;
alter table public.stage_definitions enable row level security;

-- stage_definitions: readable by all authenticated users
create policy "stage_definitions_read" on public.stage_definitions
  for select to authenticated using (true);

-- clients: a user can only read their own record
create policy "clients_own_record" on public.clients
  for select using (auth.uid() = auth_user_id);

-- Admin service role bypass (handled by service role key in API routes)
-- The following policies allow clients to read their own data

create policy "projects_client_select" on public.projects
  for select using (
    client_id in (
      select id from public.clients where auth_user_id = auth.uid()
    )
  );

create policy "updates_client_select" on public.updates
  for select using (
    project_id in (
      select p.id from public.projects p
      join public.clients c on c.id = p.client_id
      where c.auth_user_id = auth.uid()
    )
  );

create policy "client_tasks_client_select" on public.client_tasks
  for select using (
    project_id in (
      select p.id from public.projects p
      join public.clients c on c.id = p.client_id
      where c.auth_user_id = auth.uid()
    )
  );

-- Clients can update is_completed on their own tasks
create policy "client_tasks_client_update" on public.client_tasks
  for update using (
    project_id in (
      select p.id from public.projects p
      join public.clients c on c.id = p.client_id
      where c.auth_user_id = auth.uid()
    )
  )
  with check (
    project_id in (
      select p.id from public.projects p
      join public.clients c on c.id = p.client_id
      where c.auth_user_id = auth.uid()
    )
  );
