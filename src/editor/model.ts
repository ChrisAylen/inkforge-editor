/**
 * Document model utilities: traversal, lookup, and pure operations.
 * All functions are pure — they never mutate their input.
 */
import type { Doc, ElementNode, Node, Position, Selection, TextNode } from './types';
import { isTextNode, clone } from './types';

/** Get the node at a path (empty path = root doc). */
export function getNodeAt(doc: Doc, path: number[]): Node {
  let current: any = doc;
  for (const index of path) {
    if (!current || !Array.isArray(current.children)) return doc as unknown as Node;
    current = current.children[index];
    if (!current) return doc as unknown as Node;
  }
  return current as Node;
}

/** Get the parent node of a position. */
export function getParentNode(doc: Doc, position: Position): Node {
  if (position.path.length === 0) return doc as unknown as Node;
  return getNodeAt(doc, position.path.slice(0, -1));
}

/** Get the child at a position (if any). */
export function getChildAt(doc: Doc, position: Position): Node | undefined {
  const parent = getParentNode(doc, position);
  if (isTextNode(parent)) return undefined;
  if (position.offset < 0 || position.offset >= (parent as ElementNode).children.length) return undefined;
  return (parent as ElementNode).children[position.offset];
}

/** Get the text node at a position (if the position points at a text node). */
export function getTextNodeAt(doc: Doc, position: Position): TextNode | undefined {
  const node = getNodeAt(doc, position.path);
  return isTextNode(node) ? node : undefined;
}

/** Total character length of a node's inline content. */
export function inlineContentLength(node: ElementNode): number {
  let length = 0;
  for (const child of node.children) {
    if (isTextNode(child)) length += child.text.length;
    else if (child.type === 'mention') length += 1;
    else if (child.type === 'hard_break') length += 1;
  }
  return length;
}

/** Total character length of a document. */
export function documentLength(doc: Doc): number {
  let length = 0;
  for (const child of doc.children) {
    if (child.type === 'horizontal_rule') continue;
    length += inlineContentLength(child);
  }
  return length;
}

/** Flatten all text in the document to a single string (blocks joined by newlines). */
export function documentText(doc: Doc): string {
  const parts: string[] = [];
  for (const block of doc.children) {
    const text = blockToText(block);
    if (text) parts.push(text);
  }
  return parts.join('\n');
}

function blockToText(node: Node): string {
  if (isTextNode(node)) return node.text;
  if (node.type === 'mention') return `@${node.attrs?.name ?? 'mention'}`;
  if (node.type === 'hard_break') return '\n';
  if (node.type === 'horizontal_rule') return '';
  const parts: string[] = [];
  for (const child of node.children) {
    parts.push(blockToText(child));
  }
  return parts.join('');
}

/** Walk all nodes depth-first. */
export function walkNodes(doc: Doc, callback: (node: Node, path: number[]) => void): void {
  const visit = (node: Node, path: number[]) => {
    callback(node, path);
    if (!isTextNode(node)) {
      for (let i = 0; i < node.children.length; i++) {
        visit(node.children[i], [...path, i]);
      }
    }
  };
  for (let i = 0; i < doc.children.length; i++) {
    visit(doc.children[i], [i]);
  }
}

/** Find the first top-level block node whose inline content contains the position. */
export function findBlockAt(doc: Doc, position: Position): { block: ElementNode; blockIndex: number } | undefined {
  for (let i = 0; i < doc.children.length; i++) {
    const block = doc.children[i];
    if (isTextNode(block)) continue;
    // Position inside this block if its path starts with [i]
    if (position.path.length > 0 && position.path[0] === i) {
      const nested = findBlockAtInside(block, position, [i]);
      if (nested) return nested;
      return { block, blockIndex: i };
    }
  }
  return undefined;
}

function findBlockAtInside(node: ElementNode, position: Position, basePath: number[]): { block: ElementNode; blockIndex: number } | undefined {
  for (let i = 0; i < node.children.length; i++) {
    const child = node.children[i];
    if (isTextNode(child)) continue;
    const childPath = [...basePath, i];
    if (position.path.length > childPath.length && arraysEqual(position.path.slice(0, childPath.length), childPath)) {
      const nested = findBlockAtInside(child, position, childPath);
      if (nested) return nested;
      return { block: child, blockIndex: i };
    }
  }
  return undefined;
}

