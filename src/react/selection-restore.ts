/**
 * Restore the browser selection to a model Position.
 *
 * The model Position is { path, offset } where path identifies the parent
 * node and offset is either a child index (element parent) or a char
 * offset (text parent).
 *
 * The DOM structure mirrors the model, but tables are wrapped in <tbody>
 * by the browser. This module handles that by unwrapping tbody/thead/tfoot
 * and skipping colgroup when computing children.
 */
import type { Position, Selection } from '../editor/types';

function isWrapperTag(tag: string): boolean {
  return tag === 'tbody' || tag === 'thead' || tag === 'tfoot';
}

function getRelevantChildren(node: Node): Node[] {
  const children: Node[] = [];
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      if ((child.textContent ?? '').length > 0) children.push(child);
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const tag = (child as Element).tagName.toLowerCase();
      // Unwrap tbody/thead/tfoot — the model doesn't have these nodes
      if (isWrapperTag(tag)) {
        for (const row of Array.from(child.childNodes)) {
          if (row.nodeType === Node.ELEMENT_NODE && (row as Element).tagName.toLowerCase() === 'tr') {
            children.push(row);
          }
        }
        continue;
      }
      // Skip colgroup — not a model node
      if (tag === 'colgroup') continue;
      children.push(child);
    }
  }
  return children;
}

function findPosition(root: HTMLElement, position: Position): { node: Node; offset: number } | null {
  let current: Node = root;
  for (const index of position.path) {
    const children = getRelevantChildren(current);
    if (index < 0 || index >= children.length) return null;
    current = children[index];
  }

  if (current.nodeType === Node.TEXT_NODE) {
    const len = (current.textContent ?? '').length;
    return { node: current, offset: Math.min(position.offset, len) };
  }

  if (current.nodeType === Node.ELEMENT_NODE) {
    const children = getRelevantChildren(current);
    return { node: current, offset: Math.min(position.offset, children.length) };
  }

  return null;
}

/** Restore the selection in the given root element. */
export function restoreSelection(root: HTMLElement, selection: Selection): void {
  const anchor = findPosition(root, selection.anchor);
  const focus = findPosition(root, selection.focus);

  if (!anchor || !focus) {
    // Fallback: place caret at start of root
    const range = document.createRange();
    range.selectNodeContents(root);
    range.collapse(true);
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
    return;
  }

  const range = document.createRange();
  range.setStart(anchor.node, anchor.offset);
  range.setEnd(focus.node, focus.offset);

  const sel = window.getSelection();
  if (sel) {
    sel.removeAllRanges();
    sel.addRange(range);
  }
}

/** Get the current browser selection as a model-ish position (best effort). */
export function getBrowserSelection(root: HTMLElement): { anchorPath: number[]; anchorOffset: number; focusPath: number[]; focusOffset: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);

  const anchor = pathOfNode(root, range.startContainer, range.startOffset);
  const focus = pathOfNode(root, range.endContainer, range.endOffset);

  if (!anchor || !focus) return null;
  return {
    anchorPath: anchor.path,
    anchorOffset: anchor.offset,
    focusPath: focus.path,
    focusOffset: focus.offset,
  };
}

function pathOfNode(root: HTMLElement, container: Node, offset: number): { path: number[]; offset: number } | null {
  // Build the path from root to the container node
  const path: number[] = [];
  let current: Node = container;

  // Walk up to root
  while (current && current !== root) {
    // Skip tbody/thead/tfoot wrappers — they're not model nodes
    if (current.nodeType === Node.ELEMENT_NODE) {
      const tag = (current as Element).tagName.toLowerCase();
      if (isWrapperTag(tag)) {
        current = current.parentNode!;
        continue;
      }
    }

    if (current.parentNode === root) {
      const siblings = getRelevantChildren(root);
      const index = siblings.indexOf(current);
      if (index < 0) return null;
      path.unshift(index);
      current = root;
      break;
    }

    const parent = current.parentNode;
    if (!parent) return null;
    const siblings = getRelevantChildren(parent);
    const index = siblings.indexOf(current);
    if (index < 0) return null;
    path.unshift(index);
    current = parent;
  }

  if (current !== root) return null;

  // The offset: for text nodes, it's the char offset; for elements, it's the child index
  return { path, offset };
}
