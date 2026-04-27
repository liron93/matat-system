import { parseFooterContactPayload, parseContactPagePayload } from '@/lib/checklist-utils'

// ─── Theme types ──────────────────────────────────────────────────────────────

export interface ShopifyTheme {
  id: number
  name: string
  role: 'main' | 'unpublished' | 'demo'
}

export interface ShopifyThemeAsset {
  key: string
  value?: string
  attachment?: string // base64
  content_type?: string
}

// Section types in templates/index.json
export interface ShopifySectionBlock {
  type: string
  settings: Record<string, unknown>
}

export interface ShopifyTemplateSection {
  type: string
  settings: Record<string, unknown>
  blocks?: Record<string, ShopifySectionBlock>
  block_order?: string[]
}

export interface ShopifyTemplate {
  sections: Record<string, ShopifyTemplateSection>
  order: string[]
}

interface ShopifySettingsData {
  current?: {
    sections?: Record<
      string,
      {
        type?: string
        settings?: Record<string, unknown>
        blocks?: Record<string, { type?: string; settings?: Record<string, unknown> }>
      }
    >
  }
}

// ─── Page types ───────────────────────────────────────────────────────────────

interface ShopifyPage {
  id: number
  handle: string
  title: string
  body_html: string
}

interface ShopifyConfigOverride {
  domain?: string | null
  accessToken?: string | null
  apiVersion?: string | null
}

function getShopifyConfig(override?: ShopifyConfigOverride) {
  const domainRaw = (override?.domain ?? process.env.SHOPIFY_STORE_DOMAIN)?.trim()
  const accessToken = (override?.accessToken ?? process.env.SHOPIFY_ADMIN_ACCESS_TOKEN)?.trim()
  const apiVersion = (override?.apiVersion ?? process.env.SHOPIFY_API_VERSION)?.trim() || '2024-10'

  if (!domainRaw) {
    return { error: 'SHOPIFY_STORE_DOMAIN לא מוגדר' as const }
  }
  if (!accessToken) {
    return { error: 'SHOPIFY_ADMIN_ACCESS_TOKEN לא מוגדר' as const }
  }

  const domain = domainRaw
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '')

  return { domain, accessToken, apiVersion }
}

function textToHtml(text: string) {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

  const paragraphs = escaped
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${block.replace(/\n/g, '<br/>')}</p>`)

  return paragraphs.join('\n')
}

async function shopifyRequest<T>(
  path: string,
  init?: RequestInit,
  configOverride?: ShopifyConfigOverride
): Promise<{ data?: T; error?: string }> {
  const config = getShopifyConfig(configOverride)
  if ('error' in config) return { error: config.error }

  const url = `https://${config.domain}/admin/api/${config.apiVersion}${path}`
  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': config.accessToken,
        ...(init?.headers ?? {}),
      },
    })

    if (!response.ok) {
      const details = await response.text()
      return { error: `Shopify API ${response.status}: ${details}` }
    }

    const json = (await response.json()) as T
    return { data: json }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Shopify request failed',
    }
  }
}

async function shopifyGraphqlRequest<T>(
  query: string,
  variables: Record<string, unknown>,
  configOverride?: ShopifyConfigOverride
): Promise<{ data?: T; error?: string }> {
  const result = await shopifyRequest<{ data?: T; errors?: Array<{ message?: string }> }>(
    '/graphql.json',
    {
      method: 'POST',
      body: JSON.stringify({ query, variables }),
    },
    configOverride
  )

  if (result.error) return { error: result.error }
  const payload = result.data
  if (!payload) return { error: 'תגובה ריקה מ-Shopify GraphQL' }

  if (payload.errors?.length) {
    const message = payload.errors.map((e) => e.message).filter(Boolean).join('; ')
    return { error: message || 'GraphQL error' }
  }

  if (!payload.data) return { error: 'לא התקבל data מ-Shopify GraphQL' }
  return { data: payload.data }
}

/**
 * Update a Shopify store policy (Settings > Policies).
 * policyKey: 'refund_policy' | 'privacy_policy' | 'terms_of_service' | 'shipping_policy'
 */
