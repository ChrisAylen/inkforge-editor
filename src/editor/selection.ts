/**
 * Selection management.
 *
 * Selection is represented as { anchor, focus } positions.
 * Positions are (path, offset) pairs where path identifies the parent node
 * and offset is either a child index (element parent) or a character offset
 * (text parent).
 */
import type { Doc, Position, Selection, TextNode } from './types';
import { isTextNode } from './types';
import { getNodeAt, getParentNode, positionCompare, normalizeRange, arraysEqual } from './model';

/** Create a collapsed selection at a position. */
export function collapsedSelection(position: Position): Selection {
  return {
    anchor: { path: [...position.path], offset: position.offset },
    focus: { path: [...position.path], offset: position.offset },
  };
}

/** Create a selection spanning two positions. */
export function selectionFromRange(start: Position, end: Position): Selection {
  const normalized = normalizeRange({ start, end });
  return {
    anchor: { path: [...normalized.start.path], offset: normalized.start.offset },
    focus: { path: [...normalized.end.path], offset: normalized.end.offset },
  };
}

/** Get the start and end of a selection (normalized). */
export function selectionRange(selection: Selection): { start: Position; end: Position } {
  return normalizeRange({ start: selection.anchor, end: selection.focus });
}

/** Check if a selection is collapsed. */
export function isCollapsedSelection(selection: Selection): boolean {
  return positionCompare(selection.anchor, selection.focus) === 0;
}

/** Get the text content of a selection. */
export function selectionText(doc: Doc, selection: Selection): string {
  const { start, end } = selectionRange(selection);
  const parts: string[] = [];
  collectTextInRange(doc, start, end, parts);
  return parts.join('');
}

function collectTextInRange(doc: Doc, start: Position, end: Position, parts: string[]): void {
  // Walk all text nodes and include those within range
  walkTextNodes(doc, (node, path) => {
    const pos = { path, offset: 0 };
    if (positionCompare(pos, start) < 0 || positionCompare(pos, end) > 0) return;
    // If the text node is fully within range, include it
    if (positionCompare(pos, start) > 0 && positionCompare(pos, end) < 0) {
      parts.push(node.text);
      return;
    }
    // Otherwise, partially include
    if (pathEqual(pos.path, start.path) && start.offset > 0) {
      parts.push(node.text.slice(start.offset));
    } else if (pathEqual(pos.path, end.path) && end.offset < node.text.length) {
      parts.push(node.text.slice(0, end.offset));
    } else {
      parts.push(node.text);
    }
  });
}

function walkTextNodes(doc: Doc, callback: (node: TextNode, path: number[]) => void): void {
  const visit = (node: any, path: number[]) => {
    if (isTextNode(node)) {
      callback(node, path);
      return;
    }
    if (node.type === 'hard_break' || node.type === 'mention') return;
    for (let i = 0; i < (node.children ?? []).length; i++) {
      visit(node.children[i], [...path, i]);
    }
  };
  for (let i = 0; i < doc.children.length; i++) visit(doc.children[i], [i]);
}

function pathEqual(a: number[], b: number[]): boolean {
  return arraysEqual(a, b);
}

/** Get the position of the end of a block node. */
export function endOfBlock(_doc: Doc, blockPath: number[]): Position {
  const block = getNodeAt(_doc, blockPath) as any;
  if (!block || isTextNode(block)) return { path: blockPath, offset: 0 };
  // Find the last text node
  let lastTextPath: number[] | null = null;
  let lastTextLength = 0;
  const visit = (node: any, path: number[]) => {
    if (isTextNode(node)) {
      lastTextPath = [...path];
      lastTextLength = node.text.length;
      return;
    }
    for (const child of node.children ?? []) visit(child, [...path, node.children.indexOf(child)]);
  };
  visit(block, blockPath);
  if (lastTextPath) {
    return { path: lastTextPath, offset: lastTextLength };
  }
  return { path: blockPath, offset: 0 };
}

/** Get the position of the start of a block node. */
export function startOfBlock(_doc: Doc, blockPath: number[]): Position {
  const block = getNodeAt(_doc, blockPath) as any;
  if (!block || isTextNode(block)) return { path: blockPath, offset: 0 };
  let firstTextPath: number[] | null = null;
  const visit = (node: any, path: number[]): boolean => {
    if (isTextNode(node)) {
      firstTextPath = [...path];
      return true;
    }
    for (const child of node.children ?? []) {
      if (visit(child, [...path, node.children.indexOf(child)])) return true;
    }
    return false;
  };
  visit(block, blockPath);
  if (firstTextPath) return { path: firstTextPath, offset: 0 };
  return { path: blockPath, offset: 0 };
}

/** Check if a position is inside a block. */
export function isPositionInBlock(_doc: Doc, position: Position, blockPath: number[]): boolean {
  if (position.path.length < blockPath.length) return false;
  return arraysEqual(position.path.slice(0, blockPath.length), blockPath);
}

/** Get the selected text (as plain string) for a range. */
export function getSelectedText(doc: Doc, selection: Selection): string {
  return selectionText(doc, selection);
}

/** Check if a position is collapsed (anchor == focus). */
export function isPositionCollapsed(_position: Position): boolean {
  return true; // positions are always collapsed by definition
}

/** Get the parent of a position. */
export function getPositionParent(doc: Doc, position: Position): any {
  return getParentNode(doc, position);
}
