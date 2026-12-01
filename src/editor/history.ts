/**
 * Undo / redo history.
 *
 * History stores transactions (before/after snapshots). It is capped to
 * avoid unbounded memory growth.
 */
import type { Transaction } from './transaction';

export class History {
  private undoStack: Transaction[] = [];
  private redoStack: Transaction[] = [];
  private maxSize: number;

  constructor(maxSize = 100) {
    this.maxSize = maxSize;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  get size(): number {
    return this.undoStack.length;
  }

  /** The most recent transaction on the undo stack, or undefined. */
  get lastTransaction(): Transaction | undefined {
    return this.undoStack[this.undoStack.length - 1];
  }

  /** Push a new transaction onto the undo stack. Clears the redo stack. */
  push(transaction: Transaction): void {
    this.undoStack.push(transaction);
    if (this.undoStack.length > this.maxSize) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  /** Undo the most recent transaction. Returns the transaction, or undefined. */
  undo(): Transaction | undefined {
    const transaction = this.undoStack.pop();
    if (!transaction) return undefined;
    this.redoStack.push(transaction);
    return transaction;
  }

  /** Redo the most recently undone transaction. Returns the transaction, or undefined. */
  redo(): Transaction | undefined {
    const transaction = this.redoStack.pop();
    if (!transaction) return undefined;
    this.undoStack.push(transaction);
    return transaction;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }

  /** Restore from a snapshot (used for external changes like import). */
  replace(transaction: Transaction): void {
    this.undoStack.push(transaction);
    if (this.undoStack.length > this.maxSize) this.undoStack.shift();
    this.redoStack = [];
  }
}
