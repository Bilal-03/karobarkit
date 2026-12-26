import { expect, test } from '@playwright/test';

test.setTimeout(90_000);

test('billing workflow link keeps the wider toolkit accessible', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Everyday business, made simpler.' })).toBeVisible();
  await page.getByRole('link', { name: /3-step Quote → Invoice → Receipt workflow/ }).click();
  await expect(page).toHaveURL(/\/tools\?group=billing-documents#workflow/);
  await expect(page.getByRole('region', { name: 'Three-step billing workflow' })).toBeVisible();
  await page.getByRole('link', { name: /1\. Quotation/ }).click();
  await expect(page.locator('form[data-interactive="true"]')).toBeVisible();
});

test('income tax explains the extra cess on desktop and mobile', async ({ page }) => {
  await page.goto('/tools/income-tax-calculator');
  await page.getByRole('button', { name: 'Fill example' }).click();
  await page.locator('#salaryIncome').fill('1800000');
  await page.getByRole('button', { name: 'Calculate estimate' }).click();
  await expect(page.locator('.result-panel__value')).toHaveText('₹1,66,400.00');
  await expect(page.getByText('Health and education cess', { exact: true })).toBeVisible();
  await expect(page.getByText('₹6,400.00', { exact: true })).toBeVisible();
  await expect(page.getByText('Estimated balance after credit', { exact: true })).toBeVisible();
});
