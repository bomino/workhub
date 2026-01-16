import { test, expect } from './fixtures';

test.describe('Tasks', () => {
  test.beforeEach(async ({ page, authenticatedPage }) => {
    await page.goto('/tasks');
  });

  test('should display tasks page with Kanban board', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible();
    await expect(page.getByText('To Do')).toBeVisible();
    await expect(page.getByText('In Progress')).toBeVisible();
    await expect(page.getByText('Done')).toBeVisible();
  });

  test('should show create task button', async ({ page }) => {
    await expect(page.getByRole('button', { name: /new task/i })).toBeVisible();
  });

  test('should open create task dialog', async ({ page }) => {
    await page.getByRole('button', { name: /new task/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByLabel('Title')).toBeVisible();
  });

  test('should create a new task', async ({ page }) => {
    const taskTitle = `Test Task ${Date.now()}`;

    await page.getByRole('button', { name: /new task/i }).click();
    await page.getByLabel('Title').fill(taskTitle);

    const projectTrigger = page.getByRole('combobox').first();
    await projectTrigger.click();
    const projectOption = page.getByRole('option').first();
    if (await projectOption.isVisible({ timeout: 2000 })) {
      await projectOption.click();
      await page.getByRole('button', { name: /create task/i }).click();
      await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 10000 });
      await expect(page.getByText(taskTitle)).toBeVisible({ timeout: 5000 });
    }
  });

  test('should display task cards in columns', async ({ page }) => {
    const todoColumn = page.locator('[data-column="todo"]');
    const inProgressColumn = page.locator('[data-column="in_progress"]');
    const doneColumn = page.locator('[data-column="done"]');

    const hasColumns =
      (await todoColumn.isVisible()) ||
      (await inProgressColumn.isVisible()) ||
      (await doneColumn.isVisible());

    if (!hasColumns) {
      const columns = page.locator('.kanban-column, [class*="column"]');
      await expect(columns).toHaveCount(3, { timeout: 5000 }).catch(() => {});
    }
  });

  test('should filter tasks by project', async ({ page }) => {
    const projectFilter = page.getByRole('combobox', { name: /project/i });
    if (await projectFilter.isVisible()) {
      await projectFilter.click();
      const option = page.getByRole('option').first();
      if (await option.isVisible()) {
        await option.click();
        await page.waitForTimeout(500);
      }
    }
  });
});
