# MATAT Client Portal — Project Brief

## Overview

Build a **client-facing portal** for MATAT, a Shopify e-commerce agency.
MATAT manages ~30 concurrent projects. The portal lets clients see their project status, pending tasks, and timeline — without accessing the internal project management tool (ClickUp).

The internal team continues working in **ClickUp** (each client = a Space). The portal syncs via **ClickUp API** and sends automated updates via **Gmail API** and **Microsoft Teams webhooks**.

---

## Tech Stack

| Layer | Tool | Why |
|-------|------|-----|
| Framework | **Next.js 14** (App Router) | Full-stack, fast, easy deploy |
| Database | **Supabase** (PostgreSQL) | Free tier, built-in auth, realtime |
| Auth | **Supabase Auth** | Email/password login for clients |
| Email | **Resend** | Simple API, free 3K emails/month |
| Hosting | **Vercel** | Free, auto-deploy from Git |
| Styling | **Tailwind CSS** | Fast UI development |
| Language | **TypeScript** | Type safety |

---

## Database Schema (Supabase)

### Table: `projects`
| Column | Type | Description |
|--------|------|-------------|
| id | uuid PK | Auto-generated |
| client_id | uuid FK → clients | Link to client |
| name | text | Project name (e.g., "חנות אופנה") |
| client_name | text | Business name |
| current_stage | int (1-9) | Current stage number |
| progress_percent | int (0-100) | Overall progress |
| start_date | date | Project start |
| estimated_end | date | Estimated completion |
| clickup_space_id | text | ClickUp Space ID for sync |
| pm_name | text | Project manager name |
| designer_name | text | Designer name |
| developer_name | text | Developer name |
| status | text | active / completed / on_hold |
| created_at | timestamptz | Auto |
| updated_at | timestamptz | Auto |

### Table: `clients`
| Column | Type | Description |
|--------|------|-------------|
| id | uuid PK | Auto-generated |
| email | text UNIQUE | Login email |
| name | text | Client contact name |
| company_name | text | Business name |
| phone | text | Phone number |
| auth_user_id | uuid | Supabase Auth user ID |
| created_at | timestamptz | Auto |

### Table: `updates`
| Column | Type | Description |
|--------|------|-------------|
| id | uuid PK | Auto-generated |
| project_id | uuid FK → projects | Link to project |
| type | text | status / milestone / action / reminder |
| message | text | Update text (Hebrew) |
| created_at | timestamptz | Auto |

### Table: `client_tasks`
| Column | Type | Description |
|--------|------|-------------|
| id | uuid PK | Auto-generated |
| project_id | uuid FK → projects | Link to project |
| title | text | Task description |
| is_urgent | boolean | Blocks project? |
| due_date | date | Deadline |
| is_completed | boolean | Done? |
| completed_at | timestamptz | When completed |
| created_at | timestamptz | Auto |

### Table: `stage_definitions`
| Column | Type | Description |
|--------|------|-------------|
| stage_number | int PK (1-9) | Stage ID |
| name | text | Stage name (Hebrew) |
| icon | text | Emoji icon |
| owner | text | Who owns this stage |
| email_template_subject | text | Email subject for this stage |
| email_template_body | text | Email HTML body for this stage |
| teams_message_template | text | Teams notification text |
| checklist_items | jsonb | Array of checklist items |

### Row Level Security (RLS)
- Clients can only SELECT their own projects, updates, and tasks
- Policy: `auth.uid() = clients.auth_user_id` joined through projects
- Admin users (MATAT team) can SELECT/INSERT/UPDATE all

---

## The 9 Project Stages

| # | Name | Owner | Client Email Trigger |
|---|------|-------|---------------------|
| 1 | קליטת פרויקט | מנכ"ל | ברוכים הבאים + מה הצעדים הבאים |
| 2 | עיצוב | מעצב/ת | הפרויקט עבר לעיצוב, המעצב/ת ייצרו קשר |
| 3 | התחלת פיתוח | PM | הפרויקט עבר לפיתוח + שאלון לקוח + צפי סיום |
| 4 | פיתוח | מפתח/ת | עדכון שבועי אוטומטי על התקדמות |
| 5 | בדיקות QA | צוות QA | (no client email — internal stage) |
| 6 | בדיקת עיצוב | מעצב/ת | (no client email — internal stage) |
| 7 | בדיקה סופית | PM | (no client email — internal stage) |
| 8 | הדרכה | PM / צוות | האתר מוכן! הנה הגישה, נקבע הדרכה |
| 9 | עלייה לאוויר | PM | האתר באוויר! צ'קליסט ליום הראשון |

---

## Pages & Routes

### Client Portal (requires auth)

**`/login`** — Email + password login page. Hebrew UI. Clean, professional.

**`/dashboard`** — Main client view:
- Project name, business name, current stage badge
- Progress bar (0-100%)
- Stage timeline (9 circles, filled/active/future)
- Team members (PM, designer, developer)
- "What's happening now" — latest update
- "Next stage" preview
- Alert banner if urgent tasks are pending

**`/tasks`** — Pending client tasks:
- Task title, due date, urgency indicator
- Checkbox to mark complete (updates DB)
- Visual indicator for overdue tasks

**`/updates`** — Update log / timeline:
- Chronological list of all updates
- Icons by type (status, milestone, action)
- Date for each entry

