import { test, expect } from '@playwright/test';

test.describe('Defect deep-dive', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.rte-editor', { timeout: 10000 });
  });

  test('caret lands inside clicked cell (selection anchor path)', async ({ page }) => {
    await page.locator('.rte-toolbar button[title="Insert table"]').click();
    await page.locator('.rte-dialog input[type="number"]').first().fill('2');
    await page.locator('.rte-dialog input[type="number"]').nth(1).fill('2');
    await page.locator('.rte-dialog-button.primary').click();
    await expect(page.locator('.rte-content table')).toBeVisible({ timeout: 5000 });
    const cell = page.locator('.rte-content table tr').nth(1).locator('td, th').nth(1);
    await cell.click();
    // Check where the caret is via JS
    const info = await page.evaluate(() => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return null;
      const node = sel.anchorNode;
      const el = node instanceof Element ? node : node?.parentElement;
      return {
        tag: el?.tagName.toLowerCase(),
        inCell: el?.closest('td, th') !== null,
        cellText: el?.closest('td, th')?.textContent,
      };
    });
    expect(info?.inCell).toBe(true);
  });

  test('typing in empty cell keeps caret in cell', async ({ page }) => {
    await page.locator('.rte-toolbar button[title="Insert table"]').click();
    await page.locator('.rte-dialog input[type="number"]').first().fill('2');
    await page.locator('.rte-dialog input[type="number"]').nth(1).fill('2');
    await page.locator('.rte-dialog-button.primary').click();
    await expect(page.locator('.rte-content table')).toBeVisible({ timeout: 5000 });
    const cell = page.locator('.rte-content table tr').nth(1).locator('td, th').nth(1);
    await cell.click();
    await page.keyboard.type('x');
    const info = await page.evaluate(() => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return null;
      const node = sel.anchorNode;
      const el = node instanceof Element ? node : node?.parentElement;
      return { inCell: el?.closest('td, th') !== null, cellText: el?.closest('td, th')?.textContent };
    });
    expect(info?.inCell).toBe(true);
    await expect(cell).toContainText('x');
  });

  test('numbered list inserted in nested list context', async ({ page }) => {
    const content = page.locator('.rte-content');
    // create a bullet list first
    await content.locator('p').nth(1).click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('New bullet');
    await page.locator('.rte-toolbar button[title="Bullet list"]').click();
    // the new paragraph should now be a list item inside a ul
    await expect(page.locator('.rte-content ul li', { hasText: 'New bullet' })).toBeVisible({ timeout: 5000 });
    // now press Enter to create a new item, then numbered list
    await page.keyboard.press('Enter');
    await page.keyboard.type('New numbered');
    await page.locator('.rte-toolbar button[title="Numbered list"]').click();
    await expect(page.locator('.rte-content ol li', { hasText: 'New numbered' })).toBeVisible({ timeout: 5000 });
  });

  test('toolbar selection preserved: bold after clicking toolbar', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.locator('p').nth(1).click();
    await page.keyboard.press('Home');
    // select some text
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    // click bold
    await page.locator('.rte-toolbar button[title="Bold (Ctrl+B)"]').click();
    // the bold mark should be applied to the selected text
    const strong = page.locator('.rte-content strong');
    await expect(strong.first()).toBeVisible({ timeout: 5000 });
  });
});
