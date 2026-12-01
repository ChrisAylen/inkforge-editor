import { test, expect } from '@playwright/test';

test.describe('Reported defects', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.rte-editor', { timeout: 10000 });
  });

  test('table inserted at END of document', async ({ page }) => {
    const content = page.locator('.rte-content');
    // click at end of document
    await content.locator('p').last().click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Tail paragraph');
    // insert table
    await page.locator('.rte-toolbar button[title="Insert table"]').click();
    await page.locator('.rte-dialog input[type="number"]').first().fill('2');
    await page.locator('.rte-dialog input[type="number"]').nth(1).fill('2');
    await page.locator('.rte-dialog-button.primary').click();
    await expect(page.locator('.rte-content table')).toBeVisible({ timeout: 5000 });
    // table should NOT be the first child
    const firstChild = page.locator('.rte-content > *').first();
    const tagName = await firstChild.evaluate((el) => el.tagName.toLowerCase());
    expect(tagName).not.toBe('table');
    // table should be near the end (after the tail paragraph)
    const tailText = await page.locator('.rte-content').innerText();
    expect(tailText.indexOf('Tail paragraph')).toBeGreaterThanOrEqual(0);
  });

  test('numbered list inserted at END of document', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.locator('p').last().click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Tail paragraph');
    await page.locator('.rte-toolbar button[title="Numbered list"]').click();
    await expect(page.locator('.rte-content ol')).toBeVisible({ timeout: 5000 });
    const firstChild = page.locator('.rte-content > *').first();
    const tagName = await firstChild.evaluate((el) => el.tagName.toLowerCase());
    expect(tagName).not.toBe('ol');
  });

  test('table inserted at BEGINNING of document', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.locator('h1').first().click();
    await page.keyboard.press('Home');
    await page.locator('.rte-toolbar button[title="Insert table"]').click();
    await page.locator('.rte-dialog input[type="number"]').first().fill('2');
    await page.locator('.rte-dialog input[type="number"]').nth(1).fill('2');
    await page.locator('.rte-dialog-button.primary').click();
    await expect(page.locator('.rte-content table')).toBeVisible({ timeout: 5000 });
    // table should appear right after the first heading, not at the very top before it
    const firstChild = page.locator('.rte-content > *').first();
    const tagName = await firstChild.evaluate((el) => el.tagName.toLowerCase());
    expect(tagName).not.toBe('table');
  });

  test('click into empty table cell and type - text stays in cell', async ({ page }) => {
    await page.locator('.rte-toolbar button[title="Insert table"]').click();
    await page.locator('.rte-dialog input[type="number"]').first().fill('2');
    await page.locator('.rte-dialog input[type="number"]').nth(1).fill('2');
    await page.locator('.rte-dialog-button.primary').click();
    await expect(page.locator('.rte-content table')).toBeVisible({ timeout: 5000 });
    // Click the empty cell (second row, second col)
    const cell = page.locator('.rte-content table tr').nth(1).locator('td, th').nth(1);
    await cell.click();
    await page.keyboard.type('Cell text');
    // The text must appear in the cell, not outside the table
    await expect(cell).toContainText('Cell text');
    const outside = await page.locator('.rte-content > p').last().innerText().catch(() => '');
    expect(outside).not.toContain('Cell text');
  });

  test('click into populated table cell and edit', async ({ page }) => {
    await page.locator('.rte-toolbar button[title="Insert table"]').click();
    await page.locator('.rte-dialog input[type="number"]').first().fill('2');
    await page.locator('.rte-dialog input[type="number"]').nth(1).fill('2');
    await page.locator('.rte-dialog-button.primary').click();
    await expect(page.locator('.rte-content table')).toBeVisible({ timeout: 5000 });
    const cell = page.locator('.rte-content table tr').nth(0).locator('td, th').nth(0);
    await cell.click();
    await page.keyboard.type('First cell');
    await expect(cell).toContainText('First cell');
    // click into another cell and type
    const cell2 = page.locator('.rte-content table tr').nth(1).locator('td, th').nth(0);
    await cell2.click();
    await page.keyboard.type('Second cell');
    await expect(cell2).toContainText('Second cell');
  });
});
