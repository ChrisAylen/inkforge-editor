import { describe, it, expect } from 'vitest';
import { applyMarkdownShortcut, applyMarkdownShortcutToDoc, MARKDOWN_SHORTCUTS } from '../../src/editor/markdown';
import { createTextNode } from '../../src/editor/types';

describe('markdown shortcuts', () => {
  it('detects heading shortcuts', () => {
    expect(applyMarkdownShortcut('# Title')?.type).toBe('heading');
    expect(applyMarkdownShortcut('## Subtitle')?.type).toBe('heading');
    expect(applyMarkdownShortcut('###### Deep')?.type).toBe('heading');
  });

  it('detects blockquote shortcut', () => {
    expect(applyMarkdownShortcut('> quote')?.type).toBe('blockquote');
  });

  it('detects code block shortcut', () => {
    expect(applyMarkdownShortcut('```')?.type).toBe('code_block');
  });

  it('detects bullet list shortcut', () => {
    expect(applyMarkdownShortcut('- item')?.type).toBe('list');
    expect(applyMarkdownShortcut('* item')?.type).toBe('list');
  });

  it('detects numbered list shortcut', () => {
    expect(applyMarkdownShortcut('1. item')?.type).toBe('list');
  });

  it('detects horizontal rule shortcut', () => {
    expect(applyMarkdownShortcut('---')?.type).toBe('horizontal_rule');
  });

  it('returns null for non-matching text', () => {
    expect(applyMarkdownShortcut('plain text')).toBeNull();
  });

  it('applyMarkdownShortcutToDoc converts block', () => {
    const doc = {
      type: 'doc' as const,
      children: [
        { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode('# Title')] },
      ],
    };
    const result = applyMarkdownShortcutToDoc(doc, [0], '# Title');
    expect(result).not.toBeNull();
    expect(result!.children[0].type).toBe('heading');
    expect(result!.children[0].attrs.level).toBe(1);
  });

  it('has shortcuts for all block types', () => {
    expect(MARKDOWN_SHORTCUTS.length).toBeGreaterThan(0);
  });
});
