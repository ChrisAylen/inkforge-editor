import { test, expect } from '@playwright/test';

test.describe('Clipboard and dialog selection preservation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.rte-editor', { timeout: 10000 });
  });

  test('paste Word-style HTML is sanitized and cleaned', async ({ page }) => {
    const wordHtml = '<p class="MsoNormal" style="font-family:Calibri"><span style="color:#333">Word content</span></p>';
    await page.locator('.rte-content').click();
    // Set clipboard and paste
    await page.evaluate((html) => {
      const dt = new DataTransfer();
      dt.setData('text/html', html);
      dt.setData('text/plain', 'Word content');
      const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt });
      document.querySelector('.rte-content')!.dispatchEvent(event);
    }, wordHtml);
    // The content should contain the text but not Word-specific markup
    await expect(page.locator('.rte-content')).toContainText('Word content');
    const html = await page.locator('.rte-content').innerHTML();
    expect(html).not.toContain('MsoNormal');
    expect(html).not.toContain('Calibri');
  });

  test('dialog selection preservation: insert link keeps caret position', async ({ page }) => {
    // Clear content and type fresh text
    await page.locator('.rte-content').click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    await page.keyboard.type('link this text');
    // Select only the typed text
    await page.locator('.rte-content').evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection()!;
      sel.removeAllRanges();
      sel.addRange(range);
    });
    // Open link dialog
    await page.locator('.rte-toolbar button[title="Insert link (Ctrl+K)"]').click();
    await expect(page.locator('.rte-dialog')).toBeVisible();
    await page.locator('.rte-dialog input[type="url"]').fill('https://example.com');
    await page.locator('.rte-dialog-button.primary').click();
    // The link should be inserted
    await expect(page.locator('.rte-content a[href="https://example.com"]')).toBeVisible();
  });

  test('Ctrl+Z undo after dialog insertion restores previous state', async ({ page }) => {
    await page.locator('.rte-content').click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    await page.keyboard.type('before dialog');
    // Select only the typed text
    await page.locator('.rte-content').evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection()!;
      sel.removeAllRanges();
      sel.addRange(range);
    });
    await page.locator('.rte-toolbar button[title="Insert link (Ctrl+K)"]').click();
    await page.locator('.rte-dialog input[type="url"]').fill('https://example.com');
    await page.locator('.rte-dialog-button.primary').click();
    await expect(page.locator('.rte-content a')).toBeVisible();
    // Undo
    await page.keyboard.press('Control+z');
    await expect(page.locator('.rte-content a')).toHaveCount(0);
  });
});
