import { randomUUID } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { getAppUrl, renderEmailLayout, sendEmail, sendTemplateByTrigger } from '@/lib/email'
import { getStageName, resolveStageResponsibleWorker } from '@/lib/project-stages'
import type { Project } from '@/types/database'

type ProjectStageContext = Pick<
  Project,
  'id' | 'client_id' | 'name' | 'pm_name' | 'designer_name' | 'developer_name' | 'estimated_end'
>

type ClientContact = {
  email: string
  name: string
}

export async function recordProjectStageTransition(
  project: ProjectStageContext,
  fromStage: number | null,
  toStage: number,
  changedAt?: string
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any
  await admin.from('project_stage_history').insert({
    project_id: project.id,
    from_stage: fromStage,
    to_stage: toStage,
    responsible_worker: resolveStageResponsibleWorker(project, toStage),
    changed_at: changedAt ?? new Date().toISOString(),
  })
}

async function sendLaunchApprovalEmail(project: ProjectStageContext, client: ClientContact) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any
  const token = randomUUID().replace(/-/g, '')
  const appUrl = await getAppUrl()

  await admin
    .from('project_launch_approvals')
    .upsert(
      {
        project_id: project.id,
        request_token: token,
        email_sent_at: new Date().toISOString(),
        approved: false,
        approved_at: null,
        full_name: null,
      },
      { onConflict: 'project_id' }
    )

  const approvalUrl = `${appUrl}/launch-approval/${token}`
  const formActionUrl = `${appUrl}/api/launch-approval/${token}`

  const html = renderEmailLayout(`
    <div dir="rtl" style="text-align:right;">
      <h1 style="font-size:24px;color:#111827;margin:0 0 12px;">האתר עלה לאוויר</h1>
      <p style="font-size:15px;line-height:1.8;color:#374151;margin:0 0 16px;">
        שלום ${client.name}, האתר <strong>${project.name}</strong> עלה לאוויר בהצלחה. נשמח לקבל ממך אישור קצר שהכול נראה תקין מבחינתך.
      </p>
      <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;padding:20px;margin:20px 0;">
        <p style="font-size:15px;font-weight:700;color:#111827;margin:0 0 12px;">טופס אישור עלייה לאוויר</p>
        <form action="${formActionUrl}" method="POST">
          <label style="display:block;font-size:14px;color:#374151;margin-bottom:8px;">שם מלא</label>
          <input name="full_name" type="text" required style="width:100%;padding:12px;border:1px solid #d1d5db;border-radius:8px;margin-bottom:12px;box-sizing:border-box;" />
          <label style="display:flex;align-items:center;gap:8px;font-size:14px;color:#374151;margin-bottom:16px;">
            <input name="approved" type="checkbox" value="yes" required />
            אני מאשר/ת שהאתר עלה לאוויר ונראה תקין
          </label>
          <button type="submit" style="background:#2563eb;color:#fff;border:none;border-radius:8px;padding:12px 20px;font-size:15px;font-weight:700;cursor:pointer;">
            שליחת אישור
          </button>
        </form>
      </div>
      <p style="font-size:13px;line-height:1.8;color:#6b7280;margin:0 0 12px;">
        אם הטופס לא נפתח מתוך תוכנת המייל, אפשר לאשר דרך הקישור הבא:
      </p>
      <p style="margin:0 0 8px;">
        <a href="${approvalUrl}" style="color:#2563eb;">${approvalUrl}</a>
      </p>
    </div>
  `)

  return sendEmail({
    to: client.email,
    subject: `אישור עלייה לאוויר — ${project.name}`,
    html,
  })
}

export async function sendProjectStageNotification(project: ProjectStageContext, stage: number) {
  const admin = createAdminClient()
  const appUrl = await getAppUrl()
  const { data: clientRaw } = await admin
    .from('clients')
    .select('email, name')
    .eq('id', project.client_id)
    .maybeSingle()
  const client = clientRaw as ClientContact | null
  if (!client) return

  if (stage === 8) {
    await sendLaunchApprovalEmail(project, client)
    return
  }

  const stageName = getStageName(stage)
  const sent = await sendTemplateByTrigger(`stage_${stage}`, client.email, {
    client_name: client.name,
    project_name: project.name,
    pm_name: project.pm_name,
    designer_name: project.designer_name,
    estimated_end: project.estimated_end,
    portal_url: appUrl,
    stage_name: stageName,
  })

  if (!sent) {
    const html = renderEmailLayout(`
      <div dir="rtl" style="text-align:right;">
        <h1 style="font-size:22px;color:#111827;margin:0 0 12px;">עדכון פרויקט — ${project.name}</h1>
        <p style="font-size:15px;line-height:1.8;color:#374151;margin:0 0 16px;">
          שלום ${client.name},<br/>
          הפרויקט <strong>${project.name}</strong> עבר לשלב <strong>${stageName}</strong>.
        </p>
        <a href="${appUrl}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;padding:12px 24px;font-size:15px;font-weight:700;">
          צפייה בפורטל
        </a>
      </div>
    `)
    await sendEmail({
      to: client.email,
      subject: `עדכון פרויקט — ${project.name} עבר לשלב ${stageName}`,
      html,
    })
  }
}

export async function submitLaunchApproval(token: string, fullName: string, approved: boolean) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any
  const { data: approvalRaw } = await admin
    .from('project_launch_approvals')
    .select('id, project_id, approved')
    .eq('request_token', token)
    .maybeSingle()

  const approval = approvalRaw as { id: string; project_id: string; approved: boolean } | null
  if (!approval) {
    return { error: 'הקישור לאישור אינו תקין או שפג תוקפו.' }
  }

  if (!approved) {
    return { error: 'יש לסמן את תיבת האישור כדי להמשיך.' }
  }

  const approvedAt = new Date().toISOString()
  const { error } = await admin
    .from('project_launch_approvals')
    .update({
      full_name: fullName.trim(),
      approved: true,
      approved_at: approvedAt,
    })
    .eq('id', approval.id)

  if (error) {
    return { error: 'שמירת האישור נכשלה. נסו שוב בעוד רגע.' }
  }

  return { projectId: approval.project_id, approvedAt }
}
