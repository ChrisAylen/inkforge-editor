/**
 * Markdown shortcuts.
 *
 * Recognises markdown-style triggers at the start of a block and converts
 * the block accordingly.
 */
import type { Doc } from './types';
import { cloneDoc } from './model';

export interface MarkdownShortcut {
  /** Regex matching the trigger at the start of a line. */
  pattern: RegExp;
  /** Transform the text after the trigger. */
  transform: (text: string) => { type: string; attrs?: Record<string, any>; text: string };
}

export const MARKDOWN_SHORTCUTS: MarkdownShortcut[] = [
  {
    pattern: /^#\s+(.*)$/,
    transform: (text) => ({ type: 'heading', attrs: { level: 1 }, text }),
  },
  {
    pattern: /^##\s+(.*)$/,
    transform: (text) => ({ type: 'heading', attrs: { level: 2 }, text }),
  },
  {
    pattern: /^###\s+(.*)$/,
    transform: (text) => ({ type: 'heading', attrs: { level: 3 }, text }),
  },
  {
    pattern: /^####\s+(.*)$/,
    transform: (text) => ({ type: 'heading', attrs: { level: 4 }, text }),
  },
  {
    pattern: /^#####\s+(.*)$/,
    transform: (text) => ({ type: 'heading', attrs: { level: 5 }, text }),
  },
  {
    pattern: /^######\s+(.*)$/,
    transform: (text) => ({ type: 'heading', attrs: { level: 6 }, text }),
  },
  {
    pattern: /^>\s+(.*)$/,
    transform: (text) => ({ type: 'blockquote', text }),
  },
  {
    pattern: /^```\s*(.*)$/,
    transform: (text) => ({ type: 'code_block', attrs: { language: 'plaintext' }, text }),
  },
  {
    pattern: /^(-|\*)\s+(.*)$/,
    transform: (text) => ({ type: 'list', attrs: { listType: 'bullet', start: 1 }, text }),
  },
  {
    pattern: /^(\d+)\.\s+(.*)$/,
    transform: (text) => ({ type: 'list', attrs: { listType: 'numbered', start: 1 }, text }),
  },
  {
    pattern: /^---+\s*$/,
    transform: () => ({ type: 'horizontal_rule', text: '' }),
  },
];

/**
 * Try to apply a markdown shortcut to the given text.
 * Returns the transformed block (type, attrs, text) or null if no shortcut matched.
 */
export function applyMarkdownShortcut(text: string): { type: string; attrs?: Record<string, any>; text: string } | null {
  const trimmed = text.trim();
  for (const shortcut of MARKDOWN_SHORTCUTS) {
    const match = shortcut.pattern.exec(trimmed);
    if (match) {
      const captured = match.slice(1).join(' ').trim();
      return shortcut.transform(captured);
    }
  }
  return null;
}

/**
 * Apply a markdown shortcut to a document block. Pure.
 * Returns the new doc or the original doc if no shortcut matched.
 */
export function applyMarkdownShortcutToDoc(doc: Doc, blockPath: number[], text: string): Doc | null {
  const result = applyMarkdownShortcut(text);
  if (!result) return null;
  const newDoc = cloneDoc(doc);
  const block = newDoc.children[blockPath[0]];
  if (!block || block.type === 'text') return null;
  if (result.type === 'horizontal_rule') {
    newDoc.children[blockPath[0]] = { type: 'horizontal_rule', attrs: {}, children: [] };
    return newDoc;
  }
  if (result.type === 'blockquote') {
    newDoc.children[blockPath[0]] = {
      type: 'blockquote',
      attrs: {},
      children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [{ type: 'text', text: result.text, marks: [] }] }],
    };
    return newDoc;
  }
  if (result.type === 'list') {
    newDoc.children[blockPath[0]] = {
      type: 'list',
      attrs: { listType: result.attrs?.listType ?? 'bullet', start: result.attrs?.start ?? 1 },
      children: [{
        type: 'list_item',
        attrs: { checked: false },
        children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [{ type: 'text', text: result.text, marks: [] }] }],
      }],
    };
    return newDoc;
  }
  if (result.type === 'code_block') {
    newDoc.children[blockPath[0]] = {
      type: 'code_block',
      attrs: { language: result.attrs?.language ?? 'plaintext' },
      children: [{ type: 'text', text: result.text, marks: [] }],
    };
    return newDoc;
  }
  // heading
  newDoc.children[blockPath[0]] = {
    type: 'heading',
    attrs: { level: result.attrs?.level ?? 1, align: 'left' },
    children: [{ type: 'text', text: result.text, marks: [] }],
  };
  return newDoc;
}
