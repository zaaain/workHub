import { expect, test } from '@playwright/test';

import { login, logout, navigate, submitLogin } from './fixtures';

/*
 * The module screens end to end. Each test stays in one page so the in-memory mock data created
 * by one portal is visible after signing in as someone else.
 */

test('a company requests a module, the super admin approves it, and it appears in the sidebar', async ({
  page,
}) => {
  // Super admin registers a small company (Team only).
  await login(page, 'superadmin@workhub.test');
  await navigate(page, '/admin/companies/new');
  await page.getByLabel('Company name').fill('Kappa Calls');
  await page.getByLabel('Company name').blur();
  await page.getByTestId('module-attendance').getByRole('checkbox').uncheck();
  await page.getByLabel('Full name').fill('Kamal Admin');
  await page.getByLabel('Email').fill('kamal@kappa.test');
  await page.getByLabel('Password').fill('Secret@123');
  await page.getByRole('button', { name: 'Register company' }).click();
  await expect(page.getByRole('heading', { name: 'Kappa Calls' })).toBeVisible();

  // Its admin asks for the Task Board.
  await logout(page);
  await submitLogin(page, 'kamal@kappa.test', 'Secret@123');
  const sidebar = page.getByTestId('sidebar');
  await expect(sidebar.getByRole('link', { name: 'Task Board' })).toHaveCount(0);
  await sidebar.getByRole('link', { name: 'Modules & Plan' }).click();
  await expect(page.getByTestId('market-inventory')).toContainText('Coming soon');
  await page.getByTestId('market-tasks').getByRole('checkbox').check();
  await expect(page.getByTestId('request-fee')).toHaveText('PKR 9,000');
  await page.getByLabel('Note to WorkHub').fill('We need a board for the floor.');
  await page.getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByText('Request sent.', { exact: false })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'waiting for approval' })).toBeVisible();

  // The super admin approves it from the dashboard banner.
  await logout(page);
  await submitLogin(page, 'superadmin@workhub.test');
  await page.getByTestId('pending-requests').click();
  const card = page.locator('[data-testid^="request-"]').filter({ hasText: 'Kappa Calls' });
  await card.getByRole('button', { name: 'Approve' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Request approved.', { exact: false })).toBeVisible();

  // The module is now in the company's sidebar.
  await logout(page);
  await submitLogin(page, 'kamal@kappa.test', 'Secret@123');
  await expect(page.getByTestId('sidebar').getByRole('link', { name: 'Task Board' })).toBeVisible();
});

test('task board: drag a card with the keyboard and comment on it', async ({ page }) => {
  await login(page, 'employee@acme.test');
  await page.getByTestId('sidebar').getByRole('link', { name: 'Task Board' }).click();
  const todo = page.getByTestId('count-todo');
  const inProgress = page.getByTestId('count-in_progress');
  const before = Number(await inProgress.textContent());
  const card = page.getByTestId('task-OPS-2');
  await card.focus();
  // dnd-kit's keyboard sensor: Space picks up, arrows move, Space drops (one frame per step).
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.press('Space');
  await expect(page.getByTestId('column-in_progress').getByTestId('task-OPS-2')).toBeVisible();
  await expect(inProgress).toHaveText(String(before + 1));
  await expect(todo).not.toHaveText('0');

  await page.getByTestId('task-OPS-2').click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByRole('textbox', { name: 'Add a comment' })
    .fill('Starting with the morning shift.');
  await dialog.getByRole('button', { name: 'Add a comment' }).click();
  await expect(dialog.getByText('Starting with the morning shift.')).toBeVisible();
});

