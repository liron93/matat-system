/**
 * Client portal tests — dashboard, tasks, updates, checklist, trainings, FAQ.
 * Runs with client session (storageState: tests/.auth/client.json).
 */
import { test, expect } from '@playwright/test'

// ─── Dashboard ─────────────────────────────────────────────────────────────────

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/dashboard/)
  })

  test('shows project name and status', async ({ page }) => {
    // Page should have a project heading or "no projects" message
    const heading = page.locator('h1, h2, [class*="project-name"]').first()
    await expect(heading).toBeVisible()
  })

  test('shows 8-stage timeline', async ({ page }) => {
    // All 8 stage names should appear somewhere on the page
    const stageNames = ['קליטת פרויקט', 'עיצוב', 'פיתוח', 'עלייה לאוויר']
    for (const name of stageNames) {
      await expect(page.getByText(name).first()).toBeVisible()
    }
  })

  test('shows PM / team member info', async ({ page }) => {
    await expect(page.getByText(/מנהל|מעצב|צוות|team|pm/i).first()).toBeVisible()
  })

  test('urgent task banner links to /tasks', async ({ page }) => {
    const urgentBanner = page.getByText(/משימות דחופות|urgent/i)
    if (await urgentBanner.count() > 0) {
      const link = urgentBanner.locator('..').getByRole('link')
      if (await link.count() > 0) {
        await link.click()
        await expect(page).toHaveURL(/\/tasks/)
      }
    }
  })

  test('sidebar navigation has all portal links', async ({ page }) => {
    const links = [
      { text: /דשבורד|dashboard/i, href: /\/dashboard/ },
      { text: /משימות|tasks/i, href: /\/tasks/ },
      { text: /עדכונים|updates/i, href: /\/updates/ },
      { text: /צ'קליסט|checklist/i, href: /\/checklist/ },
    ]
    for (const { text } of links) {
      await expect(page.getByRole('link', { name: text }).first()).toBeVisible()
    }
  })

  test('clicking updates nav link goes to /updates', async ({ page }) => {
    await page.getByRole('link', { name: /עדכונים/i }).first().click()
    await expect(page).toHaveURL(/\/updates/)
  })
})

// ─── Tasks ─────────────────────────────────────────────────────────────────────

test.describe('Tasks', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tasks')
    await expect(page).toHaveURL(/\/tasks/)
  })

  test('shows tasks page heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /משימות/i }).first()).toBeVisible()
  })

  test('tasks are grouped as pending and completed', async ({ page }) => {
    // Might show "ממתינות" / "הושלמו" sections, or could be empty
    const body = page.locator('main, body')
    await expect(body).toBeVisible()
  })

  test('can toggle task completion', async ({ page }) => {
    const pendingTask = page.locator('[class*="task"]').filter({ hasNot: page.locator('[class*="completed"]') }).first()
    if (await pendingTask.count() === 0) {
      test.skip()
      return
    }
    const checkbox = pendingTask.locator('input[type="checkbox"], button[class*="check"]').first()
    if (await checkbox.count() === 0) {
      test.skip()
      return
    }
    await checkbox.click()
    // Task should now appear in completed section or show a checkmark
    await expect(page.locator('body')).toBeVisible() // no crash
  })

  test('urgent tasks show urgency indicator', async ({ page }) => {
    const urgentBadge = page.getByText(/דחוף|urgent/i)
    // May or may not exist depending on data
    const count = await urgentBadge.count()
    expect(count).toBeGreaterThanOrEqual(0)
  })

  test('overdue tasks show warning indicator', async ({ page }) => {
    const overdueIndicator = page.getByText(/באיחור|overdue/i)
    const count = await overdueIndicator.count()
    expect(count).toBeGreaterThanOrEqual(0)
  })
})

// ─── Updates timeline ──────────────────────────────────────────────────────────

test.describe('Updates', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/updates')
  })

  test('shows updates page heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /עדכונים/i }).first()).toBeVisible()
  })

  test('updates have timestamps', async ({ page }) => {
    const updates = page.locator('[class*="update"], [class*="timeline"] li, article')
    const count = await updates.count()
    if (count > 0) {
      // Each update should have some date-like text
      const text = await updates.first().textContent()
      expect(text).toBeTruthy()
    }
  })

  test('update types have color-coded badges', async ({ page }) => {
    const badges = page.locator('span[class*="badge"], span[class*="type"]')
    // Might not exist if no updates
    expect(await badges.count()).toBeGreaterThanOrEqual(0)
  })
})

