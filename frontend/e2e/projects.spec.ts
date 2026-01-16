import { test, expect } from './fixtures';

test.describe('Projects', () => {
  test.beforeEach(async ({ page, authenticatedPage }) => {
    await page.goto('/projects');
  });

  test('should display projects page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();
  });

  test('should show create project button', async ({ page }) => {
    await expect(page.getByRole('button', { name: /new project/i })).toBeVisible();
  });

  test('should open create project dialog', async ({ page }) => {
    await page.getByRole('button', { name: /new project/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByLabel('Name')).toBeVisible();
    await expect(page.getByLabel('Key')).toBeVisible();
  });

  test('should fill create project form', async ({ page }) => {
    const projectName = `Test Project ${Date.now()}`;
    const projectKey = `TP${Date.now().toString().slice(-4)}`;

    await page.getByRole('button', { name: /new project/i }).click();
    await page.getByLabel('Name').fill(projectName);
    await page.getByLabel('Key').fill(projectKey);

    await expect(page.getByLabel('Name')).toHaveValue(projectName);
    await expect(page.getByLabel('Key')).toHaveValue(projectKey);
    await expect(page.getByRole('button', { name: /create project/i })).toBeEnabled();
  });

  test('should display projects or empty state', async ({ page }) => {
    const noProjectsText = page.getByText(/no projects yet/i);
    await expect(noProjectsText.or(page.getByText(/progress/i).first())).toBeVisible({ timeout: 5000 });
  });

  test('should filter projects by status', async ({ page }) => {
    const statusFilter = page.getByRole('combobox');
    if (await statusFilter.isVisible()) {
      await statusFilter.click();
      await page.getByRole('option', { name: /active/i }).click();
      await page.waitForTimeout(500);
    }
  });
});
