import { test, expect } from '@playwright/test';

test.describe('Phase 3 features', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.rte-editor', { timeout: 10000 });
  });

  test('comments panel: add and resolve a comment', async ({ page }) => {
    await page.locator('.rte-status-bar-button[aria-label="Toggle comments"]').click();
    await expect(page.locator('.rte-comments-panel')).toBeVisible();
    await page.locator('.rte-comments-input textarea').fill('Please review this section');
    await page.locator('.rte-comments-input button.primary').click();
    await expect(page.locator('.rte-comment')).toHaveCount(1);
    await expect(page.locator('.rte-comment-text')).toHaveText('Please review this section');
    await page.locator('.rte-comment-action', { hasText: 'Resolve' }).click();
    await expect(page.locator('.rte-comment')).toHaveClass(/resolved/);
  });

  test('track changes: toggle and accept an insertion', async ({ page }) => {
    await page.locator('.rte-status-bar-button[aria-label="Toggle track changes"]').click();
    await expect(page.locator('.rte-status-bar-button.active')).toHaveText(/Tracking/);
    // Type into the content to create a tracked insertion
    await page.locator('.rte-content').click();
    await page.keyboard.type('tracked text');
    await page.locator('.rte-status-bar-button[aria-label="Toggle track changes panel"]').click();
    await expect(page.locator('.rte-track-changes-panel')).toBeVisible();
    await expect(page.locator('.rte-track-change')).toHaveCount(1);
    await page.locator('.rte-track-change .rte-comment-action', { hasText: 'Accept' }).click();
    await expect(page.locator('.rte-track-change')).toHaveCount(0);
  });

  test('import/export: export dialog shows HTML and copy button', async ({ page }) => {
    await page.locator('.rte-status-bar-button[aria-label="Export HTML"]').click();
    await expect(page.locator('.rte-dialog[aria-label="Export HTML"]')).toBeVisible();
    await expect(page.locator('.rte-dialog textarea')).toContainText('<h1>');
    await page.locator('.rte-dialog-button', { hasText: 'Close' }).click();
    await expect(page.locator('.rte-dialog[aria-label="Export HTML"]')).toHaveCount(0);
  });

  test('import: import HTML replaces content', async ({ page }) => {
    await page.locator('.rte-status-bar-button[aria-label="Import HTML"]').click();
    await expect(page.locator('.rte-dialog[aria-label="Import HTML"]')).toBeVisible();
    await page.locator('.rte-dialog textarea').fill('<h2>Imported heading</h2><p>Imported paragraph</p>');
    await page.locator('.rte-dialog-button.primary').click();
    await expect(page.locator('.rte-content h2')).toHaveText('Imported heading');
    await expect(page.locator('.rte-content p')).toContainText('Imported paragraph');
  });

  test('distraction-free: hides toolbar and status bar', async ({ page }) => {
    await page.locator('.rte-toolbar button[title="Distraction-free mode"]').click();
    await expect(page.locator('.rte-toolbar')).toHaveCount(0);
    await expect(page.locator('.rte-status-bar')).toHaveCount(0);
    await expect(page.locator('.rte-editor.rte-distraction-free')).toBeVisible();
  });

  test('table toolbar: click cell shows alignment and background controls', async ({ page }) => {
    // Insert a table
    await page.locator('.rte-toolbar button[title="Insert table"]').click();
    await page.locator('.rte-dialog .rte-dialog-button.primary').click();
    await page.waitForTimeout(500);
    // Click inside the first cell
    await page.locator('.rte-content td').first().click();
    await expect(page.locator('.rte-image-toolbar[aria-label="Table options"]')).toBeVisible({ timeout: 5000 });
    // Toggle alignment
    await page.locator('.rte-image-toolbar button[title="Align center"]').click();
    await expect(page.locator('.rte-image-toolbar button[title="Align center"]')).toHaveClass(/active/);
  });

  test('slash menu: arrow keys navigate and Enter selects', async ({ page }) => {
    await page.locator('.rte-content').click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('/');
    await expect(page.locator('.rte-slash-menu')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    // Menu should close and a block should be inserted
    await expect(page.locator('.rte-slash-menu')).toHaveCount(0);
  });

  test('autosave recovery prompt appears after reload', async ({ page }) => {
    // Type some content and wait for autosave (delay 2000ms)
    await page.locator('.rte-content').click();
    await page.keyboard.type('Recovery test content');
    await page.waitForTimeout(3000);
    // Reload the page
    await page.reload();
    await page.waitForSelector('.rte-editor', { timeout: 10000 });
    // Recovery prompt should appear
    await expect(page.locator('.rte-autosave-recovery')).toBeVisible({ timeout: 10000 });
    // Click Restore
    await page.locator('.rte-autosave-recovery button.primary').click();
    await expect(page.locator('.rte-content')).toContainText('Recovery test content');
  });
});
