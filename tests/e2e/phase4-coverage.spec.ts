import { test, expect } from '@playwright/test';

test.describe('Phase 4 coverage', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.rte-editor', { timeout: 10000 });
  });

  test('mouse placement: click mid-paragraph and type', async ({ page }) => {
    const content = page.locator('.rte-content');
    const para = content.locator('p').first();
    await para.click({ position: { x: 10, y: 10 } });
    await page.keyboard.type('INSERTED');
    // The inserted text should appear inside the first paragraph
    await expect(para).toContainText('INSERTED');
  });

  test('selection across elements: bold spans two paragraphs', async ({ page }) => {
    const content = page.locator('.rte-content');
    // Select from the first paragraph through the second
    await content.evaluate((el) => {
      const range = document.createRange();
      const firstP = el.querySelector('p')!;
      const secondP = el.querySelectorAll('p')[1];
      range.setStart(firstP.firstChild!, 0);
      range.setEnd(secondP.lastChild!, (secondP.lastChild!.textContent ?? '').length);
      const sel = window.getSelection()!;
      sel.removeAllRanges();
      sel.addRange(range);
    });
    await page.locator('.rte-toolbar button[title="Bold (Ctrl+B)"]').click();
    const html = await content.innerHTML();
    expect(html).toContain('<strong>');
  });

  test('empty table cell: typing inserts text into the cell', async ({ page }) => {
    await page.locator('.rte-toolbar button[title="Insert table"]').click();
    await expect(page.locator('.rte-dialog')).toBeVisible();
    await page.locator('.rte-dialog .rte-dialog-button.primary').click();
    await expect(page.locator('.rte-content table')).toBeVisible({ timeout: 5000 });
    const cell = page.locator('.rte-content td').first();
    await cell.click();
    await page.keyboard.type('empty cell text');
    await expect(cell).toContainText('empty cell text');
  });

  test('nested list: indent wraps content in a nested list', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    await content.click();
    await page.locator('.rte-toolbar button[title="Bullet list"]').click();
    await page.keyboard.type('parent item');
    // Indent to create a nested list
    await page.locator('.rte-toolbar button[title="Indent"]').click();
    await page.keyboard.type('child item');
    await expect(content.locator('ul ul')).toBeVisible({ timeout: 5000 });
    await expect(content).toContainText('child item');
  });

  test('structural changes + undo/redo: insert table then undo and redo', async ({ page }) => {
    const content = page.locator('.rte-content');
    await content.click();
    await page.keyboard.press('End');
    await page.locator('.rte-toolbar button[title="Insert table"]').click();
    await expect(page.locator('.rte-dialog')).toBeVisible();
    await page.locator('.rte-dialog .rte-dialog-button.primary').click();
    await expect(content.locator('table')).toBeVisible({ timeout: 5000 });
    // Undo the table insertion
    await page.keyboard.press('Control+Z');
    await expect(content.locator('table')).toHaveCount(0);
    // Redo
    await page.keyboard.press('Control+Y');
    await expect(content.locator('table')).toBeVisible();
  });

  test('HTML round trip: export then import preserves content', async ({ page }) => {
    const content = page.locator('.rte-content');
    // Export the current HTML
    await page.locator('.rte-status-bar-button[aria-label="Export HTML"]').click();
    await expect(page.locator('.rte-dialog[aria-label="Export HTML"]')).toBeVisible();
    const exported = await page.locator('.rte-dialog textarea').inputValue();
    await page.locator('.rte-dialog-button', { hasText: 'Close' }).click();
    // Import it back
    await page.locator('.rte-status-bar-button[aria-label="Import HTML"]').click();
    await expect(page.locator('.rte-dialog[aria-label="Import HTML"]')).toBeVisible();
    await page.locator('.rte-dialog textarea').fill(exported);
    await page.locator('.rte-dialog-button.primary').click();
    await expect(content).toContainText('Welcome');
    const after = await content.innerHTML();
    expect(after).toContain('<h1>');
  });

  test('track changes: reject an insertion removes it', async ({ page }) => {
    await page.locator('.rte-status-bar-button[aria-label="Toggle track changes"]').click();
    await page.locator('.rte-content').click();
    await page.keyboard.type('rejected text');
    await page.locator('.rte-status-bar-button[aria-label="Toggle track changes panel"]').click();
    await expect(page.locator('.rte-track-change')).toHaveCount(1);
    await page.locator('.rte-track-change .rte-comment-action', { hasText: 'Reject' }).click();
    await expect(page.locator('.rte-track-change')).toHaveCount(0);
    await expect(page.locator('.rte-content')).not.toContainText('rejected text');
  });

  test('keyboard navigation: Escape closes dialog', async ({ page }) => {
    await page.locator('.rte-toolbar button[title="Insert link (Ctrl+K)"]').click();
    await expect(page.locator('.rte-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.rte-dialog')).toHaveCount(0);
  });

  test('Google Docs paste: sanitized and cleaned', async ({ page }) => {
    const docsHtml = '<p class="c4" style="font-size:11pt"><span style="color:rgb(51,51,51)">Google Docs content</span></p>';
    await page.locator('.rte-content').click();
    await page.evaluate((html) => {
      const dt = new DataTransfer();
      dt.setData('text/html', html);
      dt.setData('text/plain', 'Google Docs content');
      const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt });
      document.querySelector('.rte-content')!.dispatchEvent(event);
    }, docsHtml);
    await expect(page.locator('.rte-content')).toContainText('Google Docs content');
    const html = await page.locator('.rte-content').innerHTML();
    expect(html).not.toContain('c4');
    expect(html).not.toContain('11pt');
  });

  test('help menu opens user guide dialog', async ({ page }) => {
    await page.locator('.demo-header-actions button', { hasText: 'Help' }).click();
    await expect(page.locator('.demo-help-dialog')).toBeVisible();
    await expect(page.locator('.demo-help-dialog')).toContainText('Keyboard shortcuts');
    await page.locator('.demo-help-close').click();
    await expect(page.locator('.demo-help-dialog')).toHaveCount(0);
  });

  test('multiple independent editor instances', async ({ page }) => {
    await page.goto('/?instances=2');
    await page.waitForSelector('.rte-editor', { timeout: 10000 });
    const editors = page.locator('.rte-editor');
    await expect(editors).toHaveCount(2);
    // Type into the first editor
    await page.locator('.rte-editor').first().locator('.rte-content').click();
    await page.keyboard.press('End');
    await page.keyboard.type('first instance text');
    // The second editor should be unaffected
    await expect(page.locator('.rte-editor').nth(1).locator('.rte-content')).not.toContainText('first instance text');
    await expect(page.locator('.rte-editor').first().locator('.rte-content')).toContainText('first instance text');
  });
});
