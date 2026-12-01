import { test, expect } from '@playwright/test';

test.describe('Image toolbar', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.rte-editor', { timeout: 10000 });
  });

  test('insert image and show image toolbar', async ({ page }) => {
    // Insert an image via the image dialog
    await page.locator('.rte-toolbar button[title="Insert image"]').click();
    await page.locator('.rte-dialog input[type="url"]').fill('https://picsum.photos/400/300');
    await page.locator('.rte-dialog-button.primary').click();
    await expect(page.locator('.rte-content img')).toBeVisible({ timeout: 10000 });
    // Click the image to show the toolbar
    await page.locator('.rte-content img').click();
    await expect(page.locator('.rte-image-toolbar')).toBeVisible({ timeout: 5000 });
    // Toggle alignment to left
    await page.locator('.rte-image-toolbar button[title="Align left"]').click();
    await expect(page.locator('.rte-image-toolbar button[title="Align left"]')).toHaveClass(/active/);
    // Set alt text
    await page.locator('.rte-image-toolbar input[placeholder="Alt text"]').fill('Test image');
    await expect(page.locator('.rte-content img')).toHaveAttribute('alt', 'Test image');
    // Set caption
    await page.locator('.rte-image-toolbar input[placeholder="Caption"]').fill('My caption');
    await expect(page.locator('.rte-content figcaption')).toHaveText('My caption');
  });
});