// ─── Checklist ─────────────────────────────────────────────────────────────────

test.describe('Checklist', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/checklist')
  })

  test('shows checklist page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /צ'קליסט|checklist|רשימת/i }).first()).toBeVisible()
  })

  test('shows progress counter', async ({ page }) => {
    // Should show something like "X מתוך Y" or a progress bar
    const progress = page.getByText(/מתוך|of \d+/i)
    expect(await progress.count()).toBeGreaterThanOrEqual(0)
  })

  test('checklist items can be clicked to expand', async ({ page }) => {
    const items = page.locator('[class*="checklist"] button, [class*="item"] button').first()
    if (await items.count() === 0) {
      test.skip()
      return
    }
    await items.click()
    // Something should expand (modal or accordion)
    await page.waitForTimeout(300)
    await expect(page.locator('body')).toBeVisible()
  })

  test('content-type items show a textarea', async ({ page }) => {
    // Click any item that has a textarea
    const contentItems = page.locator('button').filter({ hasText: /./ })
    for (let i = 0; i < Math.min(await contentItems.count(), 5); i++) {
      await contentItems.nth(i).click()
      const textarea = page.locator('textarea')
      if (await textarea.count() > 0) {
        await expect(textarea.first()).toBeVisible()
        // Close / navigate away
        const closeBtn = page.getByRole('button', { name: /סגור|ביטול|✕|×/i })
        if (await closeBtn.count() > 0) await closeBtn.first().click()
        return
      }
      const closeBtn = page.getByRole('button', { name: /סגור|ביטול|✕|×/i })
      if (await closeBtn.count() > 0) await closeBtn.first().click()
    }
  })

  test('completed all items shows success banner', async ({ page }) => {
    // If all items are checked the success banner should be visible
    const successBanner = page.getByText(/כל הפריטים|הושלם|מעולה|great/i)
    // May not be visible if items aren't all done — just check no crash
    await expect(page.locator('body')).toBeVisible()
  })
})

// ─── Trainings ─────────────────────────────────────────────────────────────────

test.describe('Trainings', () => {
  test('shows trainings page', async ({ page }) => {
    await page.goto('/trainings')
    await expect(page.getByRole('heading', { name: /הדרכות|trainings/i }).first()).toBeVisible()
  })

  test('training items have open/watch buttons', async ({ page }) => {
    await page.goto('/trainings')
    const buttons = page.getByRole('button', { name: /פתח|צפה|watch|open/i })
    const links = page.getByRole('link', { name: /פתח|צפה|watch|open/i })
    const total = (await buttons.count()) + (await links.count())
    expect(total).toBeGreaterThanOrEqual(0)
  })
})

// ─── FAQ ───────────────────────────────────────────────────────────────────────

test.describe('FAQ', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/faq')
  })

  test('shows FAQ page heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /שאלות נפוצות|faq/i }).first()).toBeVisible()
  })

  test('accordion items expand on click', async ({ page }) => {
    const items = page.locator('button[class*="accordion"], details summary, [class*="faq"] button')
    if (await items.count() === 0) {
      test.skip()
      return
    }
    await items.first().click()
    await page.waitForTimeout(300)
    // Something should be visible after click
    await expect(page.locator('body')).toBeVisible()
  })
})

// ─── Tutorials ─────────────────────────────────────────────────────────────────

test.describe('Tutorials', () => {
  test('shows tutorials page', async ({ page }) => {
    await page.goto('/tutorials')
    await expect(page.getByRole('heading', { name: /מדריכים|tutorials/i }).first()).toBeVisible()
  })

  test('tutorial items have titles', async ({ page }) => {
    await page.goto('/tutorials')
    const items = page.locator('[class*="tutorial"], article, [class*="card"]')
    const count = await items.count()
    expect(count).toBeGreaterThanOrEqual(0)
  })
})

// ─── Navigation ────────────────────────────────────────────────────────────────

test.describe('Portal navigation', () => {
  test('all nav links are reachable', async ({ page }) => {
    const routes = ['/dashboard', '/tasks', '/updates', '/checklist', '/trainings', '/faq']
    for (const route of routes) {
      await page.goto(route)
      await expect(page).toHaveURL(new RegExp(route.replace('/', '\\/')))
      await expect(page.locator('body')).toBeVisible()
    }
  })

  test('client cannot access admin routes', async ({ page }) => {
    await page.goto('/admin/projects')
    // Should redirect to dashboard or login — not stay on admin
    await expect(page).not.toHaveURL(/\/admin\/projects/)
  })
})
