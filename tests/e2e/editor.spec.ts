import { test, expect } from '@playwright/test';

test.describe('Rich Text Editor', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.rte-editor', { timeout: 10000 });
  });

  test('renders the editor with toolbar and content area', async ({ page }) => {
    await expect(page.locator('.rte-toolbar')).toBeVisible();
    await expect(page.locator('.rte-content')).toBeVisible();
    await expect(page.locator('.rte-status-bar')).toBeVisible();
  });

  test('displays initial content', async ({ page }) => {
    const content = page.locator('.rte-content');
    await expect(content).toContainText('Welcome');
  });

  test('typing into the editor updates the model', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.click();
    await page.keyboard.type('Hello from Playwright');
    await expect(content).toContainText('Hello from Playwright');
  });

  test('bold button applies bold formatting', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.click();
    await page.keyboard.press('End');
    await page.keyboard.type('Bold text');
    // Select all and bold
    await page.keyboard.press('Control+A');
    await page.locator('.rte-toolbar button[title="Bold (Ctrl+B)"]').click();
    // The text should now be bold — check the HTML output in the sidebar
    const output = page.locator('.demo-output');
    await expect(output).toContainText('<strong>');
  });

  test('undo and redo work', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.click();
    await page.keyboard.press('End');
    await page.keyboard.type('Undo test');
    await expect(content).toContainText('Undo test');
    // Undo
    await page.keyboard.press('Control+Z');
    // The text should be gone
    await expect(content).not.toContainText('Undo test');
  });

  test('toolbar buttons are visible', async ({ page }) => {
    await expect(page.locator('.rte-toolbar button[title*="Bold"]')).toBeVisible();
    await expect(page.locator('.rte-toolbar button[title*="Italic"]')).toBeVisible();
    await expect(page.locator('.rte-toolbar button[title*="Undo"]')).toBeVisible();
    await expect(page.locator('.rte-toolbar button[title*="Redo"]')).toBeVisible();
  });

  test('word count updates', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.click();
    await page.keyboard.press('End');
    await page.keyboard.type('one two three four five');
    const statusBar = page.locator('.rte-status-bar');
    await expect(statusBar).toContainText('words');
  });

  test('dark mode toggle works', async ({ page }) => {
    const darkButton = page.locator('.demo-header-actions button').first();
    await darkButton.click();
    const editor = page.locator('.rte-editor');
    await expect(editor).toHaveAttribute('data-theme', 'dark');
  });

  test('source view toggle works', async ({ page }) => {
    const sourceButton = page.locator('.rte-toolbar button[title="Toggle source view"]');
    await sourceButton.click();
    await expect(page.locator('.rte-source-editor')).toBeVisible();
    await page.locator('.rte-dialog-button.primary').click();
    await expect(page.locator('.rte-content')).toBeVisible();
  });

  test('fullscreen toggle works', async ({ page }) => {
    const fullscreenButton = page.locator('.rte-toolbar button[title="Fullscreen"]');
    await fullscreenButton.click();
    await expect(page.locator('.rte-editor')).toHaveClass(/rte-fullscreen/);
  });

  test('insert link dialog opens', async ({ page }) => {
    const linkButton = page.locator('.rte-toolbar button[title*="Insert link"]');
    await linkButton.click();
    await expect(page.locator('.rte-dialog')).toBeVisible();
    await expect(page.locator('.rte-dialog h2')).toContainText('Insert link');
  });

  test('insert image dialog opens', async ({ page }) => {
    const imageButton = page.locator('.rte-toolbar button[title="Insert image"]');
    await imageButton.click();
    await expect(page.locator('.rte-dialog')).toBeVisible();
    await expect(page.locator('.rte-dialog h2')).toContainText('Insert image');
  });

  test('insert table dialog opens', async ({ page }) => {
    const tableButton = page.locator('.rte-toolbar button[title="Insert table"]');
    await tableButton.click();
    await expect(page.locator('.rte-dialog')).toBeVisible();
    await expect(page.locator('.rte-dialog h2')).toContainText('Insert table');
  });

  test('slash command menu opens on /', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('/');
    // The slash menu should appear
    await expect(page.locator('.rte-slash-menu')).toBeVisible({ timeout: 5000 });
  });

  test('find/replace dialog opens with Ctrl+F', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.click();
    await page.keyboard.press('Control+F');
    await expect(page.locator('.rte-dialog')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('.rte-dialog h2')).toContainText('Find');
  });

  test('floating toolbar appears on text selection', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.click();
    // Select some text
    await page.keyboard.press('Shift+End');
    // Floating toolbar should appear
    await expect(page.locator('.rte-floating-toolbar')).toBeVisible({ timeout: 5000 });
  });

  test('inserting a table inserts at the cursor position', async ({ page }) => {
    const content = page.locator('.rte-content');
    // Click in the middle of the document (in the second paragraph)
    await content.locator('p').nth(1).click();
    // Open table dialog
    await page.locator('.rte-toolbar button[title="Insert table"]').click();
    await expect(page.locator('.rte-dialog')).toBeVisible();
    // Submit the dialog
    await page.locator('.rte-dialog input[type="number"]').first().fill('2');
    await page.locator('.rte-dialog input[type="number"]').nth(1).fill('2');
    await page.locator('.rte-dialog-button.primary').click();
    // The table should appear after the first paragraph, not at the top
    const table = page.locator('.rte-content table');
    await expect(table).toBeVisible({ timeout: 5000 });
    // The table should be inside the content, not at the very top
    const firstChild = page.locator('.rte-content > *').first();
    const tagName = await firstChild.evaluate((el) => el.tagName.toLowerCase());
    expect(tagName).not.toBe('table');
  });

  test('inserting a numbered list inserts at the cursor position', async ({ page }) => {
    const content = page.locator('.rte-content');
    // Click in the second paragraph (middle of document)
    await content.locator('p').nth(1).click();
    // Click numbered list button
    await page.locator('.rte-toolbar button[title="Numbered list"]').click();
    // The list should appear in the middle of the document, not at the top
    const list = page.locator('.rte-content ol');
    await expect(list).toBeVisible({ timeout: 5000 });
    const firstChild = page.locator('.rte-content > *').first();
    const tagName = await firstChild.evaluate((el) => el.tagName.toLowerCase());
    expect(tagName).not.toBe('ol');
  });

  test('table cell cursor positioning works', async ({ page }) => {
    // Insert a table first
    await page.locator('.rte-toolbar button[title="Insert table"]').click();
    await expect(page.locator('.rte-dialog')).toBeVisible();
    await page.locator('.rte-dialog input[type="number"]').first().fill('2');
    await page.locator('.rte-dialog input[type="number"]').nth(1).fill('2');
    await page.locator('.rte-dialog-button.primary').click();
    await expect(page.locator('.rte-content table')).toBeVisible({ timeout: 5000 });
    // Click on a specific cell (second cell of second row)
    const cell = page.locator('.rte-content table tr').nth(1).locator('td, th').nth(1);
    await cell.click();
    // Type text
    await page.keyboard.type('Hello cell');
    // The text should appear in the cell
    await expect(cell).toContainText('Hello cell');
  });

  test('mention menu opens on @', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('@');
    // The mention menu should appear
    await expect(page.locator('.rte-mention-menu')).toBeVisible({ timeout: 5000 });
  });
});
