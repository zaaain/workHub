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

test('admin@beta.test opening a disabled module sees the Upgrade page', async ({ page }) => {
  await login(page, 'admin@beta.test');
  await expect(page).toHaveURL(/\/app$/);
  const sidebar = page.getByTestId('sidebar');
  await expect(sidebar.getByRole('link', { name: 'Task Board' })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Payroll' })).toHaveCount(0);

  await page.goto('/app/payroll');
  await expect(
    page.getByRole('heading', { name: "Payroll isn't part of your plan" }),
  ).toBeVisible();
});

test('HR manager cannot open company settings (role) or accounting (permission)', async ({
  page,
}) => {
  await login(page, 'hr@acme.test');
  await expect(page).toHaveURL(/\/app$/);
  await page.goto('/app/settings');
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  await page.goto('/app/accounting');
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
});

test('support sees companies table but not plans', async ({ page }) => {
  await login(page, 'support@workhub.test');
  await page.getByTestId('sidebar').getByRole('link', { name: 'Companies' }).click();
  await expect(page.getByRole('cell', { name: 'Acme Corporation' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Register company' })).toHaveCount(0);
  await expect(page.getByTestId('sidebar').getByRole('link', { name: 'Plans' })).toHaveCount(0);
});

test('unknown routes show 404', async ({ page }) => {
  await page.goto('/totally/unknown');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});
