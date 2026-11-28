import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'Password@123';

/** The three demo accounts: one per portal. */
export const ACCOUNTS = [
  { email: 'superadmin@workhub.test', name: 'Sana', portal: '/admin' },
  { email: 'admin@acme.test', name: 'Ayesha', portal: '/app' },
  { email: 'employee@acme.test', name: 'Zainab', portal: '/me' },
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

/** Sign out through the user menu (stays in the same page, so mock data is kept). */
export async function logout(page: Page) {
  await page.getByTestId('user-menu-trigger').click();
  await page.getByTestId('logout').click();
  await expect(page).toHaveURL(/\/login$/);
}

/**
 * Client-side navigation without reloading the page. E2E runs the mocks in memory, so a full
 * reload (`page.goto`) would reset data created earlier in the test.
 */
export async function navigate(page: Page, path: string) {
  await page.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}
