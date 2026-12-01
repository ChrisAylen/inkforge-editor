import { describe, it, expect } from 'vitest';
import { createTextNode } from '../../src/editor/types';
import {
  getNodeAt, cloneDoc, inlineContentLength, documentLength, documentText, walkNodes,
  findBlockAt, findListItem, findTable, findCell, getTablePosition,
  normalizeRange, positionCompare, positionEqual, isCollapsed,
  getTopLevelBlock, replaceNodeAt, insertNodeAt, removeNodeAt, updateNodeAttrs,
  updateTextMarks, updateTextNodeText, arraysEqual, countWords, countCharacters,
} from '../../src/editor/model';

function makeDoc(): any {
  return {
    type: 'doc',
    children: [
      { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode('Hello world')] },
      { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode('Second paragraph')] },
      { type: 'heading', attrs: { level: 1, align: 'left' }, children: [createTextNode('Title')] },
    ],
  };
}

describe('model', () => {
  it('getNodeAt returns the root doc for empty path', () => {
    const doc = makeDoc();
    expect(getNodeAt(doc, [])).toBe(doc);
  });

  it('getNodeAt returns nested nodes', () => {
    const doc = makeDoc();
    const node = getNodeAt(doc, [0]);
    expect(node.type).toBe('paragraph');
    const textNode = getNodeAt(doc, [0, 0]);
    expect(textNode.type).toBe('text');
  });

  it('cloneDoc creates a deep copy', () => {
    const doc = makeDoc();
    const clone = cloneDoc(doc);
    expect(clone).toEqual(doc);
    expect(clone.children[0]).not.toBe(doc.children[0]);
  });

  it('inlineContentLength counts text', () => {
    const doc = makeDoc();
    const block = doc.children[0];
    expect(inlineContentLength(block)).toBe('Hello world'.length);
  });

  it('documentLength counts all text', () => {
    const doc = makeDoc();
    expect(documentLength(doc)).toBe('Hello world'.length + 'Second paragraph'.length + 'Title'.length);
  });

  it('documentText concatenates text', () => {
    const doc = makeDoc();
    expect(documentText(doc)).toBe('Hello world\nSecond paragraph\nTitle');
  });

  it('walkNodes visits all nodes', () => {
    const doc = makeDoc();
    const types: string[] = [];
    walkNodes(doc, (node) => types.push(node.type));
    expect(types).toContain('paragraph');
    expect(types).toContain('text');
    expect(types).toContain('heading');
  });

  it('findBlockAt finds the block containing a position', () => {
    const doc = makeDoc();
    const result = findBlockAt(doc, { path: [0, 0], offset: 0 });
    expect(result).toBeDefined();
    expect(result!.block.type).toBe('paragraph');
  });

  it('normalizeRange orders start/end', () => {
    const range = normalizeRange({
      start: { path: [1], offset: 0 },
      end: { path: [0], offset: 0 },
    });
    expect(range.start.path).toEqual([0]);
    expect(range.end.path).toEqual([1]);
  });

  it('positionCompare orders positions', () => {
    expect(positionCompare({ path: [0], offset: 0 }, { path: [1], offset: 0 })).toBeLessThan(0);
    expect(positionCompare({ path: [0], offset: 0 }, { path: [0], offset: 0 })).toBe(0);
    expect(positionCompare({ path: [0], offset: 5 }, { path: [0], offset: 3 })).toBeGreaterThan(0);
  });

  it('positionEqual compares positions', () => {
    expect(positionEqual({ path: [0], offset: 1 }, { path: [0], offset: 1 })).toBe(true);
    expect(positionEqual({ path: [0], offset: 1 }, { path: [0], offset: 2 })).toBe(false);
  });

  it('isCollapsed detects collapsed selections', () => {
    expect(isCollapsed({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 0 } })).toBe(true);
    expect(isCollapsed({ anchor: { path: [0], offset: 0 }, focus: { path: [1], offset: 0 } })).toBe(false);
  });

  it('getTopLevelBlock finds the top-level block', () => {
    const doc = makeDoc();
    const result = getTopLevelBlock(doc, { path: [0, 0], offset: 0 });
    expect(result).toBeDefined();
    expect(result!.index).toBe(0);
  });

  it('replaceNodeAt replaces a node', () => {
    const doc = makeDoc();
    const newNode = { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode('replaced')] };
    const newDoc = replaceNodeAt(doc, [0], newNode);
    expect(newDoc.children[0].type).toBe('paragraph');
    expect(documentText(newDoc)).toContain('replaced');
  });

  it('insertNodeAt inserts a node', () => {
    const doc = makeDoc();
    const newNode = { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode('inserted')] };
    const newDoc = insertNodeAt(doc, [], 1, newNode);
    expect(newDoc.children.length).toBe(4);
    expect(documentText(newDoc)).toContain('inserted');
  });

  it('removeNodeAt removes a node', () => {
    const doc = makeDoc();
    const newDoc = removeNodeAt(doc, [0]);
    expect(newDoc.children.length).toBe(2);
  });

  it('updateNodeAttrs updates attrs', () => {
    const doc = makeDoc();
    const newDoc = updateNodeAttrs(doc, [0], { align: 'center' });
    expect(newDoc.children[0].attrs.align).toBe('center');
  });

  it('updateTextMarks updates text marks', () => {
    const doc = makeDoc();
    const newDoc = updateTextMarks(doc, [0, 0], [{ type: 'bold' }]);
    const textNode = newDoc.children[0].children[0] as any;
    expect(textNode.marks).toEqual([{ type: 'bold' }]);
  });

  it('updateTextNodeText updates text', () => {
    const doc = makeDoc();
    const newDoc = updateTextNodeText(doc, [0, 0], 'changed');
    const textNode = newDoc.children[0].children[0] as any;
    expect(textNode.text).toBe('changed');
  });

  it('countWords counts words', () => {
    const doc = makeDoc();
    expect(countWords(doc)).toBe(5); // Hello world Second paragraph Title
  });

  it('countCharacters counts characters', () => {
    const doc = makeDoc();
    expect(countCharacters(doc)).toBe(documentText(doc).replace(/\s/g, '').length);
    expect(countCharacters(doc, true)).toBe(documentText(doc).length);
  });

  it('arraysEqual compares arrays', () => {
    expect(arraysEqual([1, 2], [1, 2])).toBe(true);
    expect(arraysEqual([1, 2], [1, 3])).toBe(false);
    expect(arraysEqual([1], [1, 2])).toBe(false);
  });

  it('findListItem finds a list item', () => {
    const doc = {
      type: 'doc' as const,
      children: [
        {
          type: 'list',
          attrs: { listType: 'bullet', start: 1 },
          children: [
            { type: 'list_item', attrs: { checked: false }, children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode('Item 1')] }] },
          ],
        },
      ],
    };
    const result = findListItem(doc, { path: [0, 0, 0, 0], offset: 0 });
    expect(result).toBeDefined();
    expect(result!.item.type).toBe('list_item');
  });

  it('findTable finds a table', () => {
    const doc = {
      type: 'doc' as const,
      children: [
        {
          type: 'table',
          attrs: { headerRow: true, headerColumn: false, colWidths: [50, 50] },
          children: [
            { type: 'table_row', attrs: {}, children: [
              { type: 'table_cell', attrs: { align: 'left', background: '', colspan: 1, rowspan: 1, header: true }, children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }] },
              { type: 'table_cell', attrs: { align: 'left', background: '', colspan: 1, rowspan: 1, header: true }, children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }] },
            ]},
          ],
        },
      ],
    };
    const result = findTable(doc, { path: [0, 0, 0, 0], offset: 0 });
    expect(result).toBeDefined();
    expect(result!.table.type).toBe('table');
  });

  it('findCell finds a cell', () => {
    const doc = {
      type: 'doc' as const,
      children: [
        {
          type: 'table',
          attrs: { headerRow: true, headerColumn: false, colWidths: [50, 50] },
          children: [
            { type: 'table_row', attrs: {}, children: [
              { type: 'table_cell', attrs: { align: 'left', background: '', colspan: 1, rowspan: 1, header: true }, children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }] },
            ]},
          ],
        },
      ],
    };
    const result = findCell(doc, { path: [0, 0, 0, 0], offset: 0 });
    expect(result).toBeDefined();
    expect(result!.cell.type).toBe('table_cell');
  });

  it('getTablePosition returns row and col', () => {
    const doc = {
      type: 'doc' as const,
      children: [
        {
          type: 'table',
          attrs: { headerRow: true, headerColumn: false, colWidths: [50, 50] },
          children: [
            { type: 'table_row', attrs: {}, children: [
              { type: 'table_cell', attrs: { align: 'left', background: '', colspan: 1, rowspan: 1, header: true }, children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }] },
              { type: 'table_cell', attrs: { align: 'left', background: '', colspan: 1, rowspan: 1, header: true }, children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }] },
            ]},
          ],
        },
      ],
    };
    const result = getTablePosition(doc, { path: [0, 0, 1, 0], offset: 0 });
    expect(result).toBeDefined();
    expect(result!.row).toBe(0);
    expect(result!.col).toBe(1);
  });
});
