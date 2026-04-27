import { NextResponse } from 'next/server'
import { submitLaunchApproval } from '@/lib/project-workflows'

function htmlPage(title: string, body: string) {
  return `<!DOCTYPE html>
  <html lang="he" dir="rtl">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>${title}</title>
      <style>
        body { font-family: Arial, sans-serif; background: #f8fafc; margin: 0; padding: 32px 16px; color: #0f172a; }
        .card { max-width: 640px; margin: 0 auto; background: white; border: 1px solid #e2e8f0; border-radius: 24px; padding: 32px; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06); }
        h1 { margin: 0 0 12px; font-size: 28px; }
        p { line-height: 1.8; font-size: 15px; color: #475569; }
        a { color: #2563eb; }
      </style>
    </head>
    <body>
      <div class="card">
        <h1>${title}</h1>
        ${body}
      </div>
    </body>
  </html>`
}

export async function POST(
  request: Request,
  { params }: { params: { token: string } }
) {
  const formData = await request.formData()
  const fullName = (formData.get('full_name') as string | null)?.trim() ?? ''
  const approved = formData.get('approved') === 'yes'

  const result = await submitLaunchApproval(params.token, fullName, approved)
  if (result.error) {
    return new NextResponse(
      htmlPage('לא ניתן להשלים את האישור', `<p>${result.error}</p><p><a href="/launch-approval/${params.token}">חזרה לטופס</a></p>`),
      {
        status: 400,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }
    )
  }

  return new NextResponse(
    htmlPage('האישור התקבל בהצלחה', `<p>תודה ${fullName}, האישור נשמר במערכת ונשלח לצוות MATAT.</p>`),
    {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }
  )
}
