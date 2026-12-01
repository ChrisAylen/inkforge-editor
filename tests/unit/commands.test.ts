import { describe, it, expect } from 'vitest';
import type { Doc, Selection } from '../../src/editor/types';
import { createTextNode } from '../../src/editor/types';
import {
  toggleMark, setMark, clearFormatting, setAlignment, setIndent, indent, outdent,
  setBlockType, insertHorizontalRule, insertList, removeList, toggleTask,
  insertLink, removeLink, insertImage, insertMedia, updateImage,
  insertTable, addTableRowAfter, removeTableRow, addTableColumnAfter, removeTableColumn,
  mergeTableCells, toggleHeaderRow, setCellAlign, setCellBackground, resizeColumn,
  insertMention, selectAll, insertParagraphAfter, removeBlock, splitBlock,
} from '../../src/editor/commands';

function makeDoc(): Doc {
  return {
    type: 'doc',
    children: [
      { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode('Hello world')] },
      { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode('Second paragraph')] },
    ],
  };
}

function sel(path: number[], offset = 0): Selection {
  return { anchor: { path, offset }, focus: { path, offset } };
}

describe('commands - inline formatting', () => {
  it('toggleMark adds bold to a text node', () => {
    const doc = makeDoc();
    const result = toggleMark('bold')({ doc, selection: sel([0, 0], 0) });
    const textNode = result.doc.children[0].children[0] as any;
    expect(textNode.marks.some((m: any) => m.type === 'bold')).toBe(true);
  });

  it('toggleMark removes bold if already present', () => {
    const doc = makeDoc();
    const textNode = doc.children[0].children[0] as any;
    textNode.marks = [{ type: 'bold' }];
    const result = toggleMark('bold')({ doc, selection: sel([0, 0], 0) });
    const updated = result.doc.children[0].children[0] as any;
    expect(updated.marks.some((m: any) => m.type === 'bold')).toBe(false);
  });

  it('setMark sets color on text node', () => {
    const doc = makeDoc();
    const result = setMark('color', { value: '#ff0000' })({ doc, selection: sel([0, 0], 0) });
    const textNode = result.doc.children[0].children[0] as any;
    expect(textNode.marks.some((m: any) => m.type === 'color' && m.attrs.value === '#ff0000')).toBe(true);
  });

  it('clearFormatting removes all marks', () => {
    const doc = makeDoc();
    const textNode = doc.children[0].children[0] as any;
    textNode.marks = [{ type: 'bold' }, { type: 'italic' }];
    const result = clearFormatting()({ doc, selection: sel([0, 0], 0) });
    const updated = result.doc.children[0].children[0] as any;
    expect(updated.marks).toEqual([]);
  });

  it('setAlignment sets alignment on paragraph', () => {
    const doc = makeDoc();
    const result = setAlignment('center')({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children[0].attrs.align).toBe('center');
  });

  it('setIndent sets indent on paragraph', () => {
    const doc = makeDoc();
    const result = setIndent(3)({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children[0].attrs.indent).toBe(3);
  });

  it('indent increments indent', () => {
    const doc = makeDoc();
    const result = indent()({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children[0].attrs.indent).toBe(1);
  });

  it('outdent decrements indent', () => {
    const doc = makeDoc();
    (doc.children[0] as any).attrs.indent = 2;
    const result = outdent()({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children[0].attrs.indent).toBe(1);
  });
});

describe('commands - block formatting', () => {
  it('setBlockType converts paragraph to heading', () => {
    const doc = makeDoc();
    const result = setBlockType('heading', { level: 2 })({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children[0].type).toBe('heading');
    expect(result.doc.children[0].attrs.level).toBe(2);
  });

  it('setBlockType converts paragraph to blockquote', () => {
    const doc = makeDoc();
    const result = setBlockType('blockquote')({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children[0].type).toBe('blockquote');
  });

  it('setBlockType converts paragraph to code_block', () => {
    const doc = makeDoc();
    const result = setBlockType('code_block')({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children[0].type).toBe('code_block');
  });

  it('insertHorizontalRule adds a rule after the block', () => {
    const doc = makeDoc();
    const result = insertHorizontalRule()({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children.some((b) => b.type === 'horizontal_rule')).toBe(true);
  });

  it('insertList wraps block in a list', () => {
    const doc = makeDoc();
    const result = insertList('bullet')({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children[0].type).toBe('list');
    expect(result.doc.children[0].children[0].type).toBe('list_item');
  });

  it('removeList unwraps list', () => {
    const doc = makeDoc();
    const result1 = insertList('bullet')({ doc, selection: sel([0, 0], 0) });
    const result2 = removeList()({ doc: result1.doc, selection: sel([0, 0, 0, 0], 0) });
    expect(result2.doc.children[0].type).toBe('paragraph');
  });

  it('toggleTask toggles checked on list item', () => {
    const doc = makeDoc();
    const result1 = insertList('task')({ doc, selection: sel([0, 0], 0) });
    const result2 = toggleTask()({ doc: result1.doc, selection: sel([0, 0, 0, 0], 0) });
    const item = result2.doc.children[0].children[0] as any;
    expect(item.attrs.checked).toBe(true);
  });
});

describe('commands - links', () => {
  it('insertLink adds link mark', () => {
    const doc = makeDoc();
    const result = insertLink('https://example.com')({ doc, selection: sel([0, 0], 0) });
    const textNode = result.doc.children[0].children[0] as any;
    expect(textNode.marks.some((m: any) => m.type === 'link' && m.attrs.href === 'https://example.com')).toBe(true);
  });

  it('insertLink rejects unsafe URLs', () => {
    const doc = makeDoc();
    const result = insertLink('javascript:alert(1)')({ doc, selection: sel([0, 0], 0) });
    const textNode = result.doc.children[0].children[0] as any;
    expect(textNode.marks.some((m: any) => m.type === 'link')).toBe(false);
  });

  it('removeLink removes link mark', () => {
    const doc = makeDoc();
    const textNode = doc.children[0].children[0] as any;
    textNode.marks = [{ type: 'link', attrs: { href: 'https://example.com' } }];
    const result = removeLink()({ doc, selection: sel([0, 0], 0) });
    const updated = result.doc.children[0].children[0] as any;
    expect(updated.marks.some((m: any) => m.type === 'link')).toBe(false);
  });
});

describe('commands - images and media', () => {
  it('insertImage adds an image block', () => {
    const doc = makeDoc();
    const result = insertImage('https://example.com/img.png')({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children.some((b) => b.type === 'image')).toBe(true);
  });

  it('insertImage rejects unsafe URLs', () => {
    const doc = makeDoc();
    const result = insertImage('javascript:alert(1)')({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children.some((b) => b.type === 'image')).toBe(false);
  });

  it('insertMedia adds a media block', () => {
    const doc = makeDoc();
    const result = insertMedia('https://example.com/video.mp4', 'video')({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children.some((b) => b.type === 'media')).toBe(true);
  });

  it('updateImage updates image attrs', () => {
    const doc = makeDoc();
    const result1 = insertImage('https://example.com/img.png')({ doc, selection: sel([0, 0], 0) });
    const imageIndex = result1.doc.children.findIndex((b) => b.type === 'image');
    const result2 = updateImage({ width: 400 })({ doc: result1.doc, selection: sel([imageIndex], 0) });
    const image = result2.doc.children[imageIndex] as any;
    expect(image.attrs.width).toBe(400);
  });
});

describe('commands - tables', () => {
  it('insertTable adds a table', () => {
    const doc = makeDoc();
    const result = insertTable(2, 3)({ doc, selection: sel([0, 0], 0) });
    const table = result.doc.children.find((b) => b.type === 'table');
    expect(table).toBeDefined();
    expect((table as any).children.length).toBe(2);
    expect((table as any).children[0].children.length).toBe(3);
  });

  it('addTableRowAfter adds a row', () => {
    const doc = makeDoc();
    const result1 = insertTable(2, 2)({ doc, selection: sel([0, 0], 0) });
    const tableIndex = result1.doc.children.findIndex((b) => b.type === 'table');
    const result2 = addTableRowAfter()({ doc: result1.doc, selection: sel([tableIndex, 0, 0, 0], 0) });
    const table = result2.doc.children[tableIndex] as any;
    expect(table.children.length).toBe(3);
  });

  it('removeTableRow removes a row', () => {
    const doc = makeDoc();
    const result1 = insertTable(2, 2)({ doc, selection: sel([0, 0], 0) });
    const tableIndex = result1.doc.children.findIndex((b) => b.type === 'table');
    const result2 = removeTableRow()({ doc: result1.doc, selection: sel([tableIndex, 0, 0, 0], 0) });
    const table = result2.doc.children[tableIndex] as any;
    expect(table.children.length).toBe(1);
  });

  it('addTableColumnAfter adds a column', () => {
    const doc = makeDoc();
    const result1 = insertTable(2, 2)({ doc, selection: sel([0, 0], 0) });
    const tableIndex = result1.doc.children.findIndex((b) => b.type === 'table');
    const result2 = addTableColumnAfter()({ doc: result1.doc, selection: sel([tableIndex, 0, 0, 0], 0) });
    const table = result2.doc.children[tableIndex] as any;
    expect(table.children[0].children.length).toBe(3);
  });

  it('removeTableColumn removes a column', () => {
    const doc = makeDoc();
    const result1 = insertTable(2, 2)({ doc, selection: sel([0, 0], 0) });
    const tableIndex = result1.doc.children.findIndex((b) => b.type === 'table');
    const result2 = removeTableColumn()({ doc: result1.doc, selection: sel([tableIndex, 0, 0, 0], 0) });
    const table = result2.doc.children[tableIndex] as any;
    expect(table.children[0].children.length).toBe(1);
  });

  it('mergeTableCells merges adjacent cells', () => {
    const doc = makeDoc();
    const result1 = insertTable(2, 3)({ doc, selection: sel([0, 0], 0) });
    const tableIndex = result1.doc.children.findIndex((b) => b.type === 'table');
    const result2 = mergeTableCells()({ doc: result1.doc, selection: sel([tableIndex, 0, 0, 0], 0) });
    const table = result2.doc.children[tableIndex] as any;
    expect(table.children[0].children.length).toBe(2);
  });

  it('toggleHeaderRow toggles header row', () => {
    const doc = makeDoc();
    const result1 = insertTable(2, 2)({ doc, selection: sel([0, 0], 0) });
    const tableIndex = result1.doc.children.findIndex((b) => b.type === 'table');
    const result2 = toggleHeaderRow()({ doc: result1.doc, selection: sel([tableIndex, 0, 0, 0], 0) });
    const table = result2.doc.children[tableIndex] as any;
    expect(table.attrs.headerRow).toBe(false);
  });

  it('setCellAlign sets cell alignment', () => {
    const doc = makeDoc();
    const result1 = insertTable(2, 2)({ doc, selection: sel([0, 0], 0) });
    const tableIndex = result1.doc.children.findIndex((b) => b.type === 'table');
    const result2 = setCellAlign('center')({ doc: result1.doc, selection: sel([tableIndex, 0, 0, 0], 0) });
    const cell = (result2.doc.children[tableIndex] as any).children[0].children[0] as any;
    expect(cell.attrs.align).toBe('center');
  });

  it('setCellBackground sets cell background', () => {
    const doc = makeDoc();
    const result1 = insertTable(2, 2)({ doc, selection: sel([0, 0], 0) });
    const tableIndex = result1.doc.children.findIndex((b) => b.type === 'table');
    const result2 = setCellBackground('#ff0000')({ doc: result1.doc, selection: sel([tableIndex, 0, 0, 0], 0) });
    const cell = (result2.doc.children[tableIndex] as any).children[0].children[0] as any;
    expect(cell.attrs.background).toBe('#ff0000');
  });

  it('resizeColumn sets column width', () => {
    const doc = makeDoc();
    const result1 = insertTable(2, 2)({ doc, selection: sel([0, 0], 0) });
    const tableIndex = result1.doc.children.findIndex((b) => b.type === 'table');
    const result2 = resizeColumn(0, 70)({ doc: result1.doc, selection: sel([tableIndex, 0, 0, 0], 0) });
    const table = result2.doc.children[tableIndex] as any;
    expect(table.attrs.colWidths[0]).toBeGreaterThan(50);
  });
});

describe('commands - mentions', () => {
  it('insertMention adds a mention node', () => {
    const doc = makeDoc();
    const result = insertMention('Alice Chen', 'user-1')({ doc, selection: sel([0, 0], 0) });
    const block = result.doc.children[0] as any;
    expect(block.children.some((c: any) => c.type === 'mention')).toBe(true);
  });
});

describe('commands - document-level', () => {
  it('selectAll selects all text', () => {
    const doc = makeDoc();
    const result = selectAll()({ doc, selection: sel([0, 0], 0) });
    expect(result.selection.anchor.path).not.toEqual(result.selection.focus.path);
  });

  it('insertParagraphAfter adds a paragraph', () => {
    const doc = makeDoc();
    const result = insertParagraphAfter()({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children.length).toBe(3);
  });

  it('removeBlock removes a block', () => {
    const doc = makeDoc();
    const result = removeBlock()({ doc, selection: sel([0, 0], 0) });
    expect(result.doc.children.length).toBe(1);
  });

  it('splitBlock splits a paragraph', () => {
    const doc = makeDoc();
    const result = splitBlock()({ doc, selection: sel([0, 0], 5) });
    expect(result.doc.children.length).toBe(3);
    const first = result.doc.children[0] as any;
    const second = result.doc.children[1] as any;
    expect(first.children[0].text).toBe('Hello');
    expect(second.children[0].text).toBe(' world');
  });
});
