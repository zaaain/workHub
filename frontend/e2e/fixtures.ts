import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'Password@123';

export const ACCOUNTS = [
  { email: 'superadmin@workhub.test', role: 'SUPER_ADMIN', portal: '/admin' },
  { email: 'support@workhub.test', role: 'SUPPORT', portal: '/admin' },
  { email: 'admin@acme.test', role: 'COMPANY_ADMIN', portal: '/app' },
  { email: 'hr@acme.test', role: 'HR_MANAGER', portal: '/app' },
  { email: 'accounts@acme.test', role: 'ACCOUNTANT', portal: '/app' },
  { email: 'lead@acme.test', role: 'TEAM_LEAD', portal: '/app' },
  { email: 'employee@acme.test', role: 'EMPLOYEE', portal: '/me' },
  { email: 'admin@beta.test', role: 'COMPANY_ADMIN', portal: '/app' },
] as const;

/** Fill and submit the login form on the current page (must already be on /login). */
export async function submitLogin(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign in to WorkHub' })).toBeVisible();
  await submitLogin(page, email, password);
}
