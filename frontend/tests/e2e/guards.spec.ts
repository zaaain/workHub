import { expect, test } from '@playwright/test';

import { login } from './fixtures';

test('employee opening /app/... gets 403', async ({ page }) => {
  await login(page, 'employee@acme.test');
  await expect(page).toHaveURL(/\/me$/);
  await page.goto('/app/team');
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  await expect(page.getByText('403')).toBeVisible();
});

test('company admin opening /admin gets 403', async ({ page }) => {
  await login(page, 'admin@acme.test');
  await expect(page).toHaveURL(/\/app$/);
  await page.goto('/admin/companies');
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
});

test('the sidebar shows exactly what the session allows', async ({ page }) => {
  await login(page, 'employee@acme.test');
  const sidebar = page.getByTestId('sidebar');
  await expect(sidebar.getByRole('link', { name: 'Attendance' })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Team Members' })).toHaveCount(0);
  await expect(sidebar.getByRole('link', { name: 'Billing' })).toHaveCount(0);
});

test('unknown routes show 404', async ({ page }) => {
  await page.goto('/totally/unknown');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});
