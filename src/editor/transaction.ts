/**
 * Transaction-based document updates.
 *
 * A transaction captures the document state before and after a change,
 * plus the selection, so it can be undone and redone.
 */
import type { Doc, Selection } from './types';
import { cloneDoc } from './model';

export interface Transaction {
  /** The document state before the change. */
  before: Doc;
  /** The document state after the change. */
  after: Doc;
  /** The selection after the change. */
  selection: Selection;
  /** A human-readable label for debugging. */
  label?: string;
  /** Timestamp (ms). */
  timestamp: number;
}

export function createTransaction(before: Doc, after: Doc, selection: Selection, label?: string): Transaction {
  return {
    before: cloneDoc(before),
    after: cloneDoc(after),
    selection: {
      anchor: { path: [...selection.anchor.path], offset: selection.anchor.offset },
      focus: { path: [...selection.focus.path], offset: selection.focus.offset },
    },
    label,
    timestamp: Date.now(),
  };
}
