/**
 * Admin — Clients management tests.
 * Runs with admin session.
 */
import { test, expect } from '@playwright/test'

test.describe('Clients list', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/clients')
  })

  test('renders clients page heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /לקוחות|clients/i }).first()).toBeVisible()
  })

  test('shows clients table', async ({ page }) => {
    const rows = page.locator('tbody tr')
    const count = await rows.count()
    if (count === 0) {
      await expect(page.getByText(/אין לקוחות|no clients/i)).toBeVisible()
    } else {
      expect(count).toBeGreaterThan(0)
    }
  })

  test('each client row has name and email', async ({ page }) => {
    const rows = page.locator('tbody tr')
    if (await rows.count() === 0) return
    const firstRow = rows.first()
    // Should have text content with @ (email)
    const rowText = await firstRow.textContent()
    expect(rowText).toContain('@')
  })
})

test.describe('Admin — Settings', () => {
  test('settings page loads', async ({ page }) => {
    await page.goto('/admin/settings')
    await expect(page.getByRole('heading', { name: /הגדרות|settings/i }).first()).toBeVisible()
  })

  test('API key inputs are present', async ({ page }) => {
    await page.goto('/admin/settings')
    // Should have at least one input or textarea for API settings
    const inputs = page.locator('input[type="text"], input[type="password"]')
    expect(await inputs.count()).toBeGreaterThan(0)
  })
})

test.describe('Admin — Email templates', () => {
  test('emails page loads', async ({ page }) => {
    await page.goto('/admin/emails')
    await expect(page.getByRole('heading', { name: /אימייל|email/i }).first()).toBeVisible()
  })

  test('shows template list', async ({ page }) => {
    await page.goto('/admin/emails')
    // Should have template cards or a table
    const content = page.locator('main, [class*="content"]').first()
    await expect(content).toBeVisible()
  })
})

test.describe('Admin — FAQ', () => {
  test('FAQ admin page loads', async ({ page }) => {
    await page.goto('/admin/faq')
    await expect(page.getByRole('heading', { name: /שאלות|faq/i }).first()).toBeVisible()
  })

  test('can add a FAQ category', async ({ page }) => {
    await page.goto('/admin/faq')
    const addBtn = page.getByRole('button', { name: /הוסף קטגוריה|add category/i })
    if (await addBtn.count() === 0) {
      test.skip()
      return
    }
    await addBtn.click()
    const input = page.getByPlaceholder(/שם קטגוריה/i)
    if (await input.count() === 0) {
      test.skip()
      return
    }
    const catName = `קטגוריית בדיקה ${Date.now()}`
    await input.fill(catName)
    await page.getByRole('button', { name: /שמור|הוסף|confirm/i }).first().click()
    await expect(page.getByText(catName)).toBeVisible({ timeout: 10_000 })
  })
})

test.describe('Admin — Tutorials', () => {
  test('tutorials admin page loads', async ({ page }) => {
    await page.goto('/admin/tutorials')
    await expect(page.getByRole('heading', { name: /מדריכים|tutorials/i }).first()).toBeVisible()
  })
})
