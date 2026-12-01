import { describe, it, expect } from 'vitest';
import { History } from '../../src/editor/history';
import { createTransaction } from '../../src/editor/transaction';
import { createTextNode } from '../../src/editor/types';
import type { Doc, Selection } from '../../src/editor/types';

function makeDoc(text: string): Doc {
  return {
    type: 'doc',
    children: [
      { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode(text)] },
    ],
  };
}

const sel: Selection = { anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 0 } };

describe('history', () => {
  it('starts empty', () => {
    const history = new History();
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(false);
    expect(history.size).toBe(0);
  });

  it('push adds a transaction', () => {
    const history = new History();
    const before = makeDoc('before');
    const after = makeDoc('after');
    const transaction = createTransaction(before, after, sel, 'test');
    history.push(transaction);
    expect(history.canUndo).toBe(true);
    expect(history.size).toBe(1);
  });

  it('undo restores the before doc', () => {
    const history = new History();
    const before = makeDoc('before');
    const after = makeDoc('after');
    history.push(createTransaction(before, after, sel, 'test'));
    const transaction = history.undo();
    expect(transaction).toBeDefined();
    expect(transaction!.before.children[0].children[0]).toEqual({ type: 'text', text: 'before', marks: [] });
  });

  it('redo re-applies the after doc', () => {
    const history = new History();
    const before = makeDoc('before');
    const after = makeDoc('after');
    history.push(createTransaction(before, after, sel, 'test'));
    history.undo();
    const transaction = history.redo();
    expect(transaction).toBeDefined();
    expect(transaction!.after.children[0].children[0]).toEqual({ type: 'text', text: 'after', marks: [] });
  });

  it('push clears the redo stack', () => {
    const history = new History();
    const before = makeDoc('before');
    const after = makeDoc('after');
    history.push(createTransaction(before, after, sel, 'test'));
    history.undo();
    expect(history.canRedo).toBe(true);
    history.push(createTransaction(makeDoc('new'), makeDoc('new2'), sel, 'new'));
    expect(history.canRedo).toBe(false);
  });

  it('caps at max size', () => {
    const history = new History(3);
    for (let i = 0; i < 5; i++) {
      history.push(createTransaction(makeDoc(`before${i}`), makeDoc(`after${i}`), sel, `test${i}`));
    }
    expect(history.size).toBe(3);
  });

  it('clear empties the history', () => {
    const history = new History();
    history.push(createTransaction(makeDoc('a'), makeDoc('b'), sel, 'test'));
    history.clear();
    expect(history.size).toBe(0);
    expect(history.canUndo).toBe(false);
  });
});
