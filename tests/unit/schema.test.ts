import { describe, it, expect } from 'vitest';
import { createTextNode } from '../../src/editor/types';
import { validateDocument, validateNode, validateMark, allowedChildren, NODE_SCHEMA, MARK_SCHEMA } from '../../src/editor/schema';

describe('schema', () => {
  it('validates a valid document', () => {
    const doc = {
      type: 'doc' as const,
      children: [
        { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode('Hello')] },
      ],
    };
    expect(validateDocument(doc)).toEqual([]);
  });

  it('rejects unknown node types', () => {
    const node = { type: 'unknown_type', attrs: {}, children: [] };
    const errors = validateNode(node as any);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects invalid heading level', () => {
    const node = { type: 'heading', attrs: { level: 9, align: 'left' }, children: [createTextNode('Title')] };
    const errors = validateNode(node as any);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects invalid paragraph indent', () => {
    const node = { type: 'paragraph', attrs: { align: 'left', indent: 99 }, children: [createTextNode('text')] };
    const errors = validateNode(node as any);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('validates marks', () => {
    expect(validateMark({ type: 'bold' })).toEqual([]);
    expect(validateMark({ type: 'italic' })).toEqual([]);
    expect(validateMark({ type: 'link', attrs: { href: 'https://example.com' } })).toEqual([]);
  });

  it('rejects invalid marks', () => {
    expect(validateMark({ type: 'unknown_mark' }).length).toBeGreaterThan(0);
  });

  it('rejects link without href', () => {
    expect(validateMark({ type: 'link', attrs: {} }).length).toBeGreaterThan(0);
  });

  it('allowedChildren returns children for table', () => {
    const children = allowedChildren('table');
    expect(children).toContain('table_row');
  });

  it('allowedChildren returns children for table_row', () => {
    const children = allowedChildren('table_row');
    expect(children).toContain('table_cell');
  });

  it('allowedChildren returns children for list', () => {
    const children = allowedChildren('list');
    expect(children).toContain('list_item');
  });

  it('has schemas for all node types', () => {
    expect(NODE_SCHEMA.doc).toBeDefined();
    expect(NODE_SCHEMA.paragraph).toBeDefined();
    expect(NODE_SCHEMA.heading).toBeDefined();
    expect(NODE_SCHEMA.blockquote).toBeDefined();
    expect(NODE_SCHEMA.code_block).toBeDefined();
    expect(NODE_SCHEMA.horizontal_rule).toBeDefined();
    expect(NODE_SCHEMA.list).toBeDefined();
    expect(NODE_SCHEMA.list_item).toBeDefined();
    expect(NODE_SCHEMA.table).toBeDefined();
    expect(NODE_SCHEMA.table_row).toBeDefined();
    expect(NODE_SCHEMA.table_cell).toBeDefined();
    expect(NODE_SCHEMA.image).toBeDefined();
    expect(NODE_SCHEMA.media).toBeDefined();
    expect(NODE_SCHEMA.mention).toBeDefined();
    expect(NODE_SCHEMA.hard_break).toBeDefined();
    expect(NODE_SCHEMA.text).toBeDefined();
  });

  it('has schemas for all mark types', () => {
    expect(MARK_SCHEMA.bold).toBeDefined();
    expect(MARK_SCHEMA.italic).toBeDefined();
    expect(MARK_SCHEMA.underline).toBeDefined();
    expect(MARK_SCHEMA.strikethrough).toBeDefined();
    expect(MARK_SCHEMA.superscript).toBeDefined();
    expect(MARK_SCHEMA.subscript).toBeDefined();
    expect(MARK_SCHEMA.code).toBeDefined();
    expect(MARK_SCHEMA.link).toBeDefined();
    expect(MARK_SCHEMA.color).toBeDefined();
    expect(MARK_SCHEMA.background).toBeDefined();
    expect(MARK_SCHEMA.fontFamily).toBeDefined();
    expect(MARK_SCHEMA.fontSize).toBeDefined();
  });
});