test('leave: an employee requests, the admin approves', async ({ page }) => {
  await login(page, 'employee@acme.test');
  await page.getByTestId('sidebar').getByRole('link', { name: 'Leave' }).click();
  await expect(page.getByTestId('balance-casual')).toContainText('10');
  await page.getByLabel('Type').selectOption('casual');
  await page.getByLabel('Reason').fill('Bank work');
  await page.getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByText(/Request sent for/)).toBeVisible();

  await logout(page);
  await submitLogin(page, 'admin@acme.test');
  await expect(page).toHaveURL(/\/app$/);
  await navigate(page, '/app/hr/leave');
  const row = page.getByRole('row').filter({ hasText: 'Bank work' });
  await row.getByRole('button', { name: 'Approve' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Leave approved.')).toBeVisible();
});

test('payroll: run, finalize and pay; the employee downloads the PDF payslip', async ({ page }) => {
  await login(page, 'admin@acme.test');
  await page.getByTestId('sidebar').getByRole('link', { name: 'Payroll' }).click();
  await page.getByRole('button', { name: 'Calculate payroll' }).click();
  await expect(page.getByRole('heading', { name: /^Payroll · / })).toBeVisible();
  await page.getByRole('button', { name: 'Finalize' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Finalize' }).click();
  await expect(page.getByText(/Payroll finalized/)).toBeVisible();
  await page.getByRole('button', { name: 'Mark as paid' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Mark as paid' }).click();
  await expect(page.getByText('Payroll marked as paid.')).toBeVisible();

  await logout(page);
  await submitLogin(page, 'employee@acme.test');
  await expect(page).toHaveURL(/\/me$/);
  await navigate(page, '/me/payslips');
  await expect(page.getByTestId('payslip-card')).toHaveCount(2);
  const download = page.waitForEvent('download');
  await page
    .getByTestId('payslip-card')
    .first()
    .getByRole('button', { name: 'Download PDF' })
    .click();
  expect((await download).suggestedFilename()).toMatch(/^payslip-ACM-\d{4}-\d{4}-\d{2}\.pdf$/);
});

test('accounting: post a balanced voucher; the trial balance still agrees', async ({ page }) => {
  await login(page, 'admin@acme.test');
  await expect(page).toHaveURL(/\/app$/);
  await navigate(page, '/app/accounting/vouchers');
  await page.getByRole('button', { name: 'New voucher' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Voucher type').selectOption('payment');
  await dialog.getByLabel('Narration').fill('Generator diesel');
  await dialog.getByLabel('Line 1 account').selectOption({ label: '0504 · Utilities' });
  await dialog.getByLabel('Line 1 debit').fill('12500');
  await dialog.getByLabel('Line 2 account').selectOption({ label: '010101 · Cash In Hand' });
  await dialog.getByLabel('Line 2 credit').fill('12000');
  await expect(dialog.getByTestId('voucher-totals')).toContainText('Difference PKR 500');
  await dialog.getByRole('button', { name: 'Post voucher' }).click();
  await expect(dialog.getByText('Debits and credits must be equal')).toBeVisible();
  await dialog.getByLabel('Line 2 credit').fill('12500');
  await expect(dialog.getByTestId('voucher-totals')).toContainText('Balanced');
  await dialog.getByRole('button', { name: 'Post voucher' }).click();
  await expect(page.getByText(/Voucher PV-\d{4} posted/)).toBeVisible();

  await navigate(page, '/app/accounting/reports?tab=trial');
  await expect(page.getByText('Debits equal credits ✓')).toBeVisible();
});

test('documents: an employee uploads a PDF, HR sees it on their file', async ({ page }) => {
  await login(page, 'employee@acme.test');
  await expect(page).toHaveURL(/\/me$/);
  await navigate(page, '/me/documents');
  await page.getByLabel('Category').selectOption('identity');
  await page.locator('input[type=file]').setInputFiles({
    name: 'cnic.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n%test\n'),
  });
  await expect(page.getByText('cnic.pdf uploaded.')).toBeVisible();
  await expect(page.getByTestId('document-row')).toHaveCount(1);

  await logout(page);
  await submitLogin(page, 'admin@acme.test');
  await expect(page).toHaveURL(/\/app$/);
  await navigate(page, '/app/hr/usr_acme_emp');
  await page.getByRole('tab', { name: 'Documents' }).click();
  await expect(page.getByTestId('document-row')).toContainText('cnic.pdf');
});

test('chat: employees post in channels but not in announcements', async ({ page }) => {
  await login(page, 'employee@acme.test');
  await page.getByTestId('sidebar').getByRole('link', { name: 'Chat' }).click();
  await page.getByTestId('channel-Announcements').click();
  await expect(page.getByText('Only admins and managers can post here.')).toBeVisible();
  await page.getByTestId('channel-General').click();
  await page
    .getByRole('textbox', { name: 'Message', exact: true })
    .fill('Assalam o alaikum, team!');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByTestId('messages')).toContainText('Assalam o alaikum, team!');
});
