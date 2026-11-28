import { expect, test } from '@playwright/test';

import { login, logout, navigate, submitLogin } from './fixtures';

/*
 * End-to-end business flows across the three portals. Each test runs in one page so the
 * in-memory mock data created by one portal is visible to the next sign-in.
 */

test('super admin registers a company; its admin signs in and sees only its modules', async ({
  page,
}) => {
  await login(page, 'superadmin@workhub.test');
  await page.getByTestId('sidebar').getByRole('link', { name: 'Companies' }).click();
  await page.getByRole('link', { name: 'Register company' }).click();
  await expect(page.getByRole('heading', { name: 'Register a company' })).toBeVisible();

  // Zod validation on submit.
  await page.getByRole('button', { name: 'Register company' }).click();
  await expect(page.getByText('Must be at least 2 characters').first()).toBeVisible();

  await page.getByLabel('Company name').fill('Zeta Calls');
  await page.getByLabel('Company name').blur();
  await expect(page.getByLabel('Slug')).toHaveValue('zeta-calls');
  await page.getByLabel('Status').selectOption('active');

  // Payroll without Attendance is flagged by the dependency rules.
  await page.getByTestId('module-attendance').getByRole('checkbox').uncheck();
  await page.getByTestId('module-payroll').getByRole('checkbox').check();
  await expect(page.getByTestId('module-payroll')).toContainText('Needs Attendance');
  await page.getByTestId('module-attendance').getByRole('checkbox').check();
  await expect(page.getByTestId('module-payroll')).not.toContainText('Needs');
  await expect(page.getByTestId('modules-total')).toHaveText('PKR 21,000');

  await page.getByLabel('Full name').fill('Zara Admin');
  await page.getByLabel('Email').fill('zara@zeta.test');
  await page.getByLabel('Password').fill('Secret@123');
  await page.getByRole('button', { name: 'Register company' }).click();

  await expect(page.getByRole('heading', { name: 'Zeta Calls' })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/companies\/cmp_/);
  await expect(page.getByText('zara@zeta.test')).toBeVisible();

  // The new company's admin signs in: the sidebar is built from its modules only.
  await logout(page);
  await submitLogin(page, 'zara@zeta.test', 'Secret@123');
  await expect(page).toHaveURL(/\/app$/);
  const sidebar = page.getByTestId('sidebar');
  await expect(sidebar.getByRole('link', { name: 'Payroll' })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Accounting' })).toHaveCount(0);
  await navigate(page, '/app/accounting');
  await expect(
    page.getByRole('heading', { name: "Accounting isn't part of your plan" }),
  ).toBeVisible();
});

test('super admin marks an overdue invoice as paid', async ({ page }) => {
  await login(page, 'superadmin@workhub.test');
  await page.getByTestId('sidebar').getByRole('link', { name: 'Billing' }).click();
  await page.getByLabel('Status').selectOption('overdue');
  const before = await page.getByRole('button', { name: 'Mark as paid' }).count();
  expect(before).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Mark as paid' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Mark as paid' }).click();
  await expect(page.getByText('Invoice marked as paid.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark as paid' })).toHaveCount(before - 1);
});

test('company admin adds a user, who signs in to /me and checks in', async ({ page }) => {
  await login(page, 'admin@acme.test');
  await page.getByTestId('sidebar').getByRole('link', { name: 'Team Members' }).click();
  await page.getByRole('button', { name: 'Add user' }).click();

  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Add user' }).click();
  await expect(dialog.getByText('Email is required')).toBeVisible();

  await dialog.getByLabel('Name').fill('Hassan Raza');
  await dialog.getByLabel('Email').fill('hassan@acme.test');
  await dialog.getByLabel('Role').selectOption('EMPLOYEE');
  await dialog.getByLabel('Password').fill('weak');
  await dialog.getByRole('button', { name: 'Add user' }).click();
  await expect(dialog.getByText('Must be at least 8 characters')).toBeVisible();
  await dialog.getByLabel('Password').fill('Welcome@123');
  await dialog.getByRole('button', { name: 'Add user' }).click();
  await expect(page.getByText('Hassan Raza added.')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'hassan@acme.test' })).toBeVisible();

  await logout(page);
  await submitLogin(page, 'hassan@acme.test', 'Welcome@123');
  await expect(page).toHaveURL(/\/me$/);
  await expect(page.getByTestId('check-in-status')).toHaveText("You haven't checked in yet.");
  await page.getByRole('button', { name: 'Check in' }).click();
  await expect(page.getByTestId('check-in-status')).toContainText('Checked in at');
  await page.getByRole('button', { name: 'Check out' }).click();
  await expect(page.getByText('All done for today.')).toBeVisible();
});

test('employee updates the profile and changes the password', async ({ page }) => {
  await login(page, 'employee@acme.test');
  await page.getByTestId('sidebar').getByRole('link', { name: 'My Profile' }).click();

  await page.getByLabel('Full name').fill('Zainab Raza Khan');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Profile updated.')).toBeVisible();
  await page.getByTestId('user-menu-trigger').click();
  await expect(page.getByRole('menu')).toContainText('Zainab Raza Khan');
  await page.keyboard.press('Escape');

  await page.getByLabel('Current password').fill('not-my-password');
  await page.getByLabel('New password', { exact: true }).fill('Changed@123');
  await page.getByLabel('Confirm password').fill('Changed@123');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByText('Your current password is incorrect.')).toBeVisible();

  await page.getByLabel('Current password').fill('Password@123');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByText('Password updated.')).toBeVisible();

  await logout(page);
  await submitLogin(page, 'employee@acme.test', 'Changed@123');
  await expect(page).toHaveURL(/\/me$/);
});
