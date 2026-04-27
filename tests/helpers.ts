import { readFileSync, existsSync } from 'fs'
import path from 'path'
import type { Page } from '@playwright/test'

// ─── Load test credentials ────────────────────────────────────────────────────
// Reads tests/.env.test if it exists; falls back to process.env

function loadTestEnv() {
  const envPath = path.join(__dirname, '.env.test')
  if (!existsSync(envPath)) return
  const lines = readFileSync(envPath, 'utf8').split('\n')
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const [key, ...rest] = trimmed.split('=')
    if (key && rest.length) process.env[key.trim()] = rest.join('=').trim()
  }
}

loadTestEnv()

export const TEST_CREDS = {
  admin: {
    email: process.env.ADMIN_EMAIL ?? '',
    password: process.env.ADMIN_PASSWORD ?? '',
  },
  client: {
    email: process.env.CLIENT_EMAIL ?? '',
    password: process.env.CLIENT_PASSWORD ?? '',
  },
}

// ─── Login helper ─────────────────────────────────────────────────────────────

export async function login(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.getByLabel('כתובת אימייל').fill(email)
  await page.getByLabel('סיסמה').fill(password)
  await page.getByRole('button', { name: 'כניסה' }).click()
  // Wait for redirect away from /login
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 })
}