export function arraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Create a deep clone of a doc. */
export function cloneDoc(doc: Doc): Doc {
  return clone(doc);
}

/**
 * Replace the node at `path` with `replacement`. Pure.
 */
export function replaceNodeAt(doc: Doc, path: number[], replacement: ElementNode): Doc {
  const newDoc = cloneDoc(doc);
  const parent = getNodeAt(newDoc, path.slice(0, -1)) as ElementNode;
  if (!parent) return newDoc;
  const index = path[path.length - 1];
  parent.children[index] = replacement;
  return newDoc;
}

/** Insert a node into the parent at `path` at index `index`. Pure. */
export function insertNodeAt(doc: Doc, path: number[], index: number, node: ElementNode): Doc {
  const newDoc = cloneDoc(doc);
  const parent = getNodeAt(newDoc, path) as ElementNode;
  if (!parent) return newDoc;
  parent.children.splice(index, 0, node);
  return newDoc;
}

/** Remove the node at `path`. Pure. */
export function removeNodeAt(doc: Doc, path: number[]): Doc {
  const newDoc = cloneDoc(doc);
  const parent = getNodeAt(newDoc, path.slice(0, -1)) as ElementNode;
  if (!parent) return newDoc;
  const index = path[path.length - 1];
  parent.children.splice(index, 1);
  return newDoc;
}

/** Update the attrs of the node at `path`. Pure. */
export function updateNodeAttrs(doc: Doc, path: number[], attrs: Record<string, any>): Doc {
  const newDoc = cloneDoc(doc);
  const node = getNodeAt(newDoc, path) as ElementNode;
  if (!node || isTextNode(node)) return newDoc;
  node.attrs = { ...node.attrs, ...attrs };
  return newDoc;
}

/** Update the marks of the text node at `path`. Pure. */
export function updateTextMarks(doc: Doc, path: number[], marks: import('./types').Mark[]): Doc {
  const newDoc = cloneDoc(doc);
  const node = getNodeAt(newDoc, path) as TextNode;
  if (!node || !isTextNode(node)) return newDoc;
  node.marks = marks.map((m) => ({ ...m, attrs: m.attrs ? { ...m.attrs } : undefined }));
  return newDoc;
}

/** Replace the text of the text node at `path`. Pure. */
export function updateTextNodeText(doc: Doc, path: number[], text: string): Doc {
  const newDoc = cloneDoc(doc);
  const node = getNodeAt(newDoc, path) as TextNode;
  if (!node || !isTextNode(node)) return newDoc;
  node.text = text;
  return newDoc;
}

/** Get the list of text nodes within a range (in document order). */
export function textNodesInRange(doc: Doc, range: { start: Position; end: Position }): { path: number[]; node: TextNode }[] {
  const result: { path: number[]; node: TextNode }[] = [];
  const start = normalizeRange(range).start;
  const end = normalizeRange(range).end;
  walkNodes(doc, (node, path) => {
    if (!isTextNode(node)) return;
    // A text node is "in range" if its path is within the range's path span.
    // Compare paths only: a text node spans from offset 0 to its length, so a
    // start/end position inside the same text node still means the node is in range.
    // A text node is in range if its path is a descendant of the start path
    // (or equal) and within the end's span. The start/end paths may be shorter
    // than the text node path (e.g. selection within a paragraph element).
    // A text node is in range if its path is within the range's path span.
    // The start/end paths may be ancestors of the text node path (e.g. paragraph),
    // so we compare paths directly: the text node path must be >= start.path and <= end.path.
    if (pathCompare(path, start.path) >= 0 && pathCompare(path, end.path) <= 0) {
      result.push({ path, node });
    }
  });
  return result;
}

