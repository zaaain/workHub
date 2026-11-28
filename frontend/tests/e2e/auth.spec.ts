import { expect, test } from '@playwright/test';

import { ACCOUNTS, login, logout, submitLogin } from './fixtures';

test.describe('each demo account lands on its portal', () => {
  for (const account of ACCOUNTS) {
    test(`${account.email} -> ${account.portal}`, async ({ page }) => {
      await login(page, account.email);
      await expect(page).toHaveURL(new RegExp(`${account.portal}$`));
      await expect(
        page.getByRole('heading', { name: `Welcome back, ${account.name}` }),
      ).toBeVisible();
    });
  }
});

test('the login page offers exactly three demo accounts', async ({ page }) => {
  await page.goto('/login');
  const demo = page.getByRole('region', { name: 'Demo accounts' });
  await expect(demo.getByRole('button')).toHaveCount(3);
});

test('wrong password shows an error and stays on /login', async ({ page }) => {
  await login(page, 'admin@acme.test', 'wrong-password');
  await expect(page.getByRole('alert')).toContainText('Invalid email or password');
  await expect(page).toHaveURL(/\/login$/);
});

test('client-side validation', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Email is required')).toBeVisible();
  await expect(page.getByText('Password is required')).toBeVisible();
});

test('deep link while signed out redirects to login, then back after sign in', async ({ page }) => {
  await page.goto('/app/team');
  await expect(page).toHaveURL(/\/login\?redirect=%2Fapp%2Fteam$/);
  await submitLogin(page, 'admin@acme.test');
  await expect(page).toHaveURL(/\/app\/team$/);
  await expect(page.getByRole('heading', { name: 'Team Members' })).toBeVisible();
});

test('session survives a reload (refresh + me bootstrap)', async ({ page }) => {
  await login(page, 'admin@acme.test');
  await expect(page).toHaveURL(/\/app$/);
  await page.reload();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole('heading', { name: 'Welcome back, Ayesha' })).toBeVisible();
});

test('company brand colour is applied to --primary', async ({ page }) => {
  await login(page, 'admin@acme.test');
  await expect(page.getByTestId('topbar-company')).toHaveText('Acme Corporation');
  const primary = await page.evaluate(() =>
    document.documentElement.style.getPropertyValue('--primary'),
  );
  expect(primary).toBe('#0284c7');
});

test('logout returns to a clean login page', async ({ page }) => {
  await login(page, 'employee@acme.test');
  await expect(page).toHaveURL(/\/me$/);
  await logout(page);
  await page.goto('/me');
  await expect(page).toHaveURL(/\/login\?redirect=%2Fme$/);
});

test('forgot and reset password (UI only)', async ({ page }) => {
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill('employee@acme.test');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('status')).toContainText('employee@acme.test');

  await page.goto('/reset-password?token=abc');
  await page.getByLabel('New password', { exact: true }).fill('NewPassword@1');
  await page.getByLabel('Confirm password').fill('NewPassword@2');
  await page.getByRole('button', { name: 'Reset password' }).click();
  await expect(page.getByText('Passwords do not match')).toBeVisible();
  await page.getByLabel('Confirm password').fill('NewPassword@1');
  await page.getByRole('button', { name: 'Reset password' }).click();
  await expect(page.getByText('Password updated')).toBeVisible();
});
