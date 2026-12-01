import { describe, it, expect } from 'vitest';
import { Editor } from '../../src/editor/editor';
import { insertList, indent, outdent } from '../../src/editor/commands';

describe('nested lists', () => {
  it('indent wraps list item content in a nested list', () => {
    const editor = new Editor({ content: '<p>Item one</p>' });
    editor.runCommand(insertList('bullet'), 'list');
    const doc = editor.getDocument();
    const list = doc.children[0];
    expect(list.type).toBe('list');
    const item = list.children[0] as any;
    expect(item.type).toBe('list_item');
    // Indent
    editor.runCommand(indent(), 'indent');
    const doc2 = editor.getDocument();
    const item2 = doc2.children[0].children[0] as any;
    const nested = item2.children.find((c: any) => c.type === 'list');
    expect(nested).toBeTruthy();
    expect(nested.children[0].type).toBe('list_item');
  });

  it('outdent unwraps nested list', () => {
    const editor = new Editor({ content: '<ul><li><p>Item one</p></li></ul>' });
    // indent to create nested
    editor.runCommand(indent(), 'indent');
    const doc = editor.getDocument();
    const item = doc.children[0].children[0] as any;
    expect(item.children.some((c: any) => c.type === 'list')).toBe(true);
    // outdent
    editor.runCommand(outdent(), 'outdent');
    const doc2 = editor.getDocument();
    const item2 = doc2.children[0].children[0] as any;
    expect(item2.children.some((c: any) => c.type === 'list')).toBe(false);
  });
});