/** Compare two paths (element-by-element). Returns negative/zero/positive. */
function pathCompare(a: number[], b: number[]): number {
  const minLen = Math.min(a.length, b.length);
  for (let i = 0; i < minLen; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  // If one is a prefix of the other, the shorter one comes first (it's the ancestor).
  return a.length - b.length;
}

/** Convert a path to a Position (path-based, offset 0). */
export function positionOfPath(path: number[]): Position {
  return { path, offset: 0 };
}

/** Normalize a range so start <= end. */
export function normalizeRange(range: { start: Position; end: Position }): { start: Position; end: Position } {
  const start = range.start;
  const end = range.end;
  if (positionCompare(start, end) <= 0) return { start, end };
  return { start: end, end: start };
}

/** Compare two positions. Returns negative if a < b, 0 if equal, positive if a > b. */
export function positionCompare(a: Position, b: Position): number {
  const aLen = a.path.length;
  const bLen = b.path.length;
  const minLen = Math.min(aLen, bLen);
  for (let i = 0; i < minLen; i++) {
    if (a.path[i] !== b.path[i]) return a.path[i] - b.path[i];
  }
  if (aLen !== bLen) return aLen - bLen;
  return a.offset - b.offset;
}

/** Convert a selection to a normalized range. */
export function selectionToRange(selection: Selection): { start: Position; end: Position } {
  return normalizeRange({ start: selection.anchor, end: selection.focus });
}

/** Check if two positions are equal. */
export function positionEqual(a: Position, b: Position): boolean {
  return positionCompare(a, b) === 0;
}

/** Check if a position is "collapsed" (start == end). */
export function isCollapsed(selection: Selection): boolean {
  return positionEqual(selection.anchor, selection.focus);
}

/** Get the top-level block node containing a position (or undefined). */
export function getTopLevelBlock(doc: Doc, position: Position): { block: ElementNode; index: number } | undefined {
  for (let i = 0; i < doc.children.length; i++) {
    const block = doc.children[i];
    if (isTextNode(block)) continue;
    if (position.path.length === 1 && position.path[0] === i) return { block, index: i };
    if (position.path.length > 1 && position.path[0] === i) return { block, index: i };
  }
  return undefined;
}

/** Find the list item containing a position. */
export function findListItem(doc: Doc, position: Position): { item: ElementNode; itemPath: number[]; listPath: number[] } | undefined {
  let found: { item: ElementNode; itemPath: number[]; listPath: number[] } | undefined;
  walkNodes(doc, (node, path) => {
    if (node.type !== 'list_item') return;
    // is the position inside this list_item?
    if (position.path.length > path.length && arraysEqual(position.path.slice(0, path.length), path)) {
      found = { item: node as ElementNode, itemPath: path, listPath: path.slice(0, -1) };
    }
  });
  return found;
}

/** Find the table containing a position. */
export function findTable(doc: Doc, position: Position): { table: ElementNode; tablePath: number[] } | undefined {
  let found: { table: ElementNode; tablePath: number[] } | undefined;
  walkNodes(doc, (node, path) => {
    if (node.type !== 'table') return;
    if (position.path.length > path.length && arraysEqual(position.path.slice(0, path.length), path)) {
      found = { table: node as ElementNode, tablePath: path };
    }
  });
  return found;
}

/** Find the cell containing a position. */
export function findCell(doc: Doc, position: Position): { cell: ElementNode; cellPath: number[]; rowPath: number[]; tablePath: number[] } | undefined {
  let found: { cell: ElementNode; cellPath: number[]; rowPath: number[]; tablePath: number[] } | undefined;
  walkNodes(doc, (node, path) => {
    if (node.type !== 'table_cell') return;
    if (position.path.length > path.length && arraysEqual(position.path.slice(0, path.length), path)) {
      found = { cell: node as ElementNode, cellPath: path, rowPath: path.slice(0, -1), tablePath: path.slice(0, -2) };
    }
  });
  return found;
}

/** Get the depth/index of a position within a table (row, col). */
export function getTablePosition(doc: Doc, position: Position): { row: number; col: number; tablePath: number[] } | undefined {
  const found = findCell(doc, position);
  if (!found) return undefined;
  const rowPath = found.cellPath.slice(0, -1);
  const rowIndex = rowPath[rowPath.length - 1];
  const colIndex = found.cellPath[found.cellPath.length - 1];
  return { row: rowIndex, col: colIndex, tablePath: found.tablePath };
}

/** Count words in the document. */
export function countWords(doc: Doc): number {
  const text = documentText(doc);
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  return words.length;
}

/** Count characters (excluding whitespace). */
export function countCharacters(doc: Doc, includeSpaces = false): number {
  const text = documentText(doc);
  if (includeSpaces) return text.length;
  return text.replace(/\s/g, '').length;
}
