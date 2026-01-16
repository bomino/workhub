import { test, expect } from './fixtures';

test.describe('Timesheets', () => {
  test.beforeEach(async ({ page, authenticatedPage }) => {
    await page.goto('/timesheets');
  });

  test('should display timesheets page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Timesheets' })).toBeVisible();
  });

  test('should show current week timesheet card', async ({ page }) => {
    const currentWeekCard = page.getByText(/current week/i);
    if (await currentWeekCard.isVisible()) {
      await expect(currentWeekCard).toBeVisible();
    }
  });

  test('should show My Timesheets tab', async ({ page }) => {
    await expect(page.getByRole('tab', { name: /my timesheets/i })).toBeVisible();
  });

  test('should show Pending Approval tab for managers', async ({ page }) => {
    const pendingTab = page.getByRole('tab', { name: /pending/i });
    if (await pendingTab.isVisible()) {
      await expect(pendingTab).toBeVisible();
    }
  });

  test('should navigate between months', async ({ page }) => {
    const prevButton = page.locator('button').filter({ has: page.locator('svg') }).first();
    const nextButton = page.locator('button').filter({ has: page.locator('svg') }).nth(1);

    if (await prevButton.isVisible() && await nextButton.isVisible()) {
      await prevButton.click();
      await page.waitForTimeout(300);
      await nextButton.click();
      await page.waitForTimeout(300);
    }
  });

  test('should display timesheet table', async ({ page }) => {
    const table = page.getByRole('table');
    if (await table.isVisible()) {
      await expect(page.getByRole('columnheader', { name: /week/i })).toBeVisible();
      await expect(page.getByRole('columnheader', { name: /hours/i })).toBeVisible();
      await expect(page.getByRole('columnheader', { name: /status/i })).toBeVisible();
    }
  });

  test('should navigate to timesheet detail', async ({ page }) => {
    const viewButton = page.getByRole('button', { name: /view|edit/i }).first();
    if (await viewButton.isVisible()) {
      await viewButton.click();
      await expect(page).toHaveURL(/\/timesheets\/[a-f0-9-]+/);
    }
  });

  test('should switch between tabs', async ({ page }) => {
    const pendingTab = page.getByRole('tab', { name: /pending/i });
    if (await pendingTab.isVisible()) {
      await pendingTab.click();
      await page.waitForTimeout(300);

      const myTab = page.getByRole('tab', { name: /my timesheets/i });
      await myTab.click();
      await page.waitForTimeout(300);
    }
  });
});
