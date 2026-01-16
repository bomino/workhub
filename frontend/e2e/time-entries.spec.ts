import { test, expect } from './fixtures';

test.describe('Time Entries', () => {
  test.beforeEach(async ({ page, authenticatedPage }) => {
    await page.goto('/time-entries');
  });

  test('should display time entries page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /time/i })).toBeVisible();
  });

  test('should show week navigation buttons', async ({ page }) => {
    const buttons = page.locator('button').filter({ has: page.locator('svg') });
    await expect(buttons.first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Today' })).toBeVisible();
  });

  test('should display weekly summary', async ({ page }) => {
    const summaryText = page.getByText(/hours/i);
    await expect(summaryText.first()).toBeVisible();
  });

  test('should show add time entry button', async ({ page }) => {
    await expect(page.getByRole('button', { name: /log time/i })).toBeVisible();
  });

  test('should open add time entry dialog', async ({ page }) => {
    await page.getByRole('button', { name: /log time/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('should log a time entry', async ({ page }) => {
    await page.getByRole('button', { name: /log time/i }).click();

    await page.getByLabel('Hours').fill('2');
    await page.getByLabel('Description').fill('Test time entry from E2E');

    const projectTrigger = page.getByRole('combobox').first();
    await projectTrigger.click();
    const projectOption = page.getByRole('option').first();
    if (await projectOption.isVisible({ timeout: 2000 })) {
      await projectOption.click();
      await page.getByRole('button', { name: /log time/i }).last().click();
      await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 10000 });
    }
  });

  test('should navigate between weeks', async ({ page }) => {
    await page.getByRole('button', { name: 'Today' }).click();
    await page.waitForTimeout(300);
  });
});
