/**
 * Track changes.
 *
 * Tracked insertions are stored as a special inline mark (`tracked_insert`)
 * on text nodes, and tracked deletions are stored as annotations.
 * Accepting a change removes the annotation (insertions keep their text);
 * rejecting removes the text (insertions) or restores the text (deletions).
 */
import type { Doc, Position } from './types';
import { isTextNode } from './types';
import { cloneDoc } from './model';
import { getNodeAt } from './model';

export interface TrackedInsertion {
  id: string;
  text: string;
  author: string;
  createdAt: number;
  path: number[]; // path to the text node
}

export interface TrackedDeletion {
  id: string;
  text: string;
  author: string;
  createdAt: number;
  position: Position; // where the text was deleted
  status: 'pending' | 'accepted' | 'rejected';
}

export class TrackChangesStore {
  private insertions: TrackedInsertion[] = [];
  private deletions: TrackedDeletion[] = [];

  get all(): (TrackedInsertion & { kind: 'insertion' })[] {
    return this.insertions.map((i) => ({ ...i, kind: 'insertion' as const }));
  }

  get pending(): (TrackedInsertion & { kind: 'insertion' })[] {
    return this.insertions.map((i) => ({ ...i, kind: 'insertion' as const }));
  }

  get deletionsList(): TrackedDeletion[] {
    return [...this.deletions];
  }

  addInsertion(text: string, author: string, path: number[]): TrackedInsertion {
    const insertion: TrackedInsertion = {
      id: `ins-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      text,
      author,
      createdAt: Date.now(),
      path: [...path],
    };
    this.insertions.push(insertion);
    return insertion;
  }

  addDeletion(text: string, author: string, position: Position): TrackedDeletion {
    const deletion: TrackedDeletion = {
      id: `del-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      text,
      author,
      createdAt: Date.now(),
      position: { path: [...position.path], offset: position.offset },
      status: 'pending',
    };
    this.deletions.push(deletion);
    return deletion;
  }

  /** Append text to the most recent insertion (used to coalesce typing). */
  appendToLastInsertion(text: string): void {
    if (this.insertions.length === 0) return;
    const last = this.insertions[this.insertions.length - 1];
    last.text += text;
  }

  getInsertion(id: string): TrackedInsertion | undefined {
    return this.insertions.find((i) => i.id === id);
  }

  getAllInsertions(): TrackedInsertion[] {
    return [...this.insertions];
  }

  getDeletion(id: string): TrackedDeletion | undefined {
    return this.deletions.find((d) => d.id === id);
  }

  removeInsertion(id: string): boolean {
    const before = this.insertions.length;
    this.insertions = this.insertions.filter((i) => i.id !== id);
    return this.insertions.length < before;
  }

  setDeletionStatus(id: string, status: 'accepted' | 'rejected'): boolean {
    const deletion = this.deletions.find((d) => d.id === id);
    if (!deletion) return false;
    deletion.status = status;
    return true;
  }

  toJSON(): { insertions: TrackedInsertion[]; deletions: TrackedDeletion[] } {
    return { insertions: [...this.insertions], deletions: [...this.deletions] };
  }

  static fromJSON(json: string): TrackChangesStore {
    const parsed = JSON.parse(json);
    const store = new TrackChangesStore();
    if (parsed && Array.isArray(parsed.insertions)) store.insertions = parsed.insertions;
    if (parsed && Array.isArray(parsed.deletions)) store.deletions = parsed.deletions;
    return store;
  }
}

/**
 * Apply tracked changes to a document.
 * - Accepting an insertion: remove the tracked_insert mark from the text node.
 * - Rejecting an insertion: remove the text node's tracked text.
 * - Accepting a deletion: remove the deletion annotation (text stays deleted).
 * - Rejecting a deletion: restore the deleted text at the position.
 */