export async function updateShopifyPolicy(params: {
  policyKey: 'refund_policy' | 'privacy_policy' | 'terms_of_service' | 'shipping_policy'
  content: string
  config?: ShopifyConfigOverride
}): Promise<{ error?: string }> {
  if (!params.content.trim()) return { error: 'תוכן מדיניות חסר' }
  const bodyHtml = textToHtml(params.content)

  const policyTypeMap: Record<
    'refund_policy' | 'privacy_policy' | 'terms_of_service' | 'shipping_policy',
    'REFUND_POLICY' | 'PRIVACY_POLICY' | 'TERMS_OF_SERVICE' | 'SHIPPING_POLICY'
  > = {
    refund_policy: 'REFUND_POLICY',
    privacy_policy: 'PRIVACY_POLICY',
    terms_of_service: 'TERMS_OF_SERVICE',
    shipping_policy: 'SHIPPING_POLICY',
  }

  const mutation = `
    mutation ShopPolicyUpdate($shopPolicy: ShopPolicyInput!) {
      shopPolicyUpdate(shopPolicy: $shopPolicy) {
        shopPolicy { id type }
        userErrors { field message }
      }
    }
  `

  type GqlResult = {
    shopPolicyUpdate?: {
      userErrors?: Array<{ field?: string[]; message?: string }>
    }
  }

  const gql = await shopifyGraphqlRequest<GqlResult>(
    mutation,
    {
      shopPolicy: {
        type: policyTypeMap[params.policyKey],
        body: bodyHtml,
      },
    },
    params.config
  )
  if (gql.error) return { error: gql.error }

  const userErrors = gql.data?.shopPolicyUpdate?.userErrors ?? []
  if (userErrors.length) {
    const message = userErrors
      .map((e) => e.message)
      .filter(Boolean)
      .join('; ')
    if (message) {
      return {
        error: `${message} (ודא של־Admin Token יש הרשאת write_legal_policies)`,
      }
    }
    return { error: 'Shopify policy update failed' }
  }

  return {}
}

/**
 * Apply footer contact info: phone, whatsapp, address, social links.
 * Updates footer-group, header-group, settings_data and index template.
 */
export async function applyFooterContact(params: {
  content: string
  config?: ShopifyConfigOverride
}): Promise<{ error?: string; actions?: string[] }> {
  if (!params.content.trim()) return { error: 'תוכן פרטי תקשורת פוטר חסר' }

  const parsed = parseFooterContactPayload(params.content)
  if (!parsed) return { error: 'פורמט תוכן פוטר לא תקין' }

  const contact: ContactSyncData = {
    phone: parsed.phone || parsed.whatsapp,
    whatsapp: parsed.whatsapp,
    email: '',
    instagram: parsed.instagram_link,
    instagram_name: parsed.instagram_name,
    facebook: parsed.facebook_link,
    facebook_name: parsed.facebook_name,
    tiktok: parsed.tiktok_link,
    tiktok_name: parsed.tiktok_name,
    address: parsed.address,
    address_link: parsed.address_link,
  }

  const actions: string[] = []

  const settingsResult = await syncContactSettingsData({ contact, config: params.config })
  const indexResult = await syncContactTemplateSettings({
    contact,
    config: params.config,
    templateKeys: ['templates/index.json'],
  })

  if (settingsResult.error && indexResult.error) {
    actions.push(`עדכון פוטר נכשל: settings_data=${settingsResult.error}; index=${indexResult.error}`)
  } else if (settingsResult.updated || indexResult.updated) {
    actions.push('עודכנו פרטי קשר בפוטר')
  } else {
    actions.push('לא נמצאו שדות פוטר תואמים לעדכון אוטומטי')
  }

  return { actions }
}

/**
 * Apply contact page info: phone, email, social name+link pairs.
 * Updates the contact page template settings.
 */
export async function applyContactPage(params: {
  content: string
  config?: ShopifyConfigOverride
}): Promise<{ error?: string; actions?: string[] }> {
  if (!params.content.trim()) return { error: 'תוכן פרטי עמוד צור קשר חסר' }

  const parsed = parseContactPagePayload(params.content)
  if (!parsed) return { error: 'פורמט תוכן עמוד צור קשר לא תקין' }

  const contact: ContactSyncData = {
    phone: parsed.phone,
    whatsapp: '',
    email: parsed.email,
    instagram: parsed.instagram_link,
    instagram_name: parsed.instagram_name,
    facebook: parsed.facebook_link,
    facebook_name: parsed.facebook_name,
    tiktok: '',
    tiktok_name: '',
    address: '',
    address_link: '',
  }

  const actions: string[] = []

  const syncResult = await syncContactTemplateSettings({
    contact,
    config: params.config,
    templateKeys: ['templates/page.contact.json', 'templates/contact.json'],
  })

  if (syncResult.error) {
    actions.push(`עדכון template צור קשר נכשל: ${syncResult.error}`)
  } else if (syncResult.updated) {
    actions.push('template צור קשר עודכן')
  } else {
    actions.push('לא נמצאו שדות תואמים בעמוד צור קשר')
  }

  return { actions }
}

