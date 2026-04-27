/**
 * Auth tests — login page, error handling, redirects, logout.
 * Runs without any pre-saved session.
 */
import { test, expect } from '@playwright/test'
import { login, TEST_CREDS } from './helpers'

test.describe('Login page', () => {
  test('shows login form in Hebrew', async ({ page }) => {
    await page.goto('/login')
    await expect(page.getByRole('heading', { name: 'כניסה לחשבון' })).toBeVisible()
    await expect(page.getByLabel('כתובת אימייל')).toBeVisible()
    await expect(page.getByLabel('סיסמה')).toBeVisible()
    await expect(page.getByRole('button', { name: 'כניסה' })).toBeEnabled()
    await expect(page.getByText('MATAT')).toBeVisible()
  })

  test('shows error on wrong credentials', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('כתובת אימייל').fill('wrong@example.com')
    await page.getByLabel('סיסמה').fill('wrongpassword')
    await page.getByRole('button', { name: 'כניסה' }).click()
    await expect(page.getByText('האימייל או הסיסמה שגויים')).toBeVisible({ timeout: 10_000 })
    // Should stay on login page
    await expect(page).toHaveURL(/\/login/)
  })

  test('redirects away from login if already logged in as admin', async ({ page, context }) => {
    await login(page, TEST_CREDS.admin.email, TEST_CREDS.admin.password)
    // Already authenticated — revisiting /login should redirect
    await page.goto('/login')
    await expect(page).toHaveURL(/\/dashboard|\/admin/)
  })

  test('admin login redirects to /admin/projects', async ({ page }) => {
    await login(page, TEST_CREDS.admin.email, TEST_CREDS.admin.password)
    await expect(page).toHaveURL(/\/admin\/projects/)
  })

  test('client login redirects to /dashboard', async ({ page }) => {
    await login(page, TEST_CREDS.client.email, TEST_CREDS.client.password)
    await expect(page).toHaveURL(/\/dashboard/)
  })

  test('unauthenticated access to /dashboard redirects to /login', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login/)
  })

  test('unauthenticated access to /admin/projects redirects to /login', async ({ page }) => {
    await page.goto('/admin/projects')
    await expect(page).toHaveURL(/\/login/)
  })
})

test.describe('Logout', () => {
  test('admin can log out and is redirected to /login', async ({ page }) => {
    await login(page, TEST_CREDS.admin.email, TEST_CREDS.admin.password)
    // Find sign-out button (admin sidebar/header)
    const signout = page.getByRole('button', { name: /יציאה|התנתק|sign.?out/i })
    if (await signout.count() > 0) {
      await signout.click()
    } else {
      // Fallback: navigate directly to signout action
      await page.goto('/api/auth/signout').catch(() => null)
    }
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 })
  })
})