export function applyTrackChange(doc: Doc, action: 'accept' | 'reject', change: TrackedInsertion | TrackedDeletion): Doc {
  const newDoc = cloneDoc(doc);
  if ('text' in change && 'path' in change) {
    // Insertion
    const insertion = change as TrackedInsertion;
    const node = getNodeAt(newDoc, insertion.path);
    if (isTextNode(node)) {
      if (action === 'accept') {
        // Remove the tracked_insert mark
        node.marks = node.marks.filter((m) => !(m.type === 'tracked_insert' && m.attrs?.id === insertion.id));
      } else {
        // Reject: remove the tracked text.
        // The browser may insert a non-breaking space for a trailing space,
        // so match whitespace-tolerantly while preserving the rest of the text.
        const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const parts = insertion.text.replace(/\u00a0/g, ' ').trim().split(/\s+/).filter(Boolean);
        if (parts.length > 0) {
          const regex = new RegExp(parts.map(escapeRegex).join('\\s+'));
          if (regex.test(node.text)) {
            node.text = node.text.replace(regex, '');
          }
        }
      }
    }
    return newDoc;
  }
  // Deletion
  const deletion = change as TrackedDeletion;
  if (action === 'reject') {
    // Restore the deleted text at the position
    const position = deletion.position;
    const parent = getNodeAt(newDoc, position.path);
    if (parent && !isTextNode(parent)) {
      const children = (parent as any).children;
      const insertIndex = Math.min(position.offset, children.length);
      children.splice(insertIndex, 0, { type: 'text', text: deletion.text, marks: [] });
    }
  }
  // Accepting a deletion: just remove the annotation (no doc change needed)
  return newDoc;
}

/**
 * Compute a simple character-level diff between two text strings.
 * Returns the inserted portion (in `after`) and the deleted portion (in `before`).
 */
export function diffText(before: string, after: string): { inserted: string; deleted: string } {
  if (before === after) return { inserted: '', deleted: '' };
  // Common prefix
  let prefix = 0;
  const minLen = Math.min(before.length, after.length);
  while (prefix < minLen && before[prefix] === after[prefix]) prefix++;
  // Common suffix
  let suffix = 0;
  while (suffix < minLen - prefix && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix++;
  const deleted = before.slice(prefix, before.length - suffix);
  const inserted = after.slice(prefix, after.length - suffix);
  return { inserted, deleted };
}

/**
 * Walk two docs in parallel and record insertions/deletions for text nodes
 * whose text changed. Returns the list of tracked changes created.
 */
export function recordTrackedChanges(before: Doc, after: Doc, author: string, store: TrackChangesStore): void {
  const beforeTexts = collectTextNodes(before);
  const afterTexts = collectTextNodes(after);

  // Index by path
  const beforeMap = new Map<string, { text: string; path: number[] }>();
  for (const t of beforeTexts) beforeMap.set(t.key, t);
  const afterMap = new Map<string, { text: string; path: number[] }>();
  for (const t of afterTexts) afterMap.set(t.key, t);

  // Texts in `after` that are new or changed
  for (const [key, afterText] of afterMap) {
    const beforeText = beforeMap.get(key);
    if (!beforeText) {
      // New text node — record as insertion
      if (afterText.text.trim()) store.addInsertion(afterText.text, author, afterText.path);
      continue;
    }
    if (beforeText.text === afterText.text) continue;
    const { inserted, deleted } = diffText(beforeText.text, afterText.text);
    if (inserted) store.addInsertion(inserted, author, afterText.path);
    if (deleted) store.addDeletion(deleted, author, { path: afterText.path, offset: 0 });
  }

  // Texts in `before` that were removed
  for (const [key, beforeText] of beforeMap) {
    if (!afterMap.has(key) && beforeText.text.trim()) {
      store.addDeletion(beforeText.text, author, { path: beforeText.path, offset: 0 });
    }
  }
}

interface TextNodeEntry {
  key: string;
  text: string;
  path: number[];
}

function collectTextNodes(doc: Doc): TextNodeEntry[] {
  const entries: TextNodeEntry[] = [];
  function walk(node: any, path: number[]) {
    if (node.type === 'text') {
      if (node.text) entries.push({ key: path.join('.'), text: node.text, path: [...path] });
      return;
    }
    if (Array.isArray(node.children)) {
      for (let i = 0; i < node.children.length; i++) {
        walk(node.children[i], [...path, i]);
      }
    }
  }
  walk(doc, []);
  return entries;
}
