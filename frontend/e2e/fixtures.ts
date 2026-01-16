import { test as base, expect } from '@playwright/test';

const TEST_USER = {
  email: 'admin@workhub.local',
  password: 'admin123',
};

export const test = base.extend<{ authenticatedPage: void }>({
  authenticatedPage: async ({ page }, use) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(TEST_USER.email);
    await page.getByLabel('Password').fill(TEST_USER.password);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
    await use();
  },
});

export { expect };
