/**
 * Setup spec — logs in as admin and client and saves auth cookies.
 * Runs once before all other test projects.
 */
import { test as setup, expect } from '@playwright/test'
import path from 'path'
import { login, TEST_CREDS } from './helpers'

const ADMIN_STATE = path.join(__dirname, '.auth/admin.json')
const CLIENT_STATE = path.join(__dirname, '.auth/client.json')

setup('authenticate as admin', async ({ page }) => {
  await login(page, TEST_CREDS.admin.email, TEST_CREDS.admin.password)
  await expect(page).toHaveURL(/\/admin\/projects/)
  await page.context().storageState({ path: ADMIN_STATE })
})

setup('authenticate as client', async ({ page }) => {
  await login(page, TEST_CREDS.client.email, TEST_CREDS.client.password)
  await expect(page).toHaveURL(/\/dashboard/)
  await page.context().storageState({ path: CLIENT_STATE })
})
