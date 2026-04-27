import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { applyFooterContact, applyContactPage, syncContactPolicyLinks, updateShopifyPolicy, upsertShopifyPageByHandle } from '@/lib/shopify'
import { requireAdminResponse } from '@/lib/auth'

interface AutomationPayload {
  source?: string
  project_id?: string
  item_id?: string
  item_text?: string
  automation_key?: string
  content?: string
}

const SUPPORTED_KEYS = new Set([
  'apply_terms_page',
  'apply_privacy_page',
  'apply_accessibility_page',
  'apply_footer_contact',
  'apply_contact_page',
])

function getAutomationTarget(automationKey: string) {
  switch (automationKey) {
    case 'apply_terms_page':
      return { handle: 'terms-and-conditions', title: 'תקנון' }
    case 'apply_privacy_page':
      return { handle: 'privacy-policy', title: 'מדיניות פרטיות' }
    case 'apply_accessibility_page':
      return { handle: 'accessibility', title: 'הצהרת נגישות' }
    default:
      return null
  }
}

export async function POST(request: Request) {
  const authErr = await requireAdminResponse()
  if (authErr) return authErr

  try {
    const payload = (await request.json()) as AutomationPayload

    if (!payload.project_id || !payload.item_id || !payload.automation_key) {
      return NextResponse.json(
        { ok: false, error: 'Missing required fields' },
        { status: 400 }
      )
    }

    if (!SUPPORTED_KEYS.has(payload.automation_key)) {
      return NextResponse.json(
        { ok: false, error: `Unsupported automation key: ${payload.automation_key}` },
        { status: 400 }
      )
    }

    if (!payload.content?.trim()) {
      return NextResponse.json(
        { ok: false, error: 'Missing content' },
        { status: 400 }
      )
    }

    const target = getAutomationTarget(payload.automation_key)
    if (!target) {
      return NextResponse.json(
        { ok: false, error: `No target mapping for ${payload.automation_key}` },
        { status: 400 }
      )
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = createAdminClient() as any
    const { data: projectRaw } = await admin
      .from('projects')
      .select('shopify_store_domain, shopify_admin_access_token')
      .eq('id', payload.project_id)
      .maybeSingle()

    const project = projectRaw as {
      shopify_store_domain: string | null
      shopify_admin_access_token: string | null
    } | null

    if (!project?.shopify_store_domain?.trim() || !project?.shopify_admin_access_token?.trim()) {
      return NextResponse.json(
        { ok: false, error: 'חסרות הגדרות Shopify בפרויקט (דומיין / Admin Token)' },
        { status: 400 }
      )
    }

    const shopifyConfig = {
      domain: project.shopify_store_domain,
      accessToken: project.shopify_admin_access_token,
      apiVersion: process.env.SHOPIFY_API_VERSION ?? '2024-10',
    }

    let policyUpdated = false
    let action: string | undefined

    if (payload.automation_key === 'apply_footer_contact') {
      const result = await applyFooterContact({ content: payload.content, config: shopifyConfig })
      if (result.error) return NextResponse.json({ ok: false, error: result.error }, { status: 400 })
      action = 'updated'
    } else if (payload.automation_key === 'apply_contact_page') {
      const result = await applyContactPage({ content: payload.content, config: shopifyConfig })
      if (result.error) return NextResponse.json({ ok: false, error: result.error }, { status: 400 })
      action = 'updated'
    } else {
      const pageResult = await upsertShopifyPageByHandle({
        handle: target.handle,
        title: target.title,
        content: payload.content,
        config: shopifyConfig,
      })
      if (pageResult.error) {
        return NextResponse.json(
          { ok: false, error: pageResult.error },
          { status: 400 }
        )
      }
      action = pageResult.action

      if (payload.automation_key === 'apply_terms_page') {
        const policyResult = await updateShopifyPolicy({
          policyKey: 'terms_of_service',
          content: payload.content,
          config: shopifyConfig,
        })
        policyUpdated = !policyResult.error
        await syncContactPolicyLinks(shopifyConfig)
      } else if (payload.automation_key === 'apply_privacy_page') {
        const policyResult = await updateShopifyPolicy({
          policyKey: 'privacy_policy',
          content: payload.content,
          config: shopifyConfig,
        })
        policyUpdated = !policyResult.error
        await syncContactPolicyLinks(shopifyConfig)
      }
    }

    return NextResponse.json({
      ok: true,
      message: 'Shopify automation completed',
      received: {
        project_id: payload.project_id,
        item_id: payload.item_id,
        content_length: payload.content?.length ?? 0,
      },
      shopify: {
        policy_updated: policyUpdated,
        handle: target.handle,
        action,
      },
    })
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Invalid request body',
      },
      { status: 400 }
    )
  }
}