// ─── Theme helpers ────────────────────────────────────────────────────────────

export async function getMainTheme(
  config?: ShopifyConfigOverride
): Promise<{ theme?: ShopifyTheme; error?: string }> {
  const result = await shopifyRequest<{ themes: ShopifyTheme[] }>(
    '/themes.json',
    { method: 'GET' },
    config
  )
  if (result.error) return { error: result.error }
  const main = result.data?.themes?.find((t) => t.role === 'main')
  if (!main) return { error: 'לא נמצאה תבנית ראשית פעילה ב-Shopify' }
  return { theme: main }
}

export async function getThemeAsset(
  themeId: number,
  assetKey: string,
  config?: ShopifyConfigOverride
): Promise<{ asset?: ShopifyThemeAsset; error?: string }> {
  const result = await shopifyRequest<{ asset: ShopifyThemeAsset }>(
    `/themes/${themeId}/assets.json?asset[key]=${encodeURIComponent(assetKey)}`,
    { method: 'GET' },
    config
  )
  if (result.error) return { error: result.error }
  return { asset: result.data?.asset }
}

export async function listThemeAssets(
  themeId: number,
  config?: ShopifyConfigOverride
): Promise<{ assets?: { key: string }[]; error?: string }> {
  const result = await shopifyRequest<{ assets: { key: string }[] }>(
    `/themes/${themeId}/assets.json`,
    { method: 'GET' },
    config
  )
  if (result.error) return { error: result.error }
  return { assets: result.data?.assets }
}

export async function updateThemeAsset(
  themeId: number,
  assetKey: string,
  value: string,
  config?: ShopifyConfigOverride
): Promise<{ error?: string }> {
  const result = await shopifyRequest(
    `/themes/${themeId}/assets.json`,
    {
      method: 'PUT',
      body: JSON.stringify({ asset: { key: assetKey, value } }),
    },
    config
  )
  if (result.error) return { error: result.error }
  return {}
}

function normalizeLink(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed
  if (trimmed.startsWith('@')) return `https://instagram.com/${trimmed.slice(1)}`
  return trimmed
}

type ContactSyncData = {
  phone: string
  whatsapp: string
  email: string
  instagram: string
  instagram_name: string
  facebook: string
  facebook_name: string
  tiktok: string
  tiktok_name: string
  address: string
  address_link: string
}

function getContactReplacementByKey(
  key: string,
  currentValue: string,
  contact: ContactSyncData
): string | null {
  const normalized = key.toLowerCase()
  const value = currentValue.trim().toLowerCase()

  if (normalized.includes('whatsapp')) return contact.whatsapp || contact.phone

  const isPhoneKey = normalized.includes('phone') || normalized.includes('tel')
  if (isPhoneKey) return contact.phone

  const isEmailKey = normalized.includes('email') || normalized.includes('mail')
  if (isEmailKey) return contact.email

  const isInstagramKey = normalized.includes('instagram') || normalized.includes('insta')
  if (isInstagramKey) return normalizeLink(contact.instagram)

  const isFacebookKey = normalized.includes('facebook') || normalized.includes('fb')
  if (isFacebookKey) return normalizeLink(contact.facebook)

  const isTikTokKey = normalized.includes('tiktok') || normalized.includes('tik_tok')
  if (isTikTokKey) return normalizeLink(contact.tiktok)

  if (normalized.includes('address') && !normalized.includes('link') && !normalized.includes('url')) return contact.address
  if ((normalized.includes('address') && (normalized.includes('link') || normalized.includes('url'))) ||
      normalized.includes('map_link') || normalized.includes('map_url')) return contact.address_link

  // Fallback: if key is generic but current value looks like contact data, replace it.
  if (value.includes('@') && value.includes('.')) return contact.email
  if (/^\+?[\d\s\-()]{7,}$/.test(value)) return contact.phone
  if (value.includes('instagram.com')) return normalizeLink(contact.instagram)
  if (value.includes('facebook.com')) return normalizeLink(contact.facebook)
  if (value.includes('tiktok.com')) return normalizeLink(contact.tiktok)

  return null
}

