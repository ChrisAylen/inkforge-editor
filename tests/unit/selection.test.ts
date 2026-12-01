import { describe, it, expect } from 'vitest';
import { createTextNode } from '../../src/editor/types';
import {
  collapsedSelection, selectionFromRange, selectionRange, isCollapsedSelection,
  selectionText, getSelectedText, endOfBlock, startOfBlock, isPositionInBlock, getPositionParent,
} from '../../src/editor/selection';

function makeDoc(): any {
  return {
    type: 'doc',
    children: [
      { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode('Hello world')] },
      { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode('Second paragraph')] },
    ],
  };
}

describe('selection', () => {
  it('collapsedSelection creates a collapsed selection', () => {
    const sel = collapsedSelection({ path: [0], offset: 0 });
    expect(sel.anchor).toEqual({ path: [0], offset: 0 });
    expect(sel.focus).toEqual({ path: [0], offset: 0 });
  });

  it('selectionFromRange creates a selection', () => {
    const sel = selectionFromRange({ path: [0], offset: 0 }, { path: [1], offset: 5 });
    expect(sel.anchor).toEqual({ path: [0], offset: 0 });
    expect(sel.focus).toEqual({ path: [1], offset: 5 });
  });

  it('selectionRange returns ordered range', () => {
    const sel = selectionFromRange({ path: [1], offset: 5 }, { path: [0], offset: 0 });
    const range = selectionRange(sel);
    expect(range.start).toEqual({ path: [0], offset: 0 });
    expect(range.end).toEqual({ path: [1], offset: 5 });
  });

  it('isCollapsedSelection detects collapsed', () => {
    const sel = collapsedSelection({ path: [0], offset: 0 });
    expect(isCollapsedSelection(sel)).toBe(true);
  });

  it('selectionText returns text in selection', () => {
    const doc = makeDoc();
    const sel = selectionFromRange({ path: [0, 0], offset: 0 }, { path: [0, 0], offset: 5 });
    expect(selectionText(doc, sel)).toBe('Hello');
  });

  it('getSelectedText returns text', () => {
    const doc = makeDoc();
    const sel = selectionFromRange({ path: [0, 0], offset: 0 }, { path: [0, 0], offset: 5 });
    expect(getSelectedText(doc, sel)).toBe('Hello');
  });

  it('endOfBlock finds the end of a block', () => {
    const doc = makeDoc();
    const pos = endOfBlock(doc, [0]);
    expect(pos.path).toEqual([0, 0]);
    expect(pos.offset).toBe('Hello world'.length);
  });

  it('startOfBlock finds the start of a block', () => {
    const doc = makeDoc();
    const pos = startOfBlock(doc, [0]);
    expect(pos.path).toEqual([0, 0]);
    expect(pos.offset).toBe(0);
  });

  it('isPositionInBlock checks containment', () => {
    const doc = makeDoc();
    expect(isPositionInBlock(doc, { path: [0, 0], offset: 0 }, [0])).toBe(true);
    expect(isPositionInBlock(doc, { path: [1, 0], offset: 0 }, [0])).toBe(false);
  });

  it('getPositionParent returns the parent', () => {
    const doc = makeDoc();
    const parent = getPositionParent(doc, { path: [0, 0], offset: 0 });
    expect(parent).toBeDefined();
    expect(parent!.type).toBe('paragraph');
  });
});