### Admin Panel (`/admin` — protected, MATAT team only)

**`/admin/projects`** — All projects list:
- Table: project name, client, stage, progress, PM, last update
- Filter by stage, PM, status
- Search by client name
- Click to edit project details

**`/admin/projects/[id]`** — Single project management:
- Edit stage (dropdown 1-9) — triggers email + Teams + update log
- Edit progress percentage
- Add/edit client tasks
- Add manual update
- View client task completion status
- Quick actions: "Send reminder", "Add update"

**`/admin/clients`** — Client management:
- Add new client (creates Supabase Auth user + sends invite email)
- Edit client details
- View all client projects

---

## API Routes

### `/api/webhooks/clickup` (POST)
- Receives ClickUp webhook when task status changes
- Maps ClickUp status → portal stage (1-9)
- Updates `projects.current_stage` in Supabase
- Creates entry in `updates` table
- Triggers email to client (if stage has email template)
- Sends Teams notification

### `/api/projects/[id]/stage` (PATCH)
- Admin manually changes stage
- Same side effects as webhook (email, Teams, update log)

### `/api/projects/[id]/tasks` (POST, PATCH)
- Create or update client tasks
- If marked urgent, triggers email reminder to client

### `/api/tasks/[id]/complete` (PATCH)
- Client marks task complete
- Sends Teams notification to PM

### `/api/cron/reminders` (GET — Vercel Cron)
- Runs daily at 9:00 AM Israel time
- Finds overdue client tasks
- Sends reminder email to client
- Sends Teams alert to PM

### `/api/cron/weekly-update` (GET — Vercel Cron)
- Runs every Sunday at 9:00 AM
- For each active project: sends summary email to client

---

## Email Templates (Hebrew, RTL)

All emails should:
- Be RTL (`dir="rtl"`)
- Use clean, professional HTML design
- Include MATAT logo/branding placeholder
- Include project name in subject
- Have a "צפו בפורטל" button linking to the portal

### Stage transition emails
Each stage has a pre-defined template. Key variables:
- `{{client_name}}` — Client contact name
- `{{project_name}}` — Project name
- `{{pm_name}}` — PM name
- `{{estimated_end}}` — Estimated completion date
- `{{portal_url}}` — Link to client portal
- `{{stage_name}}` — Current stage name

### Reminder email
Subject: `תזכורת: משימות ממתינות בפרויקט {{project_name}}`
Body: list of overdue tasks with due dates

### Weekly update email
Subject: `עדכון שבועי: {{project_name}}`
Body: current stage, progress %, what happened this week, what's next

---

## Microsoft Teams Integration

Use **Incoming Webhooks** (simplest setup):
- POST to webhook URL with Adaptive Card JSON
- One webhook per Teams channel

### Notifications to send:
1. **New project**: "פרויקט חדש: [name] — לקוח: [client]"
2. **Stage change**: "פרויקט [name] עבר לשלב: [stage]"
3. **Client completed task**: "הלקוח [client] השלים: [task]"
4. **Overdue task alert**: "⚠️ משימה באיחור: [task] — פרויקט [name]"
5. **Project launched**: "🚀 פרויקט [name] עלה לאוויר!"

---

## ClickUp Integration

### Sync Strategy
- **One-way sync**: ClickUp → Portal (ClickUp is source of truth)
- **Webhook**: ClickUp fires webhook on status change
- **Mapping**: Map ClickUp statuses to portal stages 1-9
- Store `clickup_space_id` on each project for linking

### Setup Required
1. Create ClickUp API token
2. Set up webhook in ClickUp: `https://[domain]/api/webhooks/clickup`
3. Map ClickUp list statuses to portal stages
4. Store API token in environment variables

---

## Environment Variables

```
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# ClickUp
CLICKUP_API_TOKEN=
CLICKUP_WEBHOOK_SECRET=

# Resend (Email)
RESEND_API_KEY=
EMAIL_FROM=noreply@matat.co.il

# Microsoft Teams
TEAMS_WEBHOOK_URL=

# App
NEXT_PUBLIC_APP_URL=https://portal.matat.co.il
```

---

## Design Guidelines

- **Direction**: RTL (Hebrew)
- **Font**: System font stack (no custom fonts needed)
- **Colors**: Professional, clean — use Tailwind defaults. Primary = blue-600, Success = green-600, Warning = amber-500, Danger = red-600
- **Style**: Minimal, lots of whitespace, thin borders, subtle shadows
- **Mobile**: Must be fully responsive — clients will check on phone
- **Dark mode**: Not required for V1

---

## Build Order (suggested)

1. **Database**: Set up Supabase project, create tables, enable RLS
2. **Auth**: Login page + Supabase Auth integration
3. **Client dashboard**: Main portal pages (dashboard, tasks, updates)
4. **Admin panel**: Project management + client management
5. **Stage change flow**: When admin changes stage → update DB + create update entry
6. **Email integration**: Connect Resend, build templates, trigger on stage change
7. **Teams integration**: Webhook notifications
8. **ClickUp sync**: Webhook endpoint + status mapping
9. **Cron jobs**: Daily reminders + weekly updates
10. **Polish**: Loading states, error handling, empty states, mobile QA

---

## Out of Scope (V1)

- File sharing / uploads
- Chat / messaging between client and team
- Payment tracking
- Multi-language support
- Client self-registration
- Analytics / reporting dashboard
