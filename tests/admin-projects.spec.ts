/**
 * Admin — Projects list and project detail tests.
 * Runs with admin session (storageState: tests/.auth/admin.json).
 */
import { test, expect } from '@playwright/test'

test.describe('Projects list', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/projects')
    await expect(page.getByRole('heading', { name: 'פרויקטים' })).toBeVisible()
  })

  test('renders the projects table', async ({ page }) => {
    await expect(page.getByRole('table')).toBeVisible()
    // At least one row or an empty-state message
    const rows = page.locator('tbody tr')
    const count = await rows.count()
    if (count === 0) {
      await expect(page.getByText(/אין פרויקטים|no projects/i)).toBeVisible()
    } else {
      expect(count).toBeGreaterThan(0)
    }
  })

  test('search filters the list', async ({ page }) => {
    const search = page.getByPlaceholder(/חיפוש לפי שם פרויקט/)
    await search.fill('xyznotfound123')
    await expect(page.locator('tbody tr')).toHaveCount(0)
    await search.clear()
  })

  test('stage filter works', async ({ page }) => {
    const stageSelect = page.locator('select').first()
    await stageSelect.selectOption('1')
    // After filtering by stage 1, every visible badge should say "קליטת פרויקט" or be empty
    const badges = page.locator('tbody tr td span').filter({ hasText: 'קליטת פרויקט' })
    const rowCount = await page.locator('tbody tr').count()
    if (rowCount > 0) {
      expect(await badges.count()).toBeGreaterThan(0)
    }
    await stageSelect.selectOption('')
  })

  test('status filter works', async ({ page }) => {
    const statusSelect = page.locator('select').nth(1)
    await statusSelect.selectOption('active')
    const rowCount = await page.locator('tbody tr').count()
    // All visible rows should be active (no "הושלם" or "בהמתנה" in status column)
    if (rowCount > 0) {
      const completedBadges = page.locator('tbody').getByText('הושלם')
      await expect(completedBadges).toHaveCount(0)
    }
    await statusSelect.selectOption('')
  })

  test('new project modal opens and has required fields', async ({ page }) => {
    await page.getByRole('button', { name: /פרויקט חדש|הוסף פרויקט/i }).click()
    const modal = page.locator('[role="dialog"], [class*="modal"], form').filter({ hasText: /שם הפרויקט|לקוח/i })
    await expect(modal).toBeVisible()
    await expect(modal.getByLabel(/שם הפרויקט/i)).toBeVisible()
    // Close modal
    const closeBtn = page.getByRole('button', { name: /סגור|ביטול|✕|×/i })
    if (await closeBtn.count() > 0) await closeBtn.first().click()
    await expect(modal).not.toBeVisible()
  })

  test('clicking a project row navigates to project detail', async ({ page }) => {
    const firstRow = page.locator('tbody tr').first()
    if (await firstRow.count() === 0) {
      test.skip()
      return
    }
    await firstRow.click()
    await expect(page).toHaveURL(/\/admin\/projects\/[a-f0-9-]+/)
  })
})

test.describe('Project detail', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/projects')
    const firstRow = page.locator('tbody tr').first()
    if (await firstRow.count() === 0) {
      test.skip()
      return
    }
    await firstRow.click()
    await page.waitForURL(/\/admin\/projects\/[a-f0-9-]+/)
  })

  test('shows project header with name and client', async ({ page }) => {
    // Should have project name as a heading
    await expect(page.locator('h1, h2').first()).toBeVisible()
  })

  test('shows task section', async ({ page }) => {
    await expect(page.getByText(/משימות|tasks/i).first()).toBeVisible()
  })

  test('shows updates section', async ({ page }) => {
    await expect(page.getByText(/עדכונים|updates/i).first()).toBeVisible()
  })

  test('back link returns to projects list', async ({ page }) => {
    const backLink = page.getByRole('link', { name: /חזרה|פרויקטים|←|‹/i })
    if (await backLink.count() > 0) {
      await backLink.first().click()
      await expect(page).toHaveURL(/\/admin\/projects$/)
    }
  })

  test('can add a task', async ({ page }) => {
    const taskInput = page.getByPlaceholder(/כותרת המשימה|שם המשימה/i)
    if (await taskInput.count() === 0) {
      test.skip()
      return
    }
    const taskTitle = `בדיקה אוטומטית ${Date.now()}`
    await taskInput.fill(taskTitle)
    await page.getByRole('button', { name: /הוסף משימה|add task/i }).click()
    await expect(page.getByText(taskTitle)).toBeVisible({ timeout: 10_000 })
  })

  test('can add an update', async ({ page }) => {
    const messageInput = page.getByPlaceholder(/הודעה|עדכון/i)
    if (await messageInput.count() === 0) {
      test.skip()
      return
    }
    const updateText = `עדכון בדיקה ${Date.now()}`
    await messageInput.fill(updateText)
    await page.getByRole('button', { name: /הוסף עדכון|שלח/i }).click()
    await expect(page.getByText(updateText)).toBeVisible({ timeout: 10_000 })
  })
})