function updateSettingsObjectByMap(
  settings: Record<string, unknown> | undefined,
  settingMap: Record<string, string>,
  contact: ContactSyncData
): boolean {
  if (!settings) return false
  let changed = false

  for (const [key, value] of Object.entries(settings)) {
    if (typeof value !== 'string') continue

    const explicit = settingMap[key]
    if (typeof explicit === 'string') {
      if (value !== explicit) {
        settings[key] = explicit
        changed = true
      }
      continue
    }

    const inferred = getContactReplacementByKey(key, value, contact)
    if (inferred !== null && inferred !== value) {
      settings[key] = inferred
      changed = true
    }
  }

  return changed
}

function replaceContactInString(value: string, contact: ContactSyncData): string {
  let next = value

  const emailRegex = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
  const phoneRegex = /(?:\+?\d[\d\s\-()]{6,}\d)/g
  const instagramRegex = /https?:\/\/(?:www\.)?instagram\.com\/[^\s"'<)]+/gi
  const facebookRegex = /https?:\/\/(?:www\.)?facebook\.com\/[^\s"'<)]+/gi
  const instagramPlainRegex = /\b(?:www\.)?instagram\.com\b/gi
  const facebookPlainRegex = /\b(?:www\.)?facebook\.com\b/gi

  if (contact.email.trim()) next = next.replace(emailRegex, contact.email.trim())
  if (contact.phone.trim()) next = next.replace(phoneRegex, contact.phone.trim())
  if (contact.instagram.trim()) next = next.replace(instagramRegex, normalizeLink(contact.instagram))
  if (contact.facebook.trim()) next = next.replace(facebookRegex, normalizeLink(contact.facebook))
  if (contact.instagram.trim()) next = next.replace(instagramPlainRegex, normalizeLink(contact.instagram))
  if (contact.facebook.trim()) next = next.replace(facebookPlainRegex, normalizeLink(contact.facebook))

  return next
}

function updateNestedContactValues(
  value: unknown,
  keyHint: string,
  contact: ContactSyncData
): { value: unknown; changed: boolean } {
  if (typeof value === 'string') {
    const explicit = getContactReplacementByKey(keyHint, value, contact)
    if (explicit !== null && explicit !== value) {
      return { value: explicit, changed: true }
    }

    const replaced = replaceContactInString(value, contact)
    if (replaced !== value) {
      return { value: replaced, changed: true }
    }
    return { value, changed: false }
  }

  if (Array.isArray(value)) {
    let changed = false
    const nextArray = value.map((entry) => {
      const next = updateNestedContactValues(entry, keyHint, contact)
      if (next.changed) changed = true
      return next.value
    })
    return { value: nextArray, changed }
  }

  if (value && typeof value === 'object') {
    let changed = false
    const obj = value as Record<string, unknown>
    const nextObj: Record<string, unknown> = {}

    for (const [nestedKey, nestedValue] of Object.entries(obj)) {
      const next = updateNestedContactValues(nestedValue, nestedKey, contact)
      if (next.changed) changed = true
      nextObj[nestedKey] = next.value
    }

    return { value: nextObj, changed }
  }

  return { value, changed: false }
}

function deepReplaceContactPatterns(
  value: unknown,
  contact: ContactSyncData
): { value: unknown; changed: boolean } {
  if (typeof value === 'string') {
    const replaced = replaceContactInString(value, contact)
    return { value: replaced, changed: replaced !== value }
  }

  if (Array.isArray(value)) {
    let changed = false
    const next = value.map((entry) => {
      const updated = deepReplaceContactPatterns(entry, contact)
      if (updated.changed) changed = true
      return updated.value
    })
    return { value: next, changed }
  }

  if (value && typeof value === 'object') {
    let changed = false
    const input = value as Record<string, unknown>
    const next: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(input)) {
      const updated = deepReplaceContactPatterns(v, contact)
      if (updated.changed) changed = true
      next[k] = updated.value
    }
    return { value: next, changed }
  }

  return { value, changed: false }
}

async function syncContactTemplateSettings(params: {
  contact: ContactSyncData
  config?: ShopifyConfigOverride
  templateKeys?: string[]
}): Promise<{ error?: string; updated?: boolean }> {
  const { theme, error: themeError } = await getMainTheme(params.config)
  if (themeError || !theme) return { error: themeError ?? 'לא נמצאה תבנית Shopify פעילה' }

  const candidates = params.templateKeys ?? ['templates/page.contact.json', 'templates/contact.json']

  const settingMap: Record<string, string> = {
    phone: params.contact.phone,
    contact_phone: params.contact.phone,
    phone_number: params.contact.phone,
    whatsapp: params.contact.whatsapp || params.contact.phone,
    whatsapp_number: params.contact.whatsapp || params.contact.phone,
    email: params.contact.email,
    contact_email: params.contact.email,
    instagram: normalizeLink(params.contact.instagram),
    instagram_link: normalizeLink(params.contact.instagram),
    instagram_url: normalizeLink(params.contact.instagram),
    facebook: normalizeLink(params.contact.facebook),
    facebook_link: normalizeLink(params.contact.facebook),
    facebook_url: normalizeLink(params.contact.facebook),
    tiktok: normalizeLink(params.contact.tiktok),
    tiktok_link: normalizeLink(params.contact.tiktok),
    tiktok_url: normalizeLink(params.contact.tiktok),
    address: params.contact.address,
    store_address: params.contact.address,
    address_link: params.contact.address_link,
    map_link: params.contact.address_link,
    map_url: params.contact.address_link,
    terms_url: '/pages/terms-and-conditions',
    terms_link: '/pages/terms-and-conditions',
    terms_page: '/pages/terms-and-conditions',
    privacy_url: '/pages/privacy-policy',
    privacy_link: '/pages/privacy-policy',
    privacy_page: '/pages/privacy-policy',
  }

  let updatedAny = false
  let foundAnyTemplate = false

  for (const assetKey of candidates) {
    const { asset } = await getThemeAsset(theme.id, assetKey, params.config)
    if (!asset?.value) continue
    foundAnyTemplate = true

    let template: ShopifyTemplate
    try {
      template = JSON.parse(asset.value) as ShopifyTemplate
    } catch {
      continue
    }

    let changed = false
    for (const sectionKey of Object.keys(template.sections ?? {})) {
      const section = template.sections[sectionKey]
      if (!section) continue

      if (updateSettingsObjectByMap(section.settings, settingMap, params.contact)) {
        changed = true
      }

      for (const blockKey of Object.keys(section.blocks ?? {})) {
        const block = section.blocks?.[blockKey]
        if (!block) continue
        if (updateSettingsObjectByMap(block.settings, settingMap, params.contact)) {
          changed = true
        }
      }
    }

    if (!changed) continue

    const updateResult = await updateThemeAsset(
      theme.id,
      assetKey,
      JSON.stringify(template, null, 2),
      params.config
    )
    if (updateResult.error) return { error: updateResult.error }
    updatedAny = true
  }

  if (!foundAnyTemplate) return { error: 'לא נמצא template רלוונטי לעדכון' }
  return { updated: updatedAny }
}

type SectionGroupData = {
  sections: Record<string, {
    type?: string
    settings?: Record<string, unknown>
    blocks?: Record<string, { type?: string; settings?: Record<string, unknown> }>
  }>
  section_groups?: Record<string, unknown>
}

async function syncContactSettingsData(params: {
  contact: ContactSyncData
  config?: ShopifyConfigOverride
}): Promise<{ error?: string; updated?: boolean }> {
  const { theme, error: themeError } = await getMainTheme(params.config)
  if (themeError || !theme) return { error: themeError ?? 'לא נמצאה תבנית Shopify פעילה' }

  const settingMap: Record<string, string> = {
    phone: params.contact.phone,
    contact_phone: params.contact.phone,
    phone_number: params.contact.phone,
    whatsapp: params.contact.whatsapp || params.contact.phone,
    whatsapp_number: params.contact.whatsapp || params.contact.phone,
    email: params.contact.email,
    contact_email: params.contact.email,
    instagram: normalizeLink(params.contact.instagram),
    instagram_link: normalizeLink(params.contact.instagram),
    instagram_url: normalizeLink(params.contact.instagram),
    facebook: normalizeLink(params.contact.facebook),
    facebook_link: normalizeLink(params.contact.facebook),
    facebook_url: normalizeLink(params.contact.facebook),
    tiktok: normalizeLink(params.contact.tiktok),
    tiktok_link: normalizeLink(params.contact.tiktok),
    tiktok_url: normalizeLink(params.contact.tiktok),
    address: params.contact.address,
    store_address: params.contact.address,
    address_link: params.contact.address_link,
    map_link: params.contact.address_link,
    map_url: params.contact.address_link,
  }

  function patchSections(
    sections: SectionGroupData['sections']
  ): boolean {
    let changed = false
    for (const [, section] of Object.entries(sections)) {
      if (!section) continue

      if (updateSettingsObjectByMap(section.settings, settingMap, params.contact)) {
        changed = true
      }

      if (section.settings) {
        for (const [settingKey, settingValue] of Object.entries(section.settings)) {
          const next = updateNestedContactValues(settingValue, settingKey, params.contact)
          if (next.changed) {
            section.settings[settingKey] = next.value
            changed = true
          }
        }
      }

      for (const block of Object.values(section.blocks ?? {})) {
        if (!block) continue
        if (updateSettingsObjectByMap(block.settings, settingMap, params.contact)) {
          changed = true
        }
        if (block.settings) {
          for (const [settingKey, settingValue] of Object.entries(block.settings)) {
            const next = updateNestedContactValues(settingValue, settingKey, params.contact)
            if (next.changed) {
              block.settings[settingKey] = next.value
              changed = true
            }
          }
        }
      }
    }
    return changed
  }

  let updatedAny = false

  // 1. Scan config/settings_data.json (global theme settings + inline sections)
  const { asset: settingsAsset, error: settingsError } = await getThemeAsset(
    theme.id,
    'config/settings_data.json',
    params.config
  )
  if (!settingsError && settingsAsset?.value) {
    try {
      const settingsData = JSON.parse(settingsAsset.value) as ShopifySettingsData
      const sections = settingsData.current?.sections ?? {}
      let changed = patchSections(sections)

      // Fallback: deep-replace any contact patterns anywhere in current settings
      if (!changed && settingsData.current) {
        const fallback = deepReplaceContactPatterns(settingsData.current, params.contact)
        if (fallback.changed) {
          settingsData.current = fallback.value as ShopifySettingsData['current']
          changed = true
        }
      }

      if (changed) {
        const updateResult = await updateThemeAsset(
          theme.id,
          'config/settings_data.json',
          JSON.stringify(settingsData, null, 2),
          params.config
        )
        if (!updateResult.error) updatedAny = true
      }
    } catch {
      // malformed JSON — skip
    }
  }

  // 2. Scan section-group files where modern themes (Dawn etc.) store footer/header
  const sectionGroupFiles = [
    'sections/footer-group.json',
    'sections/header-group.json',
  ]

  for (const assetKey of sectionGroupFiles) {
    const { asset: groupAsset } = await getThemeAsset(theme.id, assetKey, params.config)
    if (!groupAsset?.value) continue

    let groupData: SectionGroupData
    try {
      groupData = JSON.parse(groupAsset.value) as SectionGroupData
    } catch {
      continue
    }

    const changed = patchSections(groupData.sections ?? {})
    if (!changed) continue

    const updateResult = await updateThemeAsset(
      theme.id,
      assetKey,
      JSON.stringify(groupData, null, 2),
      params.config
    )
    if (!updateResult.error) updatedAny = true
  }

  return { updated: updatedAny }
}

export async function syncContactPolicyLinks(config?: ShopifyConfigOverride): Promise<{ error?: string; updated?: boolean }> {
  const { theme, error: themeError } = await getMainTheme(config)
  if (themeError || !theme) return { error: themeError ?? 'לא נמצאה תבנית Shopify פעילה' }

  const candidates = ['templates/page.contact.json', 'templates/contact.json']
  let assetKey: string | null = null
  let templateValue = ''

  for (const key of candidates) {
    const { asset } = await getThemeAsset(theme.id, key, config)
    if (asset?.value) {
      assetKey = key
      templateValue = asset.value
      break
    }
  }
  if (!assetKey || !templateValue) return { error: 'לא נמצא template של עמוד צור קשר' }

  let template: ShopifyTemplate
  try {
    template = JSON.parse(templateValue) as ShopifyTemplate
  } catch {
    return { error: 'template צור קשר אינו JSON תקין' }
  }

  const policyMap: Record<string, string> = {
    terms_url: '/pages/terms-and-conditions',
    terms_link: '/pages/terms-and-conditions',
    terms_page: '/pages/terms-and-conditions',
    privacy_url: '/pages/privacy-policy',
    privacy_link: '/pages/privacy-policy',
    privacy_page: '/pages/privacy-policy',
  }

  let changed = false
  for (const sectionKey of Object.keys(template.sections ?? {})) {
    const section = template.sections[sectionKey]
    if (!section) continue

    for (const [key, value] of Object.entries(section.settings ?? {})) {
      if (!(key in policyMap)) continue
      if (typeof value !== 'string') continue
      const next = policyMap[key]
      if ((value ?? '') === next) continue
      section.settings[key] = next
      changed = true
    }

    for (const blockKey of Object.keys(section.blocks ?? {})) {
      const block = section.blocks?.[blockKey]
      if (!block?.settings) continue

      for (const [key, value] of Object.entries(block.settings)) {
        if (!(key in policyMap)) continue
        if (typeof value !== 'string') continue
        const next = policyMap[key]
        if ((value ?? '') === next) continue
        block.settings[key] = next
        changed = true
      }
    }
  }

  if (!changed) return { updated: false }

  const updateResult = await updateThemeAsset(
    theme.id,
    assetKey,
    JSON.stringify(template, null, 2),
    config
  )
  if (updateResult.error) return { error: updateResult.error }

  return { updated: true }
}

/** Download image from URL and upload as a Shopify theme asset. Returns the asset key. */
export async function uploadImageAsThemeAsset(params: {
  themeId: number
  imageUrl: string
  assetKey: string // e.g. "assets/figma-hero.png"
  config?: ShopifyConfigOverride
}): Promise<{ assetKey?: string; error?: string }> {
  let imageBuffer: Buffer
  try {
    const res = await fetch(params.imageUrl)
    if (!res.ok) return { error: `Failed to download image: ${res.status}` }
    const arrayBuffer = await res.arrayBuffer()
    imageBuffer = Buffer.from(arrayBuffer)
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Image download failed' }
  }

  const base64 = imageBuffer.toString('base64')
  const result = await shopifyRequest(
    `/themes/${params.themeId}/assets.json`,
    {
      method: 'PUT',
      body: JSON.stringify({
        asset: {
          key: params.assetKey,
          attachment: base64,
        },
      }),
    },
    params.config
  )
  if (result.error) return { error: result.error }
  return { assetKey: params.assetKey }
}

export async function upsertShopifyPageByHandle(params: {
  handle: string
  title: string
  content: string
  config?: ShopifyConfigOverride
}): Promise<{ error?: string; pageId?: number; action?: 'created' | 'updated' }> {
  const handle = params.handle.trim()
  if (!handle) return { error: 'Shopify page handle חסר' }
  if (!params.content.trim()) return { error: 'Shopify page content חסר' }

  const bodyHtml = textToHtml(params.content)

  const existingResult = await shopifyRequest<{ pages?: ShopifyPage[] }>(
    `/pages.json?handle=${encodeURIComponent(handle)}&limit=1`,
    { method: 'GET' },
    params.config
  )
  if (existingResult.error) return { error: existingResult.error }

  const existing = existingResult.data?.pages?.[0]

  if (existing) {
    const updateResult = await shopifyRequest<{ page?: ShopifyPage }>(
      `/pages/${existing.id}.json`,
      {
        method: 'PUT',
        body: JSON.stringify({
          page: {
            id: existing.id,
            title: params.title,
            handle,
            body_html: bodyHtml,
            published: true,
          },
        }),
      },
      params.config
    )
    if (updateResult.error) return { error: updateResult.error }
    return { pageId: existing.id, action: 'updated' }
  }

  const createResult = await shopifyRequest<{ page?: ShopifyPage }>(
    '/pages.json',
    {
      method: 'POST',
      body: JSON.stringify({
        page: {
          title: params.title,
          handle,
          body_html: bodyHtml,
          published: true,
        },
      }),
    },
    params.config
  )
  if (createResult.error) return { error: createResult.error }

  return { pageId: createResult.data?.page?.id, action: 'created' }
}
