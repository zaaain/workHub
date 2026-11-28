import { expect, test } from '@playwright/test';

import { login } from './fixtures';

test('layout adapts: mobile bottom nav + drawer, tablet icon rail, desktop full sidebar', async ({
  page,
  isMobile,
}) => {
  await login(page, 'admin@acme.test');
  await expect(page).toHaveURL(/\/app$/);

  if (isMobile) {
    await expect(page.getByTestId('sidebar')).toBeHidden();
    const bottom = page.getByTestId('bottom-nav');
    await expect(bottom).toBeVisible();
    await bottom.getByRole('button', { name: 'More' }).click();
    const drawer = page.getByRole('dialog');
    await expect(drawer.getByRole('link', { name: 'Accounting' })).toBeVisible();
    await drawer.getByRole('link', { name: 'Accounting' }).click();
    await expect(page).toHaveURL(/\/app\/accounting$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    return;
  }

  // Desktop (>=1024): full sidebar
  await expect(page.getByTestId('sidebar')).toHaveAttribute('data-collapsed', 'false');
  await expect(page.getByTestId('bottom-nav')).toBeHidden();

  // Tablet (640-1023): collapsed icon rail
  await page.setViewportSize({ width: 800, height: 1000 });
  await expect(page.getByTestId('sidebar')).toHaveAttribute('data-collapsed', 'true');
  await expect(page.getByTestId('bottom-nav')).toBeHidden();
});

test('language toggle switches to Urdu and RTL', async ({ page }) => {
  await login(page, 'employee@acme.test');
  await expect(page).toHaveURL(/\/me$/);
  await page
    .getByRole('button', { name: /Change language/ })
    .first()
    .click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
});
