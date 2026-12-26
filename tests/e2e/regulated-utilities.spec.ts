import { expect, test } from '@playwright/test';

const configuredFlags = process.env.NEXT_PUBLIC_TOOL_FEATURE_FLAGS;
const waveEnabled =
  configuredFlags === undefined || configuredFlags.split(',').includes('regulated-utilities-wave');

test.describe('data-backed and regulated utilities wave', () => {
  test.beforeEach(() => {
    test.skip(!waveEnabled, 'Run this suite with regulated-utilities-wave enabled.');
  });

  test('publishes the five remaining tools under the unified categories', async ({ page }) => {
    await page.goto('/categories/gst-tax');
    await expect(page).toHaveURL(/\/tools\?group=gst-salary/);
    await expect(page.getByRole('heading', { name: 'GST Filing Due-date Calendar' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Depreciation Calculator' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Maharashtra Professional Tax Calculator' }),
    ).toBeVisible();

    await page.goto('/categories/business');
    await expect(page).toHaveURL(/\/tools\?group=pricing-business/);
    await expect(page.getByRole('heading', { name: 'MSME Late-payment Interest Calculator' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Currency Converter' })).toBeVisible();
  });

  test('calculates GST filing dates after the review date with a calm note', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-1440', 'Run once at the reference desktop width.');
    await page.clock.setFixedTime(new Date('2026-10-30T12:00:00Z'));
    await page.goto('/tools/gst-filing-due-date-calendar');
    await expect(page.getByText(/Reference rules · last reviewed/)).toBeVisible();
    await page.getByRole('button', { name: 'Fill example' }).click();
    await page.getByRole('button', { name: 'Calculate' }).click();
    await expect(page.locator('.result-panel__value')).not.toBeEmpty();
  });

  test('keeps currency conversion manual on mobile until a quote is explicitly requested', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-390', 'Run once at the reference mobile width.');
    await page.goto('/tools/currency-converter');
    await expect(page.locator('form[data-interactive="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'Fill example' }).click();
    await page.getByRole('button', { name: 'Calculate' }).click();
    await expect(page.getByText('12 USD', { exact: true })).toBeVisible();
    await expect(page.getByText('Manual rate · 1 INR = 0.012 USD', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Fetch dated ECB reference quote' })).toBeVisible();
  });
});
