import { test, expect } from '@playwright/test';

test.describe('Markdown shortcuts', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.rte-editor', { timeout: 10000 });
  });

  test('# converts to heading 1', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.locator('p').nth(1).click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('# Title');
    await page.keyboard.press(' ');
    await expect(page.locator('.rte-content h1', { hasText: 'Title' })).toBeVisible({ timeout: 5000 });
  });

  test('- converts to bullet list', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.locator('p').nth(1).click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('- Item');
    await page.keyboard.press(' ');
    await expect(page.locator('.rte-content ul li', { hasText: 'Item' })).toBeVisible({ timeout: 5000 });
  });

  test('task checkbox toggles via click', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.locator('p').nth(1).click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Task item');
    await page.locator('.rte-toolbar button[title="Task list"]').click();
    const checkbox = page.locator('.rte-content li input[type="checkbox"]').first();
    await expect(checkbox).toBeVisible({ timeout: 5000 });
    await expect(checkbox).not.toBeChecked();
    await checkbox.click();
    await expect(checkbox).toBeChecked({ timeout: 5000 });
  });
});
